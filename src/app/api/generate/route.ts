import { createExperiment, finishExperiment } from "@/lib/experiments";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";
import { resolveProvider } from "@/lib/providers";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { ChatMessage } from "@/lib/providers/types";
import { withRequestTimeout } from "@/lib/providers/run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CHARS = 32_000;

type Body = {
  providerId?: string;
  model?: string;
  systemPrompt?: string;
  userPrompt?: string;
  promptId?: string | null;
  title?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
};

export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req));
  if (!limit.ok) {
    return Response.json({ error: `Rate limited. Retry in ${limit.retryAfter}s.` }, { status: 429 });
  }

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

  if (
    typeof body.providerId !== "string" ||
    !body.providerId.trim() ||
    typeof body.model !== "string" ||
    !body.model.trim()
  ) {
    return Response.json({ error: "providerId and model are required" }, { status: 400 });
  }
  if (
    (body.systemPrompt !== undefined && typeof body.systemPrompt !== "string") ||
    (body.userPrompt !== undefined && typeof body.userPrompt !== "string") ||
    (body.title !== undefined && typeof body.title !== "string")
  ) {
    return Response.json({ error: "Prompt fields must be strings" }, { status: 400 });
  }
  if (body.promptId !== undefined && body.promptId !== null && typeof body.promptId !== "string") {
    return Response.json({ error: "promptId must be a string or null" }, { status: 400 });
  }
  const providerId = body.providerId.trim();
  const model = body.model.trim();
  const systemPrompt = body.systemPrompt ?? "";
  const userPrompt = body.userPrompt ?? "";
  if (!userPrompt.trim()) return Response.json({ error: "userPrompt is required" }, { status: 400 });
  if (systemPrompt.length > MAX_CHARS || userPrompt.length > MAX_CHARS) {
    return Response.json({ error: `Prompt too large (max ${MAX_CHARS} chars)` }, { status: 413 });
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

  if (body.promptId) {
    const user = await getOrCreateUser();
    const prompt = await prisma.prompt.findFirst({ where: { id: body.promptId, userId: user.id }, select: { id: true } });
    if (!prompt) return Response.json({ error: "Prompt not found" }, { status: 400 });
  }

  const adapter = await resolveProvider(providerId);
  if (!adapter) {
    return Response.json({ error: "Provider not configured. Add an API key in Settings or .env." }, { status: 400 });
  }

  const parameters = { temperature, maxTokens, topP };
  const experiment = await createExperiment({
    title: body.title?.trim() || `${model} run`,
    promptId: body.promptId ?? null,
    providerId,
    model,
    systemPrompt,
    userPrompt,
    parameters,
  });

  const messages: ChatMessage[] = [];
  if (systemPrompt.trim()) messages.push({ role: "system", content: systemPrompt });
  messages.push({ role: "user", content: userPrompt });

  const started = Date.now();
  const encoder = new TextEncoder();
  const send = (controller: ReadableStreamDefaultController<Uint8Array>, data: unknown) =>
    controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));

  const generationSignal = withRequestTimeout(req.signal);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      send(controller, { type: "meta", experimentId: experiment.id });
      let text = "";
      let inputTokens: number | undefined;
      let outputTokens: number | undefined;
      let error: string | undefined;
      try {
        for await (const event of adapter.stream(messages, {
          model,
          temperature,
          maxTokens,
          topP,
        }, generationSignal)) {
          if (event.type === "text") {
            text += event.text;
            send(controller, { type: "text", text: event.text });
          } else if (event.type === "usage") {
            inputTokens = event.inputTokens ?? inputTokens;
            outputTokens = event.outputTokens ?? outputTokens;
            send(controller, { type: "usage", inputTokens, outputTokens });
          } else if (event.type === "error") {
            error = event.message;
            send(controller, { type: "error", message: event.message });
          }
        }
      } catch (e) {
        if (!req.signal.aborted) {
          const message = e instanceof Error ? e.message : "Generation failed";
          error = message;
          send(controller, { type: "error", message });
        }
      }
      const durationMs = Date.now() - started;
      const stopped = req.signal.aborted;
      await finishExperiment(experiment.id, {
        status: stopped ? "stopped" : error ? "error" : "success",
        response: text,
        error,
        inputTokens,
        outputTokens,
        durationMs,
      }).catch(() => null);
      send(controller, { type: "done", durationMs, inputTokens, outputTokens, stopped });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-experiment-id": experiment.id,
    },
  });
}
