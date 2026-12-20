import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.promptFolder.delete({ where: { id } }).catch(() => null);
  // Prompts in the folder keep existing with folderId cleared.
  return NextResponse.json({ ok: true });
}
