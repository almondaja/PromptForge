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
  let body: {
    name?: string;
    kind?: string;
    baseUrl?: string;
    apiKey?: string;
    defaultModel?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof body.name !== "string" || !body.name.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }
  if (body.baseUrl !== undefined && typeof body.baseUrl !== "string") {
    return NextResponse.json({ error: "baseUrl must be a string" }, { status: 400 });
  }
  if (body.apiKey !== undefined && typeof body.apiKey !== "string") {
    return NextResponse.json({ error: "apiKey must be a string" }, { status: 400 });
  }
  const name = body.name.trim();
  const kind = body.kind ?? "openai-compatible";
  const baseUrl = body.baseUrl?.trim() || null;
  if (baseUrl) {
    try {
      const url = new URL(baseUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid protocol");
    } catch {
      return NextResponse.json({ error: "baseUrl must be a valid HTTP(S) URL" }, { status: 400 });
    }
  }
  if (!["openai", "openai-compatible", "anthropic", "google"].includes(kind)) {
    return NextResponse.json({ error: "invalid provider kind" }, { status: 400 });
  }
  const user = await getOrCreateUser();
  const provider = await prisma.provider.create({
    data: {
      userId: user.id,
      name,
      kind,
      baseUrl,
      apiKeyEnc: body.apiKey?.trim() ? encryptSecret(body.apiKey.trim()) : null,
      defaultModel: typeof body.defaultModel === "string" ? body.defaultModel.trim() || null : null,
    },
  });
  // Never return the key, encrypted or not.
  return NextResponse.json({
    provider: { id: provider.id, name: provider.name, kind: provider.kind, baseUrl: provider.baseUrl, hasKey: Boolean(provider.apiKeyEnc) },
  });
}
