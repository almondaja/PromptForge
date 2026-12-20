import { NextResponse } from "next/server";
import { estimateMessagesTokens, estimateTokens } from "@/lib/tokens";

export const runtime = "nodejs";

// Always labeled as an estimate. Providers' usage numbers are more accurate.
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { systemPrompt?: string; userPrompt?: string };
    const system = body.systemPrompt ?? "";
    const user = body.userPrompt ?? "";
    const messages: { content: string }[] = [];
    if (system) messages.push({ content: system });
    messages.push({ content: user });
    return NextResponse.json({
      estimatedInputTokens: estimateMessagesTokens(messages),
      estimatedOutputTokens: estimateTokens(user) * 1.5,
      note: "estimate — exact counts require the provider tokenizer or usage report",
    });
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
}
