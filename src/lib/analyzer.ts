// Heuristic, rule-based prompt analysis. NOT an AI evaluation: every score
// below is derived from pattern checks, and the UI labels it as heuristic.
export type AnalysisCheck = {
  id: string;
  label: string;
  score: number; // 0..1
  detail: string;
  suggestion?: string;
};

export type PromptAnalysis = {
  method: "heuristic";
  overall: number;
  checks: AnalysisCheck[];
  variables: string[];
};

function has(text: string, re: RegExp): boolean {
  return re.test(text);
}

export function extractVariables(...texts: string[]): string[] {
  const found = new Set<string>();
  for (const text of texts) {
    for (const match of text.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g)) found.add(match[1]);
  }
  return [...found];
}

export function analyzePrompt(systemPrompt: string, userPrompt: string): PromptAnalysis {
  const all = `${systemPrompt}\n${userPrompt}`;
  const words = all.trim().split(/\s+/).filter(Boolean).length;
  const checks: AnalysisCheck[] = [];

  const roleScore = has(systemPrompt, /\b(you are|act as|role)\b/i) ? 1 : systemPrompt ? 0.4 : 0;
  checks.push({
    id: "role",
    label: "Role definition",
    score: roleScore,
    detail: roleScore === 1 ? "A role/persona is defined in the system prompt." : "No explicit role in the system prompt.",
    suggestion: roleScore < 1 ? 'Start the system prompt with "You are a …".' : undefined,
  });

  const clarity = words === 0 ? 0 : Math.min(1, 0.5 + Math.min(words, 200) / 400);
  checks.push({
    id: "clarity",
    label: "Clarity",
    score: clarity,
    detail: `${words} words total. Very short prompts can be ambiguous; very long ones can bury the instruction.`,
  });

  const specificity = has(all, /\b(specifically|exactly|must|should|include|format|json|markdown|step)\b/i) ? 0.9 : 0.4;
  checks.push({
    id: "specificity",
    label: "Specificity",
    score: specificity,
    detail: specificity >= 0.9 ? "Contains concrete instruction words." : "Few concrete instruction words.",
    suggestion: specificity < 0.9 ? "Add explicit verbs: list, format, include, avoid." : undefined,
  });

  const context = has(all, /\b(context|background|given|below|following)\b/i) || all.length > 400 ? 0.85 : 0.45;
  checks.push({
    id: "context",
    label: "Context",
    score: context,
    detail: context >= 0.8 ? "Context or input material appears to be provided." : "Little context provided.",
  });

  const constraints = has(all, /\b(do not|don't|avoid|only|limit|max|min|at most|no more than)\b/i) ? 1 : 0.3;
  checks.push({
    id: "constraints",
    label: "Constraints",
    score: constraints,
    detail: constraints === 1 ? "Explicit constraints found." : "No explicit constraints (length, scope, style).",
    suggestion: constraints < 1 ? "Add constraints such as length limits or things to avoid." : undefined,
  });

  const format = has(all, /\b(json|markdown|table|bullet|list|code block|format|schema)\b/i) ? 1 : 0.35;
  checks.push({
    id: "format",
    label: "Expected output format",
    score: format,
    detail: format === 1 ? "An output format is requested." : "No expected output format.",
    suggestion: format < 1 ? "State the desired output format explicitly." : undefined,
  });

  const ambiguous = (all.match(/\b(some|maybe|etc|things|stuff|as needed|appropriate)\b/gi) ?? []).length;
  const ambiguity = Math.max(0, 1 - ambiguous * 0.2);
  checks.push({
    id: "ambiguity",
    label: "Ambiguity (higher is better)",
    score: ambiguity,
    detail: ambiguous === 0 ? "No obvious vague words." : `${ambiguous} vague word(s) found (some, maybe, etc, things, …).`,
    suggestion: ambiguous > 0 ? "Replace vague words with concrete requirements." : undefined,
  });

  const overall = checks.reduce((s, c) => s + c.score, 0) / checks.length;
  return { method: "heuristic", overall, checks, variables: extractVariables(systemPrompt, userPrompt) };
}
