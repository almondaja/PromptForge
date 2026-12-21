import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  const user = await getOrCreateUser();
  const result = await prisma.promptFolder.deleteMany({ where: { id, userId: user.id } });
  if (!result.count) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Prompts in the folder keep existing with folderId cleared.
  return NextResponse.json({ ok: true });
}
