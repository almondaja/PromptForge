import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const user = await getOrCreateUser();
  const prompt = await prisma.prompt.findFirst({
    where: { id, userId: user.id },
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
  const user = await getOrCreateUser();
  const existing = await prisma.prompt.findFirst({ where: { id, userId: user.id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (body.folderId) {
    const folder = await prisma.promptFolder.findFirst({ where: { id: body.folderId, userId: user.id } });
    if (!folder) return NextResponse.json({ error: "Folder not found" }, { status: 400 });
  }

  const contentChanged =
    (body.systemPrompt !== undefined && body.systemPrompt !== existing.systemPrompt) ||
    (body.userPrompt !== undefined && body.userPrompt !== existing.userPrompt);

  if (contentChanged && body.saveVersion === false) {
    return NextResponse.json({ error: "Content changes require a new version" }, { status: 400 });
  }

  const prompt = await prisma.$transaction(async (tx) => {
    let latestVersion = existing.latestVersion;
    if (contentChanged) {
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
  const user = await getOrCreateUser();
  const result = await prisma.prompt.deleteMany({ where: { id, userId: user.id } });
  if (!result.count) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
