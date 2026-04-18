import * as React from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils";

interface MarkdownRendererProps {
  children: string;
}

export function MarkdownRenderer({ children }: MarkdownRendererProps) {
  return (
    <div className="space-y-3">
      <Markdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
        {children}
      </Markdown>
    </div>
  );
}

interface HighlightedPreProps extends React.HTMLAttributes<HTMLPreElement> {
  children: string;
  language: string;
}

const HighlightedPre = React.memo(
  ({ children, language, ...props }: HighlightedPreProps) => {
    const [tokens, setTokens] = React.useState<Array<
      Array<{
        content: string;
        htmlStyle?: React.CSSProperties | string;
      }>
    > | null>(null);

    React.useEffect(() => {
      let isMounted = true;
      setTokens(null);

      const highlight = async () => {
        try {
          const { codeToTokens, bundledLanguages } = await import("shiki");

          if (!(language in bundledLanguages)) {
            if (isMounted) {
              setTokens([]);
            }
            return;
          }

          const highlightedCode = await codeToTokens(children, {
            lang: language as keyof typeof bundledLanguages,
            defaultColor: false,
            themes: { light: "github-light", dark: "github-dark" },
          });

          if (isMounted) {
            setTokens(
              highlightedCode.tokens as Array<
                Array<{
                  content: string;
                  htmlStyle?: React.CSSProperties | string;
                }>
              >,
            );
          }
        } catch {
          if (isMounted) {
            setTokens([]);
          }
        }
      };

      void highlight();

      return () => {
        isMounted = false;
      };
    }, [children, language]);

    if (tokens === null || tokens.length === 0) {
      return <pre {...props}>{children}</pre>;
    }

    return (
      <pre {...props}>
        <code>
          {tokens.map((line, lineIndex) => (
            <React.Fragment
              // biome-ignore lint/suspicious/noArrayIndexKey: shiki token lines have no stable IDs
              key={lineIndex}
            >
              <span>
                {line.map((token, tokenIndex) => {
                  const style =
                    typeof token.htmlStyle === "string"
                      ? undefined
                      : token.htmlStyle;
                  return (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: shiki tokens have no stable IDs
                      key={tokenIndex}
                      className="text-shiki-light bg-shiki-light-bg dark:text-shiki-dark dark:bg-shiki-dark-bg"
                      style={style}
                    >
                      {token.content}
                    </span>
                  );
                })}
              </span>
              {lineIndex !== tokens.length - 1 && "\n"}
            </React.Fragment>
          ))}
        </code>
      </pre>
    );
  },
);
HighlightedPre.displayName = "HighlightedPre";

interface CodeBlockProps extends React.HTMLAttributes<HTMLPreElement> {
  children: React.ReactNode;
  className?: string;
  language: string;
}

const CodeBlock = ({
  children,
  className,
  language,
  ...restProps
}: CodeBlockProps) => {
  const code =
    typeof children === "string"
      ? children
      : childrenTakeAllStringContents(children);

  const preClass = cn(
    "overflow-x-scroll border bg-background/50 p-4 font-mono text-sm [scrollbar-width:none]",
    className,
  );

  return (
    <div className="group/code relative mb-4">
      <HighlightedPre language={language} className={preClass} {...restProps}>
        {code}
      </HighlightedPre>
      <div className="invisible absolute right-2 top-2 flex space-x-1 p-1 opacity-0 transition-all duration-200 group-hover/code:visible group-hover/code:opacity-100">
        <CopyButton content={code} copyMessage="Copied code to clipboard" />
      </div>
    </div>
  );
};

function childrenTakeAllStringContents(element: unknown): string {
  if (typeof element === "string") return element;
  if (
    element &&
    typeof element === "object" &&
    "props" in element &&
    element.props &&
    typeof element.props === "object" &&
    "children" in element.props
  ) {
    const children = (element.props as { children: unknown }).children;
    if (Array.isArray(children)) {
      return children
        .map((child) => childrenTakeAllStringContents(child))
        .join("");
    }
    return childrenTakeAllStringContents(children);
  }
  return "";
}

// biome-ignore lint/suspicious/noExplicitAny: markdown components require flexible typing
const COMPONENTS: any = {
  h1: withClass(
    "h1",
    "font-display text-2xl font-bold uppercase tracking-[0.04em]",
  ),
  h2: withClass(
    "h2",
    "font-display text-xl font-bold uppercase tracking-[0.04em]",
  ),
  h3: withClass(
    "h3",
    "font-display text-lg font-bold uppercase tracking-[0.04em]",
  ),
  h4: withClass("h4", "font-semibold text-base"),
  h5: withClass("h5", "font-medium"),
  strong: withClass("strong", "font-semibold"),
  a: withClass("a", "text-accent underline underline-offset-2"),
  blockquote: withClass("blockquote", "border-l-2 border-accent pl-4"),
  code: ({
    children,
    className,
    node: _node,
    ...rest
  }: React.ComponentProps<"code"> & { node?: unknown }) => {
    const match = /language-(\w+)/.exec(className || "");
    return match ? (
      <CodeBlock className={className} language={match[1]} {...rest}>
        {children}
      </CodeBlock>
    ) : (
      <code
        className={cn(
          "font-mono [:not(pre)>&]:border [:not(pre)>&]:bg-background/50 [:not(pre)>&]:px-1 [:not(pre)>&]:py-0.5",
        )}
        {...rest}
      >
        {children}
      </code>
    );
  },
  pre: ({ children }: React.ComponentProps<"pre">) => children,
  ol: withClass("ol", "list-decimal space-y-2 pl-6"),
  ul: withClass("ul", "list-disc space-y-2 pl-6"),
  li: withClass("li", "my-1.5"),
  table: withClass(
    "table",
    "w-full border-collapse overflow-y-auto border border-foreground/20",
  ),
  th: withClass(
    "th",
    "border border-foreground/20 px-4 py-2 text-left font-bold [&[align=center]]:text-center [&[align=right]]:text-right",
  ),
  td: withClass(
    "td",
    "border border-foreground/20 px-4 py-2 text-left [&[align=center]]:text-center [&[align=right]]:text-right",
  ),
  tr: withClass("tr", "m-0 border-t p-0 even:bg-muted"),
  p: withClass("p", "whitespace-pre-wrap"),
  hr: withClass("hr", "border-foreground/20"),
};

function withClass(Tag: string, classes: string) {
  // biome-ignore lint/suspicious/noExplicitAny: markdown component factory
  const Component = ({ node: _node, ...props }: any) => (
    <Tag className={classes} {...props} />
  );
  Component.displayName = Tag;
  return Component;
}

export default MarkdownRenderer;
