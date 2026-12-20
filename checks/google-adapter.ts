import assert from "node:assert/strict";
import { createGoogleAdapter } from "../src/lib/providers/google";

const calls: string[] = [];
globalThis.fetch = (async (input: string | URL) => {
  const url = String(input);
  calls.push(url);
  if (url.includes(":streamGenerateContent")) {
    return new Response("not found", { status: 404 });
  }
  return Response.json({
    steps: [{ content: [{ type: "text", text: "halo dari interactions" }] }],
    stepsMetadata: undefined,
  });
}) as typeof fetch;

const adapter = createGoogleAdapter({
  id: "t",
  name: "test",
  kind: "google",
  baseUrl: "https://generativelanguage.googleapis.com/v1beta",
  apiKey: "k",
});

let text = "";
for await (const ev of adapter.stream([{ role: "user", content: "hi" }], { model: "gemini-helium" }, new AbortController().signal)) {
  if (ev.type === "text") text += ev.text;
  if (ev.type === "error") throw new Error(ev.message);
}
assert.equal(text, "halo dari interactions");
assert.equal(calls.length, 2);
assert.ok(calls[1].endsWith("/interactions"));
console.log("ok: fallback ke /interactions jalan");
