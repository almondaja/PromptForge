import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

export async function GET() {
  const user = await getOrCreateUser();
  const settings = await prisma.userSettings.findUnique({ where: { userId: user.id } });
  return NextResponse.json({ settings: settings ?? null });
}

export async function PUT(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    activeProvider?: string;
    systemPrompt?: string;
    temperature?: number;
    maxTokens?: number;
    topP?: number;
  };
  const user = await getOrCreateUser();
  const data: Record<string, unknown> = {};
  if (body.activeProvider) data.activeProvider = body.activeProvider;
  if (typeof body.systemPrompt === "string") data.systemPrompt = body.systemPrompt;
  if (typeof body.temperature === "number") data.temperature = Math.min(2, Math.max(0, body.temperature));
  if (typeof body.maxTokens === "number") data.maxTokens = Math.min(8192, Math.max(1, body.maxTokens));
  if (typeof body.topP === "number") data.topP = Math.min(1, Math.max(0, body.topP));

  const settings = await prisma.userSettings.upsert({
    where: { userId: user.id },
    update: data,
    create: { userId: user.id, ...data },
  });
  return NextResponse.json({ settings });
}
