import type { Blueprint, BlueprintMessage } from "@/db/schema";
import type { AgentIndex, ConfirmCardSpec, UiSpec } from "@/lib/blueprint";

interface EngineMessage {
  role: BlueprintMessage["role"];
  content: string;
}

interface WorkflowStep {
  agentIndex: AgentIndex;
  runOutput: string;
  agentMessage: string;
  assistantMessage: string;
  uiSpec?: UiSpec;
}

function clampSnippet(value: string, maxLength = 220) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength - 1)}…`
    : normalized;
}

export function deriveBlueprintTitle(input: string) {
  const title = clampSnippet(
    input
      .replace(/[^\w\s-]/g, " ")
      .split(/\s+/)
      .slice(0, 7)
      .join(" "),
    48,
  );

  return title || "Untitled Blueprint";
}

function findLatestUserInput(messages: EngineMessage[]) {
  return (
    [...messages].reverse().find((message) => message.role === "user")
      ?.content ?? ""
  );
}

function collectStructuredInputs(messages: EngineMessage[]) {
  return messages
    .filter((message) => message.role === "user")
    .reduce<Record<string, string>>((accumulator, message) => {
      const lines = message.content
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      for (const line of lines) {
        const [key, ...rest] = line.split(":");
        if (!key || rest.length === 0) {
          continue;
        }

        accumulator[key.trim().toLowerCase()] = rest.join(":").trim();
      }

      return accumulator;
    }, {});
}

export function buildWorkflowStep(
  messages: EngineMessage[],
): WorkflowStep | null {
  const userMessages = messages.filter((message) => message.role === "user");
  const stage = userMessages.length;
  const latestInput = clampSnippet(findLatestUserInput(messages));
  const structuredInputs = collectStructuredInputs(messages);

  if (stage === 1) {
    return {
      agentIndex: 1,
      runOutput: [
        "Feasibility rating: Buildable with moderate complexity.",
        "Dependencies: authentication, session persistence, structured chat storage, document generation.",
        "Blockers: none identified if session persistence and provider billing controls are scoped early.",
        `Unresolved questions: target user, success metric, launch constraints. Context: ${latestInput}`,
      ].join("\n"),
      agentMessage: [
        "Feasibility Analyst",
        "Buildable as a web product with moderate complexity.",
        "Critical dependencies are auth, provider routing, persistent conversation state, and markdown export.",
      ].join("\n"),
      assistantMessage:
        "The feasibility pass is clean enough to continue, but it still needs sharper operating constraints before architecture can lock.",
      uiSpec: {
        type: "FormCard",
        props: {
          question: "Close the main feasibility gaps.",
          fields: [
            {
              id: "target user",
              label: "Target user",
              type: "text",
              required: true,
              placeholder: "Indie founders, product teams, etc.",
            },
            {
              id: "primary outcome",
              label: "Primary outcome",
              type: "text",
              required: true,
              placeholder: "What should feel faster or easier?",
            },
            {
              id: "constraints",
              label: "Constraints",
              type: "text",
              required: true,
              placeholder: "Budget, timeline, compliance, or launch limits",
            },
          ],
        },
      },
    };
  }

  if (stage === 2) {
    return {
      agentIndex: 2,
      runOutput: [
        "Architecture proposal: Next.js 16 App Router, Better Auth, Drizzle, Valkey, server actions for mutations, streamed generation route for PRD output.",
        "Core modules: dashboard, blueprint workspace, orchestration layer, document generator, export surface, preference management.",
        "Data entities: blueprints, messages, agent_runs, documents, user_preferences.",
        `Assumptions to validate: ${structuredInputs.constraints ?? "v1 should stay single-user and private-by-default."}`,
      ].join("\n"),
      agentMessage: [
        "Architecture Planner",
        "Recommended stack aligns with the PRD and keeps the interaction loop server-first, fast, and resumable.",
      ].join("\n"),
      assistantMessage:
        "Architecture is mostly locked. I need one product policy decision that affects auth, cost, and session complexity.",
      uiSpec: {
        type: "ChoiceCard",
        props: {
          question: "How should v1 gate access to a new blueprint session?",
          options: [
            {
              label: "Account required",
              value: "account_required",
              description:
                "Fastest secure path for private sessions and provider cost control.",
            },
            {
              label: "One anonymous trial",
              value: "anonymous_trial",
              description:
                "Better conversion, but adds session migration and abuse controls.",
            },
            {
              label: "Invite only",
              value: "invite_only",
              description:
                "Simplest to operate if the product is still being validated.",
            },
          ],
        },
      },
    };
  }

  if (stage === 3) {
    return {
      agentIndex: 3,
      runOutput: [
        "Top risks:",
        "1. Provider cost can spike without session caps or paid-plan controls.",
        "2. Scope creep can pull v1 into collaboration, uploads, or integrations too early.",
        "3. Conversation quality collapses if the orchestrator accepts vague answers without structured follow-up.",
        `Mitigation focus: ${structuredInputs.constraints ?? "keep v1 private, narrow, and metered."}`,
      ].join("\n"),
      agentMessage: [
        "Risk Analyst",
        "The main failure modes are not technical. They are policy drift, cost leakage, and weak validation loops.",
      ].join("\n"),
      assistantMessage:
        "Risk review is back. Confirm the default guardrails so execution planning can sequence the MVP around them.",
      uiSpec: {
        type: "ConfirmCard",
        props: {
          message:
            "Keep blueprints private by default, cap usage until billing is settled, and defer anonymous sessions and public galleries to v2?",
          confirmLabel: "Yes, keep v1 tight",
          cancelLabel: "No, reopen scope",
        },
      },
    };
  }

  if (stage === 4) {
    return {
      agentIndex: 4,
      runOutput: [
        "Roadmap:",
        "Phase 1: Data model, auth flows, dashboard, model selection.",
        "Phase 2: Three-panel workspace, message persistence, structured inputs.",
        "Phase 3: Specialist workflow orchestration, agent status, PRD generation, export.",
        "Phase 4: Retry paths, polish, onboarding, deployment hardening.",
      ].join("\n"),
      agentMessage: [
        "Execution Planner",
        "All four specialists have completed a pass. The blueprint is ready for document generation.",
      ].join("\n"),
      assistantMessage:
        "Everything required for the first blueprint pass is in place. Generate the PRD when you’re ready.",
      uiSpec: {
        type: "ConfirmCard",
        props: {
          message: "Ready to generate your blueprint?",
          confirmLabel: "Generate PRD.md",
          cancelLabel: "Keep refining",
        },
      },
    };
  }

  return null;
}

function collectDecisionSummary(messages: EngineMessage[]) {
  const structuredInputs = collectStructuredInputs(messages);

  return {
    targetUser:
      structuredInputs["target user"] ??
      "Indie developers and technical founders",
    primaryOutcome:
      structuredInputs["primary outcome"] ??
      "Turn a rough idea into a production-ready blueprint without manual discovery drift",
    constraints:
      structuredInputs.constraints ??
      "Keep v1 private-by-default, single-user, and tightly scoped around blueprint generation",
    accessModel: structuredInputs.selection ?? "Account required",
    riskPosture:
      structuredInputs.confirmation ??
      "Private sessions, usage limits before billing, and no collaboration features in v1",
  };
}

function ensureHeadingPrefix(value: string) {
  return value.startsWith("##") ? value : `## ${value}`;
}

