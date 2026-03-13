"use client";

import { ArrowUp, Globe, Paperclip, Settings2 } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FeatureToggleProps {
  icon?: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "default" | "accent";
}

function FeatureToggle({
  icon,
  label,
  active = false,
  onClick,
  disabled = false,
  variant = "default",
}: FeatureToggleProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 border-2 px-3 py-1 font-mono text-xs uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? variant === "accent"
            ? "border-accent bg-accent text-bg-primary"
            : "border-border-strong bg-bg-inverted text-text-inverted"
          : variant === "accent"
            ? "border-accent bg-transparent text-accent hover:bg-accent hover:text-bg-primary"
            : "border-border-subtle bg-transparent text-text-muted hover:border-border-strong hover:text-text-primary",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

interface ActionIconProps {
  icon: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  label: string;
}

function ActionIcon({
  icon,
  onClick,
  disabled = false,
  label,
}: ActionIconProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="flex size-8 items-center justify-center text-text-muted transition-colors hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-50"
    >
      {icon}
    </button>
  );
}

interface PromptInputProps {
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  features?: {
    id: string;
    icon?: React.ReactNode;
    label: string;
    active?: boolean;
    onToggle?: () => void;
    variant?: "default" | "accent";
  }[];
  actions?: {
    id: string;
    icon: React.ReactNode;
    label: string;
    onClick?: () => void;
  }[];
  showAttachment?: boolean;
  onAttachment?: () => void;
  showSearch?: boolean;
  onSearch?: () => void;
}

function PromptInput({
  value = "",
  onChange,
  onSubmit,
  placeholder = "Describe your product idea...",
  disabled = false,
  className,
  features = [],
  actions = [],
  showAttachment = true,
  onAttachment,
  showSearch = true,
  onSearch,
}: PromptInputProps) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const [internalValue, setInternalValue] = React.useState(value);

  const currentValue = onChange ? value : internalValue;
  const handleChange = (newValue: string) => {
    if (onChange) {
      onChange(newValue);
    } else {
      setInternalValue(newValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit?.();
    }
  };

  const adjustHeight = React.useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, []);

  React.useEffect(() => {
    adjustHeight();
  }, [adjustHeight]);

  const hasValue = currentValue.trim().length > 0;

  return (
    <div
      className={cn(
        "border-2 border-border-strong bg-bg-primary transition-colors focus-within:border-accent",
        className,
      )}
    >
      <textarea
        ref={textareaRef}
        value={currentValue}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        rows={1}
        className="block w-full resize-none border-0 bg-transparent px-4 pt-4 pb-2 font-mono text-sm text-text-primary outline-none placeholder:text-text-muted disabled:cursor-not-allowed disabled:opacity-50"
      />

      <div className="flex items-center justify-between gap-2 px-3 pb-3">
        <div className="flex items-center gap-1">
          {showAttachment && (
            <ActionIcon
              icon={<Paperclip className="size-4" />}
              onClick={onAttachment}
              disabled={disabled}
              label="Attach file"
            />
          )}
          {showSearch && (
            <ActionIcon
              icon={<Globe className="size-4" />}
              onClick={onSearch}
              disabled={disabled}
              label="Search web"
            />
          )}
          {actions.map((action) => (
            <ActionIcon
              key={action.id}
              icon={action.icon}
              onClick={action.onClick}
              disabled={disabled}
              label={action.label}
            />
          ))}

          {(showAttachment || showSearch || actions.length > 0) &&
            features.length > 0 && (
              <div className="mx-2 h-5 w-px bg-border-subtle" />
            )}

          <div className="flex items-center gap-2">
            {features.map((feature) => (
              <FeatureToggle
                key={feature.id}
                icon={feature.icon}
                label={feature.label}
                active={feature.active}
                onClick={feature.onToggle}
                disabled={disabled}
                variant={feature.variant}
              />
            ))}
          </div>
        </div>

        <Button
          onClick={onSubmit}
          disabled={disabled || !hasValue}
          variant={hasValue ? "default" : "outline"}
          size="icon"
          className={cn(
            "size-9 shrink-0 transition-colors",
            hasValue
              ? "border-2 border-accent bg-accent text-bg-primary hover:bg-accent-hover"
              : "border-2 border-border-subtle text-text-muted",
          )}
        >
          <ArrowUp className="size-5" />
        </Button>
      </div>
    </div>
  );
}

function PromptInputSimple({
  value = "",
  onChange,
  onSubmit,
  placeholder = "Describe your product idea...",
  disabled = false,
  className,
}: Pick<
  PromptInputProps,
  "value" | "onChange" | "onSubmit" | "placeholder" | "disabled" | "className"
>) {
  return (
    <PromptInput
      value={value}
      onChange={onChange}
      onSubmit={onSubmit}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
      showAttachment={false}
      showSearch={false}
      features={[]}
    />
  );
}

function PromptInputDemo() {
  const [value, setValue] = React.useState("");
  const [thinkActive, setThinkActive] = React.useState(false);
  const [canvasActive, setCanvasActive] = React.useState(false);

  return (
    <PromptInput
      value={value}
      onChange={setValue}
      onSubmit={() => console.log("Submit:", value)}
      placeholder="I want to build YouTube like video streaming platform"
      features={[
        {
          id: "think",
          icon: <Settings2 className="size-3.5" />,
          label: "Think",
          active: thinkActive,
          onToggle: () => setThinkActive(!thinkActive),
        },
        {
          id: "canvas",
          icon: <Settings2 className="size-3.5" />,
          label: "Canvas",
          active: canvasActive,
          onToggle: () => setCanvasActive(!canvasActive),
          variant: "accent",
        },
      ]}
    />
  );
}

export {
  PromptInput,
  PromptInputSimple,
  PromptInputDemo,
  FeatureToggle,
  ActionIcon,
};
