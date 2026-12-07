import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface StewardMarkdownProps {
  content: string;
  compact?: boolean;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${idx++}`} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${idx++}`}
          className="px-1.5 py-0.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[0.88em] text-[var(--accent-kicker)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

const CodeFenceBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="my-2 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
      <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span className="font-mono-tech">{language || 'text'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Sao chép đoạn mã"
          className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Đã chép' : 'Chép'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto font-mono-tech text-[11.5px] leading-relaxed text-[var(--text-primary)]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

/**
 * Pure React XSS-safe Markdown renderer (zero dangerouslySetInnerHTML).
 * Supports headings, paragraphs, Markdown tables, checklists, lists, callouts, and code/ASCII diagrams.
 */
export const StewardMarkdown: React.FC<StewardMarkdownProps> = ({ content, compact = false }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let keyIdx = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const lang = fence[1] || 'text';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      nodes.push(<CodeFenceBlock key={`code-${keyIdx++}`} language={lang} code={codeLines.join('\n')} />);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Markdown table
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }

      nodes.push(
        <div
          key={`tbl-${keyIdx++}`}
          className="my-2 overflow-x-auto rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]"
        >
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-hairline)]">
                {headers.map((h, hi) => (
                  <th key={hi} className="px-2.5 py-1.5 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className="border-b border-[var(--border-hairline)] last:border-b-0">
                  {headers.map((_, ci) => (
                    <td key={ci} className="px-2.5 py-1.5 text-[var(--text-secondary)] tabular-nums">
                      {renderInline(r[ci] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Horizontal divider
    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      nodes.push(<hr key={`hr-${keyIdx++}`} className="my-2.5 border-[var(--border-hairline)]" />);
      i += 1;
      continue;
    }

    // Headings
    const h1 = trimmed.match(/^#\s+(.+)$/);
    if (h1) {
      nodes.push(
        <h3
          key={`h1-${keyIdx++}`}
          className={`${compact ? 'text-[14.5px]' : 'text-[16px]'} font-bold text-[var(--text-primary)] mt-2.5 mb-1`}
        >
          {renderInline(h1[1])}
        </h3>
      );
      i += 1;
      continue;
    }

    const h2 = trimmed.match(/^##\s+(.+)$/);
    if (h2) {
      nodes.push(
        <h4
          key={`h2-${keyIdx++}`}
          className={`${compact ? 'text-[13.5px]' : 'text-[14.5px]'} font-bold text-[var(--text-primary)] mt-2 mb-1`}
        >
          {renderInline(h2[1])}
        </h4>
      );
      i += 1;
      continue;
    }

    const h3 = trimmed.match(/^###+\s+(.+)$/);
    if (h3) {
      nodes.push(
        <h5 key={`h3-${keyIdx++}`} className="text-[13px] font-semibold text-[var(--text-primary)] mt-1.5 mb-0.5">
          {renderInline(h3[1])}
        </h5>
      );
      i += 1;
      continue;
    }

    // Callout / blockquote (no thick left bar — clean surface container per design constitution)
    if (trimmed.startsWith('> ')) {
      nodes.push(
        <div
          key={`qt-${keyIdx++}`}
          className="my-1.5 px-3 py-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-secondary)]"
        >
          {renderInline(trimmed.slice(2))}
        </div>
      );
      i += 1;
      continue;
    }

    // Checklist items
    const todo = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (todo) {
      const checked = todo[1].toLowerCase() === 'x';
      nodes.push(
        <div key={`td-${keyIdx++}`} className="flex items-start gap-2 my-1 text-[13px] leading-relaxed">
          <span
            className={`mt-1 w-3.5 h-3.5 rounded-[3px] border inline-flex items-center justify-center shrink-0 ${
              checked
                ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
            }`}
          >
            {checked && <Check className="w-2.5 h-2.5" />}
          </span>
          <span className={checked ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-secondary)]'}>
            {renderInline(todo[2])}
          </span>
        </div>
      );
      i += 1;
      continue;
    }

    // Bullet list
    const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bullet) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^[-*•]\s+(.+)$/);
        if (!m || /^[-*]\s+\[[ xX]\]/.test(lines[i].trim())) break;
        items.push(m[1]);
        i += 1;
      }
      nodes.push(
        <ul key={`ul-${keyIdx++}`} className="my-1.5 pl-4 list-disc space-y-1 text-[13px] text-[var(--text-secondary)]">
          {items.map((it, bi) => (
            <li key={bi} className="leading-relaxed">
              {renderInline(it)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (numbered) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^\d+[.)]\s+(.+)$/);
        if (!m) break;
        items.push(m[1]);
        i += 1;
      }
      nodes.push(
        <ol key={`ol-${keyIdx++}`} className="my-1.5 pl-4 list-decimal space-y-1 text-[13px] text-[var(--text-secondary)]">
          {items.map((it, ni) => (
            <li key={ni} className="leading-relaxed">
              {renderInline(it)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    nodes.push(
      <p key={`p-${keyIdx++}`} className="my-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)] break-words">
        {renderInline(trimmed)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-0.5 min-w-0">{nodes}</div>;
};