export function splitDocumentSections(content: string) {
  const [header, ...bodySections] = content.split("\n## ");

  return [
    header,
    ...bodySections.map((section) => ensureHeadingPrefix(section)),
  ].filter(Boolean);
}

export function buildPrdContent(
  blueprint: Blueprint,
  messages: EngineMessage[],
) {
  const firstIdea =
    messages.find((message) => message.role === "user")?.content ??
    blueprint.title ??
    "Untitled idea";
  const decisions = collectDecisionSummary(messages);

  return [
    `# ${blueprint.title ?? "KilnSpec Blueprint"} - Product Requirements Document`,
    "",
    "## 1. Problem Statement",
    `${clampSnippet(firstIdea, 420)}.`,
    "",
    "## 2. Proposed Solution",
    `${decisions.primaryOutcome}. The product runs a guided multi-agent workflow that turns ambiguity into validated delivery inputs.`,
    "",
    "## 3. Target Users",
    `Primary audience: ${decisions.targetUser}.`,
    "Secondary audience: Small product teams that want a faster first discovery pass without a full sprint.",
    "",
    "## 4. Functional Requirements",
    "- Authenticated dashboard for blueprint history",
    "- New blueprint creation with provider and model selection",
    "- Three-panel blueprint workspace with agent statuses, chat, and live document preview",
    "- Structured in-chat inputs using choice, form, confirmation, summary, and status cards",
    "- Persistent messages, agent runs, and generated PRD documents",
    "- Markdown export and print-friendly export surface",
    "",
    "## 5. Non-Functional Requirements",
    "- Favor server-rendered routes and parallel data access to avoid waterfalls",
    "- Persist every conversation step so sessions survive refreshes",
    "- Keep blueprint access private by default with user-level authorization checks",
    `- Respect launch constraints: ${decisions.constraints}`,
    "",
    "## 6. Recommended Tech Stack",
    "- Framework: Next.js 16",
    "- Auth: Better Auth",
    "- Database: PostgreSQL with Drizzle ORM",
    "- Session cache: Valkey / Redis",
    `- Model routing: ${blueprint.modelProvider} using ${blueprint.modelName}`,
    "",
    "## 7. System Architecture",
    "- Landing page funnels signed-in users to dashboard and new blueprint creation",
    "- Workspace persists all messages, specialist runs, and generated documents per blueprint",
    "- Orchestrator loop collects user input, emits structured UI prompts, and unlocks PRD generation after the four specialist passes",
    "- Export surface reads from the saved document record rather than regenerating content",
    "",
    "## 8. Data Model",
    "- blueprints: session container with provider/model and lifecycle state",
    "- messages: conversation log with optional UI specs",
    "- agent_runs: specialist execution history and outputs",
    "- documents: generated PRD content",
    "- user_preferences: default provider and model",
    "",
    "## 9. Risk Register",
    "- Provider usage cost is the main operational risk until billing policy is finalized",
    "- Scope creep is the main product risk if collaboration, uploads, or integrations leak into v1",
    `- Default risk posture: ${decisions.riskPosture}`,
    "",
    "## 10. Execution Roadmap",
    "- Phase 1: schema, auth, dashboard, and preferences",
    "- Phase 2: workspace shell, persistent chat, and structured cards",
    "- Phase 3: agent workflow progression, live document generation, and export",
    "- Phase 4: retry flows, rate limits, polish, and launch readiness",
    "",
    "## 11. MVP Definition",
    "A single-user workflow that captures an idea, runs four guided specialist passes, and produces a saved PRD.md artifact.",
    "",
    "## 12. Launch Checklist",
    "- Decide billing and rate-limit policy",
    "- Validate provider/model defaults",
    "- Confirm document privacy and retention policy",
    "- Test refresh recovery on active sessions",
    "",
    "## 13. Open Questions",
    "- Who absorbs LLM costs in production?",
    "- Should anonymous first-use exist before account creation?",
    "- What rate limit is acceptable for unpaid users?",
    "- Should PDF export be browser-print based or service-generated?",
  ].join("\n");
}

export function serializeFormResponse(values: Record<string, string>) {
  return Object.entries(values)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
}

export function serializeChoiceResponse(value: string) {
  return `selection: ${value}`;
}

export function serializeConfirmResponse(
  value: boolean,
  spec: ConfirmCardSpec,
) {
  return `confirmation: ${value ? spec.props.confirmLabel : spec.props.cancelLabel}`;
}
