"use client";

import { ChevronRight, File, Folder, FolderOpen } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import type { BlueprintDocument } from "@/db/schema";
import { AGENTS, type AgentStatus } from "@/lib/blueprint";
import { cn } from "@/lib/utils";

interface FileNode {
  id: string;
  name: string;
  type: "file" | "folder";
  children?: FileNode[];
  isOpen?: boolean;
}

const defaultFileTree: FileNode[] = [
  {
    id: "src",
    name: "src",
    type: "folder",
    isOpen: true,
    children: [
      {
        id: "components",
        name: "components",
        type: "folder",
        isOpen: false,
        children: [
          { id: "button.tsx", name: "button.tsx", type: "file" },
          { id: "card.tsx", name: "card.tsx", type: "file" },
        ],
      },
      { id: "app.tsx", name: "app.tsx", type: "file" },
      { id: "main.tsx", name: "main.tsx", type: "file" },
    ],
  },
  {
    id: "docs",
    name: "docs",
    type: "folder",
    isOpen: false,
    children: [
      { id: "readme.md", name: "README.md", type: "file" },
      { id: "api.md", name: "API.md", type: "file" },
    ],
  },
  { id: "package.json", name: "package.json", type: "file" },
];

interface LeftSidebarProps {
  blueprintId: string;
  documents: BlueprintDocument[];
  agentStatuses: Record<number, AgentStatus>;
}

type TabValue = "agents" | "files";

function getStatusColor(status: AgentStatus): string {
  switch (status) {
    case "Running":
      return "var(--status-running)";
    case "Complete":
      return "var(--status-complete)";
    case "Needs Input":
      return "var(--status-needs-input)";
    default:
      return "var(--status-idle)";
  }
}

function statusBadge(status: AgentStatus) {
  return status.toLowerCase().replace(/\s+/g, " ");
}

interface FileTreeNodeProps {
  node: FileNode;
  level: number;
  onToggle: (nodeId: string) => void;
}

