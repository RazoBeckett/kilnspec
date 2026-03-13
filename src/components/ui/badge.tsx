import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center border-2 px-2 py-0.5 font-[family-name:var(--font-ibm-mono)] text-[10px] uppercase tracking-[0.04em]",
  {
    variants: {
      variant: {
        default:
          "border-[var(--border-strong)] bg-[var(--bg-inverted)] text-[var(--text-inverted)]",
        secondary:
          "border-[var(--border-strong)] bg-[var(--bg-primary)] text-[var(--text-primary)]",
        outline:
          "border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)]",
        destructive:
          "border-[var(--accent)] bg-transparent text-[var(--accent)]",
        status:
          "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-muted)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
