import { prisma } from "@/lib/db";
import { createExperiment, finishExperiment } from "@/lib/experiments";
import { resolveProvider } from "@/lib/providers";
import { collectRun, withRequestTimeout } from "@/lib/providers/run";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { ChatMessage } from "@/lib/providers/types";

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
    const raw = await req.text();
    if (raw.length > 70_000) return Response.json({ error: "Request body too large" }, { status: 413 });
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid body");
    body = parsed as Body;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof body.providerId !== "string" || !body.providerId.trim()) {
    return Response.json({ error: "providerId is required" }, { status: 400 });
  }
  if (!Array.isArray(body.models) || body.models.some((model) => typeof model !== "string")) {
    return Response.json({ error: "models must be an array of strings" }, { status: 400 });
  }
  const providerId = body.providerId.trim();
  const models = [...new Set(body.models.map((model) => model.trim()).filter(Boolean))];
  const systemPrompt = body.systemPrompt ?? "";
  const userPrompt = body.userPrompt ?? "";
  if (typeof systemPrompt !== "string" || typeof userPrompt !== "string") {
    return Response.json({ error: "Prompt fields must be strings" }, { status: 400 });
  }
  if (models.length < 2 || models.length > 4) {
    return Response.json({ error: "2–4 distinct models are required" }, { status: 400 });
  }
  if (!userPrompt.trim()) return Response.json({ error: "userPrompt is required" }, { status: 400 });
  if (systemPrompt.length > 32_000 || userPrompt.length > 32_000) {
    return Response.json({ error: "Prompt too large (max 32000 chars)" }, { status: 413 });
  }
  const temperature = body.temperature ?? 0.7;
  const maxTokens = body.maxTokens ?? 1024;
  const topP = body.topP ?? 1;
  if (typeof temperature !== "number" || !Number.isFinite(temperature) || temperature < 0 || temperature > 2) {
    return Response.json({ error: "temperature must be between 0 and 2" }, { status: 400 });
  }
  if (typeof maxTokens !== "number" || !Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 8192) {
    return Response.json({ error: "maxTokens must be an integer between 1 and 8192" }, { status: 400 });
  }
  if (typeof topP !== "number" || !Number.isFinite(topP) || topP < 0 || topP > 1) {
    return Response.json({ error: "topP must be between 0 and 1" }, { status: 400 });
  }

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
    parameters: { temperature, maxTokens, topP, models },
  });

  const started = Date.now();
  const generationSignal = withRequestTimeout(req.signal);
  const results = await Promise.all(
    models.map(async (model) => {
      const t0 = Date.now();
      try {
        const run = await collectRun(adapter, messages, {
          model,
          temperature,
          maxTokens,
          topP,
        }, generationSignal);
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
  return Response.json({ experimentId: experiment.id, results });
}