function FileTreeNode({ node, level, onToggle }: FileTreeNodeProps) {
  const paddingLeft = level * 12 + 8;

  if (node.type === "folder") {
    return (
      <div>
        <button
          type="button"
          onClick={() => onToggle(node.id)}
          className="flex w-full items-center gap-1 py-1 pr-2 text-left transition hover:bg-[rgba(17,17,17,0.04)]"
          style={{ paddingLeft }}
        >
          <ChevronRight
            size={12}
            className={cn(
              "shrink-0 text-[var(--text-muted)] transition-transform",
              node.isOpen && "rotate-90",
            )}
            aria-label={node.isOpen ? "Collapse folder" : "Expand folder"}
          />
          {node.isOpen ? (
            <FolderOpen
              size={16}
              className="shrink-0 text-[var(--text-muted)]"
              aria-label="Open folder"
            />
          ) : (
            <Folder
              size={16}
              className="shrink-0 text-[var(--text-muted)]"
              aria-label="Closed folder"
            />
          )}
          <span className="font-[family-name:var(--font-ibm-mono)] text-[13px] text-[var(--text-primary)]">
            {node.name}
          </span>
        </button>
        {node.isOpen && node.children && (
          <div>
            {node.children.map((child) => (
              <FileTreeNode
                key={child.id}
                node={child}
                level={level + 1}
                onToggle={onToggle}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      className="flex w-full items-center gap-2 py-1 pr-2 text-left transition hover:bg-[rgba(17,17,17,0.04)]"
      style={{ paddingLeft: paddingLeft + 12 }}
    >
      <File
        size={16}
        className="shrink-0 text-[var(--text-muted)]"
        aria-label="File"
      />
      <span className="font-[family-name:var(--font-ibm-mono)] text-[13px] text-[var(--text-primary)]">
        {node.name}
      </span>
    </button>
  );
}

export function LeftSidebar({
  blueprintId,
  documents,
  agentStatuses,
}: LeftSidebarProps) {
  const [activeTab, setActiveTab] = React.useState<TabValue>("agents");
  const [fileTree, setFileTree] = React.useState<FileNode[]>(defaultFileTree);

  const handleToggleFolder = (nodeId: string) => {
    const toggleNode = (nodes: FileNode[]): FileNode[] => {
      return nodes.map((node) => {
        if (node.id === nodeId) {
          return { ...node, isOpen: !node.isOpen };
        }
        if (node.children) {
          return { ...node, children: toggleNode(node.children) };
        }
        return node;
      });
    };
    setFileTree(toggleNode(fileTree));
  };

  return (
    <aside className="flex h-full w-[240px] flex-col border-r-2 border-[var(--border-strong)] bg-[var(--bg-primary)]">
      <div className="flex border-b-2 border-[var(--border-strong)]">
        <button
          type="button"
          onClick={() => setActiveTab("agents")}
          className={cn(
            "flex-1 px-4 py-3 font-[family-name:var(--font-barlow)] text-[13px] font-bold uppercase tracking-[0.04em] transition",
            activeTab === "agents"
              ? "border-b-2 border-b-[var(--accent)] bg-[var(--bg-inverted)] text-[var(--text-inverted)]"
              : "text-[var(--text-primary)] hover:bg-[rgba(17,17,17,0.04)]",
          )}
          style={{
            marginBottom: activeTab === "agents" ? "-2px" : "0",
          }}
        >
          Agents
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("files")}
          className={cn(
            "flex-1 px-4 py-3 font-[family-name:var(--font-barlow)] text-[13px] font-bold uppercase tracking-[0.04em] transition",
            activeTab === "files"
              ? "border-b-2 border-b-[var(--accent)] bg-[var(--bg-inverted)] text-[var(--text-inverted)]"
              : "text-[var(--text-primary)] hover:bg-[rgba(17,17,17,0.04)]",
          )}
          style={{
            marginBottom: activeTab === "files" ? "-2px" : "0",
          }}
        >
          Files
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {activeTab === "agents" ? (
          <div className="p-4">
            <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Status
            </p>

            <div className="mt-4 grid gap-2">
              {AGENTS.map((agent) => (
                <div
                  className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-3"
                  key={agent.index}
                  style={
                    agentStatuses[agent.index] === "Running"
                      ? {
                          backgroundColor: "var(--bg-inverted)",
                          borderColor: "var(--accent)",
                        }
                      : {}
                  }
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-block h-2 w-2 ${agentStatuses[agent.index] === "Running" ? "status-pulse" : ""}`}
                      style={{
                        backgroundColor: getStatusColor(
                          agentStatuses[agent.index],
                        ),
                      }}
                    />
                    <span
                      className="font-[family-name:var(--font-barlow)] text-[13px] font-bold uppercase tracking-[0.04em]"
                      style={{
                        color:
                          agentStatuses[agent.index] === "Running"
                            ? "var(--text-inverted)"
                            : "var(--text-primary)",
                      }}
                    >
                      {agent.name}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span
                      className="font-[family-name:var(--font-ibm-mono)] text-[11px]"
                      style={{
                        color:
                          agentStatuses[agent.index] === "Running"
                            ? "var(--text-inverted)"
                            : "var(--text-muted)",
                      }}
                    >
                      {agent.label}
                    </span>
                    <span
                      className="font-[family-name:var(--font-ibm-mono)] text-[11px] uppercase tracking-[0.04em]"
                      style={{
                        color:
                          agentStatuses[agent.index] === "Running"
                            ? "var(--text-inverted)"
                            : "var(--text-muted)",
                      }}
                    >
                      {statusBadge(agentStatuses[agent.index])}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-2">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 pb-2">
              <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Explorer
              </p>
              <span className="font-[family-name:var(--font-ibm-mono)] text-xs text-[var(--text-muted)]">
                {documents.length}
              </span>
            </div>

            <div className="mt-2">
              {fileTree.map((node) => (
                <FileTreeNode
                  key={node.id}
                  node={node}
                  level={0}
                  onToggle={handleToggleFolder}
                />
              ))}
            </div>

            {documents.length > 0 && (
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-2">
                <p className="px-4 font-[family-name:var(--font-ibm-mono)] text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  Generated Documents
                </p>
                <div className="mt-2 grid gap-1 px-2">
                  {documents.map((document) => (
                    <Link
                      className="flex items-center gap-2 border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-2 transition hover:border-[var(--accent)]"
                      href={`/blueprint/${blueprintId}/export`}
                      key={document.id}
                    >
                      <File
                        size={16}
                        className="shrink-0 text-[var(--text-muted)]"
                        aria-label="File"
                      />
                      <span className="truncate font-[family-name:var(--font-ibm-mono)] text-[13px] text-[var(--text-primary)]">
                        {document.filename}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
