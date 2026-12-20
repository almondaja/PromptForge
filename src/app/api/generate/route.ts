import { createExperiment, finishExperiment } from "@/lib/experiments";
import { resolveProvider } from "@/lib/providers";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { ChatMessage } from "@/lib/providers/types";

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
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { providerId, model } = body;
  const systemPrompt = body.systemPrompt ?? "";
  const userPrompt = body.userPrompt ?? "";
  if (!providerId || !model) return Response.json({ error: "providerId and model are required" }, { status: 400 });
  if (!userPrompt.trim()) return Response.json({ error: "userPrompt is required" }, { status: 400 });
  if (systemPrompt.length > MAX_CHARS || userPrompt.length > MAX_CHARS) {
    return Response.json({ error: `Prompt too large (max ${MAX_CHARS} chars)` }, { status: 413 });
  }

  const adapter = await resolveProvider(providerId);
  if (!adapter) {
    return Response.json({ error: "Provider not configured. Add an API key in Settings or .env." }, { status: 400 });
  }

  const parameters = { temperature: body.temperature, maxTokens: body.maxTokens, topP: body.topP };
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
          temperature: body.temperature,
          maxTokens: body.maxTokens,
          topP: body.topP,
        }, req.signal)) {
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
        const message = req.signal.aborted ? "Generation stopped" : e instanceof Error ? e.message : "Generation failed";
        error = message;
        send(controller, { type: "error", message });
      }
      const durationMs = Date.now() - started;
      await finishExperiment(experiment.id, {
        status: error ? "error" : "success",
        response: text,
        error,
        inputTokens,
        outputTokens,
        durationMs,
      }).catch(() => null);
      send(controller, { type: "done", durationMs, inputTokens, outputTokens, stopped: req.signal.aborted });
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
