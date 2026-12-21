import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string; version: string }> };

// Restore never deletes or overwrites history: it copies the old version's
// content into the prompt and records a new version.
export async function POST(_req: Request, { params }: Params) {
  const { id, version } = await params;
  const user = await getOrCreateUser();
  const prompt = await prisma.prompt.findFirst({ where: { id, userId: user.id } });
  if (!prompt) return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  const target = await prisma.promptVersion.findUnique({
    where: { promptId_version: { promptId: id, version: Number(version) } },
  });
  if (!target) return NextResponse.json({ error: "Version not found" }, { status: 404 });

  const nextVersion = prompt.latestVersion + 1;
  const updated = await prisma.$transaction(async (tx) => {
    await tx.promptVersion.create({
      data: {
        promptId: id,
        version: nextVersion,
        systemPrompt: target.systemPrompt,
        userPrompt: target.userPrompt,
        note: `Restored from v${target.version}`,
      },
    });
    return tx.prompt.update({
      where: { id },
      data: {
        systemPrompt: target.systemPrompt,
        userPrompt: target.userPrompt,
        latestVersion: nextVersion,
      },
    });
  });
  return NextResponse.json({ prompt: updated });
}
