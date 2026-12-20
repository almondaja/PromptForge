export type ProviderKind = "openai" | "openai-compatible" | "anthropic" | "google";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GenerateParams {
  model: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
}

export type StreamEvent =
  | { type: "text"; text: string }
  | { type: "usage"; inputTokens?: number; outputTokens?: number }
  | { type: "done" }
  | { type: "error"; message: string };

export interface ProviderConfig {
  id: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  apiKey: string;
}

export interface ProviderAdapter {
  config: ProviderConfig;
  stream(
    messages: ChatMessage[],
    params: GenerateParams,
    signal: AbortSignal
  ): AsyncGenerator<StreamEvent>;
}
