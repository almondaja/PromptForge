import assert from "node:assert/strict";
import { analyzePrompt, extractVariables } from "../src/lib/analyzer";
import { encryptSecret, decryptSecret } from "../src/lib/crypto";
import { readSSE } from "../src/lib/providers/sse";
import { withRequestTimeout } from "../src/lib/providers/run";
import { estimateMessagesTokens, estimateTokens } from "../src/lib/tokens";

assert.deepEqual(extractVariables("Hello {{role}}", "Use {{technology}} and {{ role }}"), ["role", "technology"]);
const analysis = analyzePrompt("You are a reviewer", "List exactly two bugs. Do not explain.");
assert.equal(analysis.method, "heuristic");
assert.equal(analysis.checks.length, 7);
assert.ok(analysis.overall >= 0 && analysis.overall <= 1);
assert.equal(estimateTokens(""), 0);
assert.ok(estimateMessagesTokens([{ content: "hello" }]) > 0);

const previousKey = process.env.ENCRYPTION_KEY;
process.env.ENCRYPTION_KEY = "test-only-encryption-key";
try {
  const encrypted = encryptSecret("provider-secret");
  assert.notEqual(encrypted, "provider-secret");
  assert.equal(decryptSecret(encrypted), "provider-secret");
} finally {
  if (previousKey === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = previousKey;
}

const encoder = new TextEncoder();
const body = new ReadableStream<Uint8Array>({
  start(controller) {
    controller.enqueue(encoder.encode("data: one\r\n\r\ndata: two\n\ndata: last"));
    controller.close();
  },
});
const events: string[] = [];
for await (const event of readSSE(body)) events.push(event);
assert.deepEqual(events, ["one", "two", "last"]);

const previousTimeout = process.env.LLM_TIMEOUT_MS;
process.env.LLM_TIMEOUT_MS = "10";
try {
  const signal = withRequestTimeout(new AbortController().signal);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(signal.aborted, true);
} finally {
  if (previousTimeout === undefined) delete process.env.LLM_TIMEOUT_MS;
  else process.env.LLM_TIMEOUT_MS = previousTimeout;
}

console.log("ok: analyzer, tokens, encryption, SSE and timeout checks");
