import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const user = await getOrCreateUser();
  const experiments = await prisma.experiment.findMany({
    where: {
      userId: user.id,
      ...(q ? { OR: [{ title: { contains: q } }, { model: { contains: q } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: { results: { select: { model: true, durationMs: true } } },
    take: 200,
  });
  return NextResponse.json({ experiments });
}
