import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

function csvEscape(value: unknown): string {
  const s = value == null ? "" : String(value);
  return `"${s.replaceAll('"', '""')}"`;
}

export async function GET(req: Request) {
  const format = new URL(req.url).searchParams.get("format") === "csv" ? "csv" : "json";
  const user = await getOrCreateUser();
  const experiments = await prisma.experiment.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { results: true },
  });

  if (format === "json") {
    return Response.json({ exportedAt: new Date().toISOString(), experiments });
  }

  const header = ["id", "title", "model", "status", "durationMs", "inputTokens", "outputTokens", "createdAt", "systemPrompt", "userPrompt", "response", "error"];
  const rows = experiments.map((e) =>
    [e.id, e.title, e.model, e.status, e.durationMs, e.inputTokens, e.outputTokens, e.createdAt.toISOString(), e.systemPrompt, e.userPrompt, e.response, e.error]
      .map(csvEscape)
      .join(",")
  );
  return new Response([header.join(","), ...rows].join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="promptforge-experiments-${Date.now()}.csv"`,
    },
  });
}
