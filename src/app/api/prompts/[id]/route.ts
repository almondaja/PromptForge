import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const prompt = await prisma.prompt.findUnique({
    where: { id },
    include: { folder: true, versions: { orderBy: { version: "desc" } } },
  });
  if (!prompt) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ prompt });
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    description?: string;
    systemPrompt?: string;
    userPrompt?: string;
    tags?: string[];
    category?: string;
    folderId?: string | null;
    isFavorite?: boolean;
    variables?: Record<string, string>;
    saveVersion?: boolean;
    versionNote?: string;
  };
  const existing = await prisma.prompt.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const contentChanged =
    (body.systemPrompt !== undefined && body.systemPrompt !== existing.systemPrompt) ||
    (body.userPrompt !== undefined && body.userPrompt !== existing.userPrompt);

  const prompt = await prisma.$transaction(async (tx) => {
    let latestVersion = existing.latestVersion;
    if (contentChanged && body.saveVersion !== false) {
      latestVersion = existing.latestVersion + 1;
      await tx.promptVersion.create({
        data: {
          promptId: id,
          version: latestVersion,
          systemPrompt: body.systemPrompt ?? existing.systemPrompt,
          userPrompt: body.userPrompt ?? existing.userPrompt,
          note: body.versionNote || "Saved from editor",
        },
      });
    }
    return tx.prompt.update({
      where: { id },
      data: {
        name: body.name?.trim() || undefined,
        description: body.description !== undefined ? body.description.trim() || null : undefined,
        systemPrompt: body.systemPrompt,
        userPrompt: body.userPrompt,
        tags: body.tags ? JSON.stringify(body.tags) : undefined,
        category: body.category,
        folderId: body.folderId !== undefined ? body.folderId || null : undefined,
        isFavorite: body.isFavorite,
        variables: body.variables,
        latestVersion,
      },
    });
  });
  return NextResponse.json({ prompt });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.prompt.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
