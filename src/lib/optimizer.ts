// Template-based prompt rewrite suggestions. Deterministic and labeled as
// heuristic in the UI. The original prompt is never replaced automatically.
export type OptimizationGoal =
  | "clearer"
  | "concise"
  | "structured"
  | "technical"
  | "role"
  | "constraints"
  | "coding";

const RULES: Record<OptimizationGoal, string[]> = {
  clearer: [
    "Use short, direct sentences. One instruction per sentence.",
    "Replace vague words (some, maybe, etc.) with concrete requirements.",
    "Define any term the model might interpret differently.",
  ],
  concise: [
    "Remove filler: 'I would like you to', 'please kindly', 'as you know'.",
    "Merge duplicate instructions.",
    "Keep only instructions that change the output.",
  ],
  structured: [
    "Split into sections: Role, Task, Context, Constraints, Output format.",
    "Number multi-step instructions.",
    "Put input data and instructions in separate blocks.",
  ],
  technical: [
    "Name the exact technology, version and environment.",
    "State error-handling and edge-case expectations.",
    "Require justification for non-obvious decisions.",
  ],
  role: [
    "Start with: You are a <seniority> <domain> engineer.",
    "Describe audience and assumed knowledge.",
    "State what the role must prioritize.",
  ],
  constraints: [
    "Add length limits (max words / max items).",
    "List things to avoid explicitly.",
    "Define the output format exactly.",
  ],
  coding: [
    "Require complete, runnable code with no placeholders.",
    "Specify language, framework and file layout.",
    "Ask for tests and how to run them.",
  ],
};

export function suggestOptimizations(goal: OptimizationGoal, systemPrompt: string, userPrompt: string) {
  const tips = RULES[goal];
  const optimizedSystem =
    goal === "role" && !/you are/i.test(systemPrompt)
      ? `You are a senior domain expert.\n${systemPrompt}`.trim()
      : systemPrompt;
  const optimizedUser = `${userPrompt.trim()}\n\nAdditional requirements:\n${tips.map((t, i) => `${i + 1}. ${t}`).join("\n")}`;
  return {
    method: "heuristic" as const,
    tips,
    optimizedSystem,
    optimizedUser,
  };
}
