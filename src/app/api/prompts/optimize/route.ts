import { NextResponse } from "next/server";
import { suggestOptimizations, type OptimizationGoal } from "@/lib/optimizer";

export const runtime = "nodejs";

const GOALS: OptimizationGoal[] = ["clearer", "concise", "structured", "technical", "role", "constraints", "coding"];

export async function POST(req: Request) {
  let body: { goal?: string; systemPrompt?: string; userPrompt?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const goal = body.goal as OptimizationGoal;
  if (!GOALS.includes(goal)) return NextResponse.json({ error: "Unknown goal" }, { status: 400 });
  const result = suggestOptimizations(goal, body.systemPrompt ?? "", body.userPrompt ?? "");
  return NextResponse.json({ goal, ...result });
}
