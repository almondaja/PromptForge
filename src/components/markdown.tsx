import { Fragment, type ReactNode } from "react";

// Minimal, dependency-free Markdown renderer: headings, lists, fenced code,
// inline code and bold. Renders to React nodes only (no HTML injection).
// ponytail: basic subset; swap for react-markdown + a highlighter if richer
// rendering is ever needed.

function inline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let i = 0;
  for (const match of text.matchAll(re)) {
    const [token] = match;
    const index = match.index ?? 0;
    if (index > last) out.push(text.slice(last, index));
    if (token.startsWith("**")) out.push(<strong key={`${keyPrefix}-b-${i}`}>{token.slice(2, -2)}</strong>);
    else out.push(<code key={`${keyPrefix}-c-${i}`} className="rounded bg-zinc-800 px-1 py-0.5 font-mono text-[0.85em]">{token.slice(1, -1)}</code>);
    last = index + token.length;
    i += 1;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  if (!text) return null;
  const blocks: ReactNode[] = [];
  const lines = text.split(/\r?\n/);
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre key={key++} className="my-3 overflow-x-auto rounded-lg border border-border bg-[#0d0d12] p-3">
          {lang && <div className="mb-2 text-[10px] uppercase tracking-wider text-zinc-500">{lang}</div>}
          <code className="font-mono text-xs leading-relaxed text-zinc-200">{code.join("\n")}</code>
        </pre>
      );
      continue;
    }
    if (/^#{1,4}\s/.test(line)) {
      const level = line.match(/^#+/)![0].length;
      const content = line.replace(/^#+\s/, "");
      const cls = level <= 2 ? "text-lg font-bold mt-4 mb-2" : "text-sm font-semibold mt-3 mb-1";
      blocks.push(<div key={key++} className={cls}>{inline(content, `h${key}`)}</div>);
      i += 1;
      continue;
    }
    if (/^\s*[-*]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={key++} className="my-2 list-disc pl-5 space-y-1">
          {items.map((item, idx) => <li key={idx}>{inline(item, `li${key}-${idx}`)}</li>)}
        </ul>
      );
      continue;
    }
    if (/^\s*\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={key++} className="my-2 list-decimal pl-5 space-y-1">
          {items.map((item, idx) => <li key={idx}>{inline(item, `ol${key}-${idx}`)}</li>)}
        </ol>
      );
      continue;
    }
    if (!line.trim()) {
      i += 1;
      continue;
    }
    blocks.push(<p key={key++} className="my-1.5">{inline(line, `p${key}`)}</p>);
    i += 1;
  }

  return <Fragment>{blocks}</Fragment>;
}
