import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const tag = url.searchParams.get("tag")?.trim();
  const category = url.searchParams.get("category")?.trim();
  const favorite = url.searchParams.get("favorite") === "1";
  const folderId = url.searchParams.get("folderId")?.trim();
  const user = await getOrCreateUser();
  const prompts = await prisma.prompt.findMany({
    where: {
      userId: user.id,
      ...(q ? { OR: [{ name: { contains: q } }, { description: { contains: q } }, { userPrompt: { contains: q } }] } : {}),
      ...(tag ? { tags: { contains: tag } } : {}),
      ...(category ? { category } : {}),
      ...(favorite ? { isFavorite: true } : {}),
      ...(folderId ? { folderId } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: { folder: true, _count: { select: { versions: true } } },
  });
  return NextResponse.json({ prompts });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    description?: string;
    systemPrompt?: string;
    userPrompt?: string;
    tags?: string[];
    category?: string;
    folderId?: string | null;
    variables?: Record<string, string>;
  };
  if (!body.name?.trim()) return NextResponse.json({ error: "name is required" }, { status: 400 });
  const user = await getOrCreateUser();
  if (body.folderId) {
    const folder = await prisma.promptFolder.findFirst({ where: { id: body.folderId, userId: user.id } });
    if (!folder) return NextResponse.json({ error: "Folder not found" }, { status: 400 });
  }
  const prompt = await prisma.prompt.create({
    data: {
      userId: user.id,
      name: body.name.trim(),
      description: body.description?.trim() || null,
      systemPrompt: body.systemPrompt ?? "",
      userPrompt: body.userPrompt ?? "",
      tags: JSON.stringify(body.tags ?? []),
      category: body.category || "general",
      folderId: body.folderId || null,
      variables: body.variables ?? {},
      latestVersion: 1,
      versions: {
        create: { version: 1, systemPrompt: body.systemPrompt ?? "", userPrompt: body.userPrompt ?? "", note: "Initial version" },
      },
    },
    include: { versions: true },
  });
  return NextResponse.json({ prompt }, { status: 201 });
}
