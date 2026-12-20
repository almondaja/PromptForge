import { prisma } from "@/lib/db";
import { createExperiment, finishExperiment } from "@/lib/experiments";
import { resolveProvider } from "@/lib/providers";
import { collectRun } from "@/lib/providers/run";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { ChatMessage } from "@/lib/providers/types";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  providerId?: string;
  models?: string[];
  systemPrompt?: string;
  userPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
};

export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req), 15);
  if (!limit.ok) return Response.json({ error: `Rate limited. Retry in ${limit.retryAfter}s.` }, { status: 429 });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { providerId } = body;
  const models = [...new Set(body.models ?? [])].filter(Boolean);
  const systemPrompt = body.systemPrompt ?? "";
  const userPrompt = body.userPrompt ?? "";
  if (!providerId || models.length < 2 || models.length > 4) {
    return Response.json({ error: "providerId and 2–4 models are required" }, { status: 400 });
  }
  if (!userPrompt.trim()) return Response.json({ error: "userPrompt is required" }, { status: 400 });

  const adapter = await resolveProvider(providerId);
  if (!adapter) return Response.json({ error: "Provider not configured" }, { status: 400 });

  const messages: ChatMessage[] = [];
  if (systemPrompt.trim()) messages.push({ role: "system", content: systemPrompt });
  messages.push({ role: "user", content: userPrompt });

  const experiment = await createExperiment({
    title: `Compare: ${models.join(" vs ")}`,
    providerId,
    model: models.join(", "),
    systemPrompt,
    userPrompt,
    parameters: { temperature: body.temperature, maxTokens: body.maxTokens, topP: body.topP, models },
  });

  const started = Date.now();
  const results = await Promise.all(
    models.map(async (model) => {
      const t0 = Date.now();
      try {
        const run = await collectRun(adapter, messages, {
          model,
          temperature: body.temperature,
          maxTokens: body.maxTokens,
          topP: body.topP,
        }, req.signal);
        return {
          model,
          response: run.text,
          error: run.error,
          inputTokens: run.inputTokens,
          outputTokens: run.outputTokens,
          durationMs: Date.now() - t0,
        };
      } catch (e) {
        return {
          model,
          response: "",
          error: e instanceof Error ? e.message : "Request failed",
          durationMs: Date.now() - t0,
        };
      }
    })
  );

  const anyError = results.some((r) => r.error);
  await finishExperiment(experiment.id, {
    status: anyError ? "error" : "success",
    response: results.map((r) => `## ${r.model}\n${r.response || r.error || ""}`).join("\n\n"),
    error: anyError ? results.find((r) => r.error)?.error : undefined,
    inputTokens: results.reduce((s, r) => s + (r.inputTokens ?? 0), 0) || undefined,
    outputTokens: results.reduce((s, r) => s + (r.outputTokens ?? 0), 0) || undefined,
    durationMs: Date.now() - started,
  });
  await prisma.experimentResult.createMany({
    data: results.map((r) => ({
      experimentId: experiment.id,
      model: r.model,
      response: r.response || r.error || "",
      inputTokens: r.inputTokens,
      outputTokens: r.outputTokens,
      durationMs: r.durationMs,
    })),
  });
  await getOrCreateUser();

  return Response.json({ experimentId: experiment.id, results });
}
