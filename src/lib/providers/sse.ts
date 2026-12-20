// Minimal SSE line reader over a fetch Response body.
export async function* readSSE(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n/);
      buffer = parts.pop() ?? "";
      for (const line of parts) {
        if (line.startsWith("data:")) yield line.slice(5).trim();
      }
    }
    if (buffer.startsWith("data:")) yield buffer.slice(5).trim();
  } finally {
    reader.releaseLock();
  }
}

export async function providerError(res: Response, provider: string): Promise<string> {
  let detail = "";
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text) as { error?: { message?: string } | string; message?: string };
      detail =
        (typeof json.error === "string" ? json.error : json.error?.message) ??
        json.message ??
        text.slice(0, 300);
    } catch {
      detail = text.slice(0, 300);
    }
  } catch {
    // body unreadable; keep status only
  }
  const hints: Record<number, string> = {
    401: "invalid API key",
    403: "forbidden / key lacks access",
    404: "model or endpoint not found",
    429: "rate limited",
    500: "provider error",
    502: "provider unavailable",
    503: "provider unavailable",
  };
  if (/just a moment|<title>.*cloudflare|cf-chl/i.test(detail)) {
    detail = "Cloudflare challenge page (the endpoint blocks non-browser requests). Use the provider's official API base URL.";
  }
  const hint = hints[res.status] ? ` (${hints[res.status]})` : "";
  return `${provider} HTTP ${res.status}${hint}${detail ? `: ${detail}` : ""}`;
}
