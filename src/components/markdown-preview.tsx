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
        className="space-y-2 pl-5 text-sm text-[color:var(--foreground)]"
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
          className="font-[family-name:var(--font-display)] text-3xl leading-tight text-[color:var(--foreground)]"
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
          className="pt-6 font-[family-name:var(--font-display)] text-xl leading-tight text-[color:var(--foreground)]"
          key={`h2-${line}`}
        >
          {line.slice(3)}
        </h2>,
      );
      continue;
    }

    if (line.startsWith("- ")) {
      listItems.push(line.slice(2));
      continue;
    }

    flushList();
    elements.push(
      <p
        className="text-sm leading-7 text-[color:var(--foreground)]/85"
        key={`p-${line}`}
      >
        {line}
      </p>,
    );
  }

  flushList();

  return <div className="space-y-3">{elements}</div>;
}
