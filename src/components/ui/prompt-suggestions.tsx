interface PromptSuggestionsProps {
  label: string;
  append: (message: { role: "user"; content: string }) => void;
  suggestions: string[];
}

export function PromptSuggestions({
  label,
  append,
  suggestions,
}: PromptSuggestionsProps) {
  return (
    <div className="space-y-6">
      <h2 className="text-center font-display text-2xl font-bold uppercase tracking-[0.04em]">
        {label}
      </h2>
      <div className="flex gap-4 text-sm">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            onClick={() => append({ role: "user", content: suggestion })}
            className="h-max flex-1 border-2 border-border-subtle bg-transparent p-4 font-mono text-left text-muted-foreground transition hover:border-border-strong hover:text-foreground"
            type="button"
          >
            <p>{suggestion}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
