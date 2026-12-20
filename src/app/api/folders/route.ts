import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

export async function GET() {
  const user = await getOrCreateUser();
  const folders = await prisma.promptFolder.findMany({
    where: { userId: user.id },
    include: { _count: { select: { prompts: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ folders });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const name = body.name?.trim();
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  const user = await getOrCreateUser();
  const folder = await prisma.promptFolder.create({ data: { userId: user.id, name } });
  return NextResponse.json({ folder }, { status: 201 });
}
