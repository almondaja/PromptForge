import { NextResponse } from "next/server";
import { encryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { allProviderSummaries } from "@/lib/providers";
import { getOrCreateUser } from "@/lib/user";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ providers: await allProviderSummaries() });
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    name?: string;
    kind?: string;
    baseUrl?: string;
    apiKey?: string;
    defaultModel?: string;
  };
  const name = body.name?.trim();
  const kind = body.kind ?? "openai-compatible";
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  if (!["openai", "openai-compatible", "anthropic", "google"].includes(kind)) {
    return NextResponse.json({ error: "invalid provider kind" }, { status: 400 });
  }
  const user = await getOrCreateUser();
  const provider = await prisma.provider.create({
    data: {
      userId: user.id,
      name,
      kind,
      baseUrl: body.baseUrl?.trim() || null,
      apiKeyEnc: body.apiKey?.trim() ? encryptSecret(body.apiKey.trim()) : null,
      defaultModel: body.defaultModel?.trim() || null,
    },
  });
  // Never return the key, encrypted or not.
  return NextResponse.json({
    provider: { id: provider.id, name: provider.name, kind: provider.kind, baseUrl: provider.baseUrl, hasKey: Boolean(provider.apiKeyEnc) },
  });
}
