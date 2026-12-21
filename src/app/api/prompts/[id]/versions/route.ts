import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const user = await getOrCreateUser();
  const prompt = await prisma.prompt.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!prompt) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const versions = await prisma.promptVersion.findMany({
    where: { promptId: prompt.id },
    orderBy: { version: "desc" },
  });
  return NextResponse.json({ versions });
}

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { note?: string };
  const user = await getOrCreateUser();
  const prompt = await prisma.prompt.findFirst({ where: { id, userId: user.id } });
  if (!prompt) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const version = prompt.latestVersion + 1;
  const [created] = await prisma.$transaction([
    prisma.promptVersion.create({
      data: { promptId: id, version, systemPrompt: prompt.systemPrompt, userPrompt: prompt.userPrompt, note: body.note || null },
    }),
    prisma.prompt.update({ where: { id }, data: { latestVersion: version } }),
  ]);
  return NextResponse.json({ version: created }, { status: 201 });
}
