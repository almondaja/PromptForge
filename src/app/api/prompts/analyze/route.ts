import { NextResponse } from "next/server";
import { analyzePrompt } from "@/lib/analyzer";
import { extractVariables } from "@/lib/analyzer";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: { systemPrompt?: string; userPrompt?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const systemPrompt = typeof body.systemPrompt === "string" ? body.systemPrompt : "";
  const userPrompt = typeof body.userPrompt === "string" ? body.userPrompt : "";
  return NextResponse.json({ analysis: analyzePrompt(systemPrompt, userPrompt), variables: extractVariables(systemPrompt, userPrompt) });
}
