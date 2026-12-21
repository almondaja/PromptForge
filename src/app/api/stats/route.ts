import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

export async function GET() {
  const user = await getOrCreateUser();
  const since7 = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [totalExperiments, totalPrompts, totalVersions, recent, byModel, last7, requestCounts] = await Promise.all([
    prisma.experiment.count({ where: { userId: user.id } }),
    prisma.prompt.count({ where: { userId: user.id } }),
    prisma.promptVersion.count({ where: { prompt: { userId: user.id } } }),
    prisma.experiment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { results: { select: { model: true, durationMs: true } } },
    }),
    prisma.experiment.groupBy({
      by: ["model"],
      where: { userId: user.id },
      _count: { _all: true },
      orderBy: { _count: { model: "desc" } },
      take: 10,
    }),
    prisma.experiment.findMany({
      where: { userId: user.id, createdAt: { gte: since7 } },
      select: { createdAt: true },
    }),
    prisma.experiment.findMany({
      where: { userId: user.id },
      select: { _count: { select: { results: true } } },
    }),
  ]);

  // Only metrics that exist in the DB: no invented analytics.
  const durationSamples = recent
    .map((e) => e.durationMs)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const avgDurationMs =
    durationSamples.length > 0 ? Math.round(durationSamples.reduce((a, b) => a + b, 0) / durationSamples.length) : null;

  const totalRequests = requestCounts.reduce((sum, experiment) => sum + Math.max(1, experiment._count.results), 0);
  const byDay = new Map<string, number>();
  for (const e of last7) {
    const day = e.createdAt.toISOString().slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }

  return NextResponse.json({
    totals: {
      experiments: totalExperiments,
      requests: totalRequests,
      prompts: totalPrompts,
      promptVersions: totalVersions,
      recentExperiments: recent.length,
      last7Days: last7.length,
    },
    avgDurationMs,
    recentExperiments: recent.map((e) => ({
      id: e.id,
      title: e.title,
      model: e.model,
      status: e.status,
      durationMs: e.durationMs,
      createdAt: e.createdAt,
      results: e.results.map((r) => ({ model: r.model, durationMs: r.durationMs })),
    })),
    usageByModel: byModel.map((m) => ({ model: m.model, requests: m._count._all })),
    activity: [...byDay.entries()].map(([day, count]) => ({ day, count })).sort((a, b) => a.day.localeCompare(b.day)),
  });
}
