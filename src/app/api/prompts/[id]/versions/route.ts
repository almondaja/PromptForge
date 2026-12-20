import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const versions = await prisma.promptVersion.findMany({
    where: { promptId: id },
    orderBy: { version: "desc" },
  });
  return NextResponse.json({ versions });
}

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { note?: string };
  const prompt = await prisma.prompt.findUnique({ where: { id } });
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
