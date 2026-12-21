import assert from "node:assert/strict";
import { POST as generate } from "../src/app/api/generate/route";
import { POST as compare } from "../src/app/api/compare/route";
import { POST as analyze } from "../src/app/api/prompts/analyze/route";
import { POST as tokens } from "../src/app/api/prompts/tokens/route";

const request = (url: string, body: unknown) =>
  new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const invalidGeneration = await generate(request("/api/generate", {
  providerId: "env-openai",
  model: "test-model",
  userPrompt: "hello",
  temperature: 99,
}));
assert.equal(invalidGeneration.status, 400);

const invalidComparison = await compare(request("/api/compare", {
  providerId: "env-openai",
  models: ["only-one"],
  userPrompt: "hello",
}));
assert.equal(invalidComparison.status, 400);

const analysisResponse = await analyze(request("/api/prompts/analyze", {
  systemPrompt: "You are a reviewer",
  userPrompt: "List exactly two bugs",
}));
assert.equal(analysisResponse.status, 200);
const analysis = await analysisResponse.json();
assert.equal(analysis.analysis.method, "heuristic");
assert.equal(analysis.analysis.checks.length, 7);

const tokenResponse = await tokens(request("/api/prompts/tokens", { userPrompt: "hello" }));
assert.equal(tokenResponse.status, 200);
const tokenData = await tokenResponse.json();
assert.ok(tokenData.estimatedInputTokens > 0);

console.log("ok: API validation, analyzer and token integration checks");
