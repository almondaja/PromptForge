import { NextResponse } from "next/server";
import { envProviderConfigs, listModels, resolveProvider } from "@/lib/providers";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const providerId = new URL(req.url).searchParams.get("provider");
  if (!providerId) return NextResponse.json({ error: "provider query is required" }, { status: 400 });

  const envConfig = envProviderConfigs().find((c) => c.id === providerId);
  const config = envConfig ?? (await (async () => {
    const adapter = await resolveProvider(providerId);
    return adapter?.config;
  })());
  if (!config) return NextResponse.json({ models: [], error: "Provider not configured" }, { status: 404 });

  const models = await listModels(config);
  return NextResponse.json({ models, live: true });
}
