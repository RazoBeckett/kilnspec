"use client";

import { ChevronRight, File, FolderOpen } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import type { BlueprintDocument } from "@/db/schema";
import { AGENTS, type AgentStatus } from "@/lib/blueprint";
import { cn } from "@/lib/utils";

interface FileNode {
  id: string;
  href?: string;
  name: string;
  type: "file" | "folder";
  children?: FileNode[];
  isOpen?: boolean;
}

interface LeftSidebarProps {
  blueprintId: string;
  documents: BlueprintDocument[];
  agentStatuses: Record<number, AgentStatus>;
}

type TabValue = "agents" | "files";

function getStatusDot(status: AgentStatus): string {
  switch (status) {
    case "running":
      return "bg-[var(--status-running)] status-pulse";
    case "failed":
      return "bg-[var(--status-failed)]";
    case "idle":
      return "bg-[var(--status-idle)]";
    default:
      return "bg-[var(--status-idle)]";
  }
}

function buildGeneratedFileTree(
  blueprintId: string,
  documents: BlueprintDocument[],
): FileNode[] {
  if (documents.length === 0) return [];
  return [
    {
      id: "generated",
      name: "generated",
      type: "folder",
      isOpen: true,
      children: documents
        .slice()
        .sort((a, b) => a.filename.localeCompare(b.filename))
        .map((doc) => ({
          id: doc.id,
          href: `/blueprint/${blueprintId}/export`,
          name: doc.filename,
          type: "file" as const,
        })),
    },
  ];
}

function FileTreeNode({
  node,
  level,
  onToggle,
}: {
  node: FileNode;
  level: number;
  onToggle: (id: string) => void;
}) {
  const pl = level * 10 + 12;

  if (node.type === "folder") {
    return (
      <div>
        <button
          type="button"
          onClick={() => onToggle(node.id)}
          className="flex w-full items-center gap-1.5 py-1.5 pr-3 text-left transition hover:bg-[var(--bg-elevated)]"
          style={{ paddingLeft: pl }}
        >
          <ChevronRight
            size={11}
            className={cn(
              "shrink-0 text-[var(--text-muted)] transition-transform",
              node.isOpen && "rotate-90",
            )}
          />
          <FolderOpen size={13} className="shrink-0 text-[var(--text-muted)]" />
          <span className="text-xs text-[var(--text-primary)]">
            {node.name}
          </span>
        </button>
        {node.isOpen &&
          node.children?.map((child) => (
            <FileTreeNode
              key={child.id}
              node={child}
              level={level + 1}
              onToggle={onToggle}
            />
          ))}
      </div>
    );
  }

  const inner = (
    <>
      <File size={13} className="shrink-0 text-[var(--text-muted)]" />
      <span className="truncate text-xs text-[var(--text-primary)]">
        {node.name}
      </span>
    </>
  );

  if (node.href) {
    return (
      <Link
        href={node.href}
        className="flex w-full items-center gap-1.5 py-1.5 pr-3 transition hover:bg-[var(--bg-elevated)]"
        style={{ paddingLeft: pl + 10 }}
      >
        {inner}
      </Link>
    );
  }

  return (
    <div
      className="flex w-full items-center gap-1.5 py-1.5 pr-3"
      style={{ paddingLeft: pl + 10 }}
    >
      {inner}
    </div>
  );
}

export function LeftSidebar({
  blueprintId,
  documents,
  agentStatuses,
}: LeftSidebarProps) {
  const [activeTab, setActiveTab] = React.useState<TabValue>("agents");
  const [fileTree, setFileTree] = React.useState<FileNode[]>(() =>
    buildGeneratedFileTree(blueprintId, documents),
  );

  React.useEffect(() => {
    setFileTree(buildGeneratedFileTree(blueprintId, documents));
  }, [blueprintId, documents]);

  const handleToggle = React.useCallback((nodeId: string) => {
    const toggle = (nodes: FileNode[]): FileNode[] =>
      nodes.map((n) => {
        if (n.id === nodeId) return { ...n, isOpen: !n.isOpen };
        if (n.children) return { ...n, children: toggle(n.children) };
        return n;
      });
    setFileTree((t) => toggle(t));
  }, []);

  return (
    <aside className="flex h-full flex-col bg-[var(--bg-surface)]">
      {/* Tabs */}
      <div className="flex shrink-0 border-b border-[var(--border-subtle)]">
        {(["agents", "files"] as TabValue[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              "flex-1 py-2.5 text-[10px] font-medium uppercase tracking-wider transition",
              activeTab === tab
                ? "border-b-2 border-b-[var(--accent)] text-[var(--accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {activeTab === "agents" ? (
          <div className="p-3 space-y-1">
            {AGENTS.map((agent) => {
              const status = agentStatuses[agent.index] ?? "idle";
              const isRunning = status === "running";
              return (
                <div
                  key={agent.index}
                  className={cn(
                    "flex flex-col gap-1 border p-3 transition",
                    isRunning
                      ? "border-[var(--accent)] bg-[var(--accent-surface)]"
                      : "border-[var(--border-subtle)] bg-transparent",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn("h-2 w-2 shrink-0", getStatusDot(status))}
                    />
                    <span
                      className={cn(
                        "text-[11px] font-medium uppercase tracking-wide",
                        isRunning
                          ? "text-[var(--accent)]"
                          : "text-[var(--text-primary)]",
                      )}
                    >
                      {agent.name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pl-4">
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {agent.label}
                    </span>
                    <span
                      className={cn(
                        "text-[9px] uppercase tracking-wider",
                        isRunning
                          ? "text-[var(--accent)]"
                          : "text-[var(--text-muted)]",
                      )}
                    >
                      {status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-2">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 pb-2">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Explorer
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">
                {documents.length}
              </span>
            </div>
            <div className="mt-1">
              {fileTree.length > 0 ? (
                fileTree.map((node) => (
                  <FileTreeNode
                    key={node.id}
                    node={node}
                    level={0}
                    onToggle={handleToggle}
                  />
                ))
              ) : (
                <div className="px-3 py-4">
                  <p className="text-[11px] font-medium text-[var(--text-primary)]">
                    No files yet
                  </p>
                  <p className="mt-1 text-[10px] leading-4 text-[var(--text-muted)]">
                    PRD.md appears after document generation.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
