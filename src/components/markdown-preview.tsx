import type * as React from "react";

interface MarkdownPreviewProps {
  content: string;
}

export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  const blocks = content.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length === 0) {
      return;
    }

    elements.push(
      <ul
        className="space-y-2 pl-5 font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-primary)]"
        key={`list-${elements.length}`}
      >
        {listItems.map((item) => (
          <li key={item} className="list-disc">
            {item}
          </li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  for (const line of blocks) {
    if (!line.trim()) {
      flushList();
      continue;
    }

    if (line.startsWith("# ")) {
      flushList();
      elements.push(
        <h1
          className="font-[family-name:var(--font-barlow)] text-[1.5rem] font-bold uppercase leading-tight tracking-[0.04em] text-[var(--text-primary)]"
          key={`h1-${line}`}
        >
          {line.slice(2)}
        </h1>,
      );
      continue;
    }

    if (line.startsWith("## ")) {
      flushList();
      elements.push(
        <h2
          className="pt-6 font-[family-name:var(--font-barlow)] text-[1.25rem] font-bold uppercase leading-tight tracking-[0.04em] text-[var(--text-primary)]"
          key={`h2-${line}`}
        >
          {line.slice(3)}
        </h2>,
      );
      continue;
    }

    if (line.startsWith("### ")) {
      flushList();
      elements.push(
        <h3
          className="pt-4 font-[family-name:var(--font-barlow)] text-[1rem] font-bold uppercase leading-tight tracking-[0.04em] text-[var(--text-primary)]"
          key={`h3-${line}`}
        >
          {line.slice(4)}
        </h3>,
      );
      continue;
    }

    if (line.startsWith("- ")) {
      listItems.push(line.slice(2));
      continue;
    }

    if (line.startsWith("```")) {
      flushList();
      continue;
    }

    if (line.trim().startsWith("`") && line.trim().endsWith("`")) {
      flushList();
      elements.push(
        <code
          className="block bg-[var(--bg-code)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-code)]"
          key={`code-${line}`}
        >
          {line.trim().slice(1, -1)}
        </code>,
      );
      continue;
    }

    flushList();
    elements.push(
      <p
        className="font-[family-name:var(--font-ibm-mono)] text-sm leading-7 text-[var(--text-primary)]"
        key={`p-${line}`}
      >
        {line}
      </p>,
    );
  }

  flushList();

  return <div className="space-y-3 section-reveal">{elements}</div>;
}
