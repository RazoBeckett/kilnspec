# KilnSpec — Product Requirements Document

**Version:** 3.0 (Consolidated)
**Status:** Active
**Last Updated:** April 2026

---

## Table of Contents

1. [One Line](#1-one-line)
2. [The Problem](#2-the-problem)
3. [How It Works](#3-how-it-works)
4. [Target Users](#4-target-users)
5. [Tech Stack](#5-tech-stack)
6. [Feature Set](#6-feature-set)
7. [Agent Architecture](#7-agent-architecture)
8. [Full Conversation Flow](#8-full-conversation-flow)
9. [Generative UI — json-render](#9-generative-ui--json-render)
10. [Additional AI Output Features](#10-additional-ai-output-features)
11. [Context Management](#11-context-management)
12. [UI Layout & Design Language](#12-ui-layout--design-language)
13. [Database Schema](#13-database-schema)
14. [Application Routes](#14-application-routes)
15. [Supported Models](#15-supported-models)
16. [PRD Generation & Output Structure](#16-prd-generation--output-structure)
17. [Error States](#17-error-states)
18. [Out of Scope for V1](#18-out-of-scope-for-v1)
19. [Open Questions](#19-open-questions)
20. [Build Order](#20-build-order)
21. [Demo Walkthrough — E-Commerce Carbon Tracker](#21-demo-walkthrough--e-commerce-carbon-tracker)

---

## 1. One Line

KilnSpec turns a raw idea into a production-ready blueprint by running it through a structured multi-agent AI pipeline that asks the right questions, validates every decision, and delivers a PRD, architecture diagrams, technical documentation, and agent-optimized prompts — all in one session.

---

## 2. The Problem

Developers and founders with an idea have two bad options today:

**Option A — Dump it into ChatGPT.** Get a wall of unstructured text that feels comprehensive but has no validation, no follow-up, no structured output. Useless for actually building.

**Option B — Write a PRD manually.** Takes days. Goes in circles. Still misses technical gaps.

There is no tool that:
- Has a real, structured conversation with you about your idea
- Validates it through specialized technical lenses (feasibility, architecture, risk, execution)
- Produces a structured PRD a developer can work from immediately
- Also produces UML diagrams, technical documentation, and AI-agent-specific prompts ready to paste into Claude Code or GitHub Copilot

That is KilnSpec.

---

## 3. How It Works

The user describes their idea in a chat interface. A main orchestrator agent takes that idea and runs it through four specialist agents behind the scenes. Each specialist returns findings to the orchestrator. The orchestrator then asks the user intelligent, targeted follow-up questions based on what the specialists found unclear or incomplete — using interactive UI components, not walls of text.

This loop continues until the idea is fully defined and technically validated. At the end, KilnSpec generates:

- A structured `PRD.md`
- UML diagrams (use case, sequence, ER, class, activity, component, deployment)
- Technical documentation
- AI agent-specific optimized prompts (Claude Code, GitHub Copilot, Cursor, etc.)

The user never clicks "run agent 2." The user just answers questions. The orchestrator handles everything else.

---

## 4. Target Users

**Primary:** Indie developers and technical founders who have an idea and want to pressure-test it before writing a single line of code.

**Secondary:** Small product teams that need a structured first-pass on a feature idea without running a full discovery sprint.

**Not targeting in v1:** Non-technical users, enterprise teams, hardware or physical product ideas.

---

## 5. Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| Full Stack Framework | Next.js 16 | One language, one deployment, API routes + frontend |
| AI Orchestration + LLM | OpenAI Agents SDK (TypeScript) | Single SDK for agent primitives, tool calling, structured outputs, and model execution |
| Generative UI | json-render (chat mode) | AI-generated UI components inline in chat, validated inputs |
| Database | NeonDB (PostgreSQL) | Serverless Postgres, scales to zero, supports branching |
| ORM | Drizzle ORM | SQL-first, lightweight, fast on serverless |
| Cache + Session Persistence | Valkey (Redis via ioredis) | Agent session persistence, context store |
| Authentication | Better Auth + @better-auth/redis-storage | Already configured |
| UI Components | shadcn/ui, @base-ui/react | Used as json-render renderer target and base components |
| State Management | Jotai + Zustand | Atom-based local state and global app state |
| Data Fetching | @tanstack/react-query | Server state sync, caching |
| Styling | Tailwind CSS v4 | Utility-first, custom design tokens |
| Validation | Zod v4 | Schema validation end-to-end |
| Result Handling | better-result | Typed result/error handling |
| Animations | lucide-animated, tw-animate-css | Status indicators, streaming feedback |
| Panel Layout | react-resizable-panels | Resizable three-panel workspace |
| Notifications | sonner | Toast notifications |
| Deployment | Vercel | Native Next.js, zero config |

---

## 6. Feature Set

KilnSpec has six primary features, all converging in a single session:

### 6.1 Full Project Planning (Multi-Agent Orchestration)

The core pipeline. A conversational orchestrator coordinates four specialist agents to gather, validate, and structure all information about an idea. The user interacts only with the orchestrator via chat. Agents run in the background and surface results as targeted questions and choices. The orchestrator re-runs any agent if a fundamental decision changes mid-session.

### 6.2 PRD Generation (Multi-Agent Orchestration)

Once all agents have completed at least one full pass with no unresolved gaps, the orchestrator compiles all session context and generates a fully structured `PRD.md` — streamed live to the right panel. The document is saved to the database and appears in the session file directory.

### 6.3 Compact Context Holding

The context manager maintains a structured session store that grows with each agent pass. Before every agent call, only relevant prior outputs are injected into the prompt. Redundant text is summarized. Token usage is monitored and the context is trimmed if a threshold is approached. This prevents context overflow, repetition, and irrelevant reasoning across the multi-agent chain.

### 6.4 UML Diagram Generation

After architecture and execution planning are complete, KilnSpec generates a full suite of UML diagrams based on session context:

- **Use Case Diagram** — Actors and system interactions
- **Sequence Diagram** — End-to-end request flows
- **ER Diagram** — Data entities and relationships
- **Class Diagram** — Domain model and relationships
- **Activity Diagram** — Business process flows
- **Component Diagram** — System module boundaries
- **Deployment Diagram** — Infrastructure and deployment topology

Diagrams are rendered inline and saved to the session file directory as separate exportable files.

### 6.5 Technical Documentation Generation

After PRD generation, KilnSpec produces a structured technical documentation package:

- API reference (endpoints, request/response schemas)
- Data model documentation
- Environment setup guide
- Developer onboarding guide
- Deployment runbook

All documents are added to the session file directory and exportable.

### 6.6 AI Agent-Specific Prompt Generation

KilnSpec generates optimized, context-rich prompts tailored for each major AI coding tool. Each prompt encodes the full project context so the developer can paste it directly into their tool of choice and begin building without re-explaining anything.

**Supported targets:**

| Prompt Target | Optimization Focus |
|---|---|
| Claude Code | Agentic coding, file structure, long context, tool use |
| GitHub Copilot | Inline completion context, workspace instructions |
| Cursor | `.cursorrules` format, codebase context |
| Windsurf | Project rules and multi-file reasoning |
| v0 (Vercel) | UI component generation prompts |

Each generated prompt is available in the session file directory as a separate named file (e.g., `claude-code-prompt.md`, `copilot-instructions.md`, `.cursorrules`).

---

## 7. Agent Architecture

### 7.1 The Orchestrator

The orchestrator lives in the center chat panel. It is the only agent the user interacts with directly.

**Responsibilities:**
- Receive and parse initial idea input
- Decide which specialist agents to invoke and in what order
- Synthesize specialist outputs into coherent follow-up questions
- Use json-render to generate interactive UI components when collecting structured input (not free-text questions)
- Loop until all four specialists have completed at least one full pass with no unresolved gaps
- Confirm with user before generating each output artifact
- Trigger PRD generation, UML generation, technical docs generation, and prompt generation
- Re-invoke any specialist if the user changes a fundamental decision mid-session

The orchestrator uses the OpenAI Agents SDK (TypeScript) with the four specialists registered as callable tools via tool calling.

---

### 7.2 Specialist Agent 1: Feasibility Analyst

**Triggered by:** Orchestrator after initial idea is captured.

**Job:** Determine if the idea is technically buildable. Identify blockers, dependencies, and complexity.

**Evaluates:**
- Technical complexity tier (Simple / Moderate / Complex)
- Required external APIs or services
- Data availability requirements
- Infrastructure needs
- Hard blockers that would prevent building this

**Returns to orchestrator:**
- Feasibility rating with reasoning
- List of technical dependencies
- List of unresolved questions requiring user clarification
- Estimated complexity tier

---

### 7.3 Specialist Agent 2: Architecture Planner

**Triggered by:** Orchestrator after feasibility is resolved.

**Job:** Design the technical system. Recommend stack, define modules, outline data model and API structure.

**Produces:**
- Recommended tech stack per layer with reasoning
- System module breakdown
- Key data entities and relationships
- API structure overview
- Third-party integration requirements
- Deployment recommendation

**Returns to orchestrator:**
- Full architecture proposal
- Stack decisions that require user confirmation (e.g., "SQL or NoSQL?", "monolith or microservices?")
- Assumptions made that need user validation

---

### 7.4 Specialist Agent 3: Risk Analyst

**Triggered by:** Orchestrator after architecture is defined.

**Job:** Identify risks across technical, product, and operational dimensions.

**Evaluates:**
- Technical risks: scalability, third-party dependencies, data integrity
- Product risks: scope creep, wrong assumptions, market fit gaps
- Operational risks: cost, compliance, maintenance burden

**Returns to orchestrator:**
- Risk list with likelihood and impact per item
- Top 3 critical risks called out explicitly
- Mitigation strategy per risk
- Assumptions that, if wrong, would break the plan

---

### 7.5 Specialist Agent 4: Execution Planner

**Triggered by:** Orchestrator after risks are assessed.

**Job:** Break the validated, de-risked plan into actionable development phases.

**Produces:**
- Phase-by-phase breakdown (typically 3–4 phases)
- Goals and deliverables per phase
- Estimated duration per phase
- Testing strategy
- Launch checklist
- MVP definition

**Returns to orchestrator:**
- Complete phased roadmap
- Any sequencing questions requiring user input

---

## 8. Full Conversation Flow

```
User opens new blueprint session
        |
        v
Orchestrator: "What do you want to build?"
        |
        v
User describes idea in chat (free text)
        |
        v
Orchestrator stores idea in session context
AgentStatusCard emitted: "Running Feasibility Analyst..."
Feasibility Analyst invoked in background
        |
        v
Feasibility Analyst returns:
  - Complexity tier
  - Dependencies
  - Unresolved gaps
        |
        v
Orchestrator surfaces gaps as targeted questions
  (ChoiceCard / FormCard — not plain text)
        |
        v
User answers via interactive UI components
        |
        v
Orchestrator updates context
AgentStatusCard: "Running Architecture Planner..."
Architecture Planner invoked
        |
        v
Architecture Planner returns:
  - Stack recommendation
  - Module breakdown
  - Decisions needed
        |
        v
Orchestrator surfaces key decisions as ChoiceCards
User selects and confirms
        |
        v
AgentStatusCard: "Running Risk Analyst..."
Risk Analyst invoked
        |
        v
Risk Analyst returns risk matrix
Orchestrator highlights critical risks in chat
User acknowledges / adjusts
        |
        v
AgentStatusCard: "Running Execution Planner..."
Execution Planner invoked
        |
        v
Execution Planner returns phased roadmap
        |
        v
Orchestrator emits SummaryCard:
  "Here's everything we've defined. Ready to generate your blueprint?"
        |
        v
ConfirmCard: User confirms PRD generation
        |
        v
PRD.md streamed live to right panel
Saved to database + file directory
Export button enabled
        |
        v
Orchestrator: "PRD complete. Generate UML diagrams?"
ConfirmCard
        |
        v
UML diagrams generated (all types)
Saved to file directory
        |
        v
Orchestrator: "Generate technical documentation?"
ConfirmCard
        |
        v
Technical documentation generated
Saved to file directory
        |
        v
Orchestrator: "Generate AI coding prompts?"
ChoiceCard: Which tools? (Claude Code / Copilot / Cursor / Windsurf / v0)
        |
        v
Selected prompts generated
Saved to file directory as individual files
        |
        v
Session complete. All artifacts in left panel file directory.
```

**Re-invocation rule:** If the user changes a fundamental decision mid-conversation (e.g., switches from web to mobile after architecture planning), the orchestrator automatically re-runs the affected specialist agents with updated context. A `ConfirmCard` is shown before re-running:

> "You changed the target platform to mobile. This will update the architecture and execution plan. Proceed?"

---

## 9. Generative UI — json-render

The orchestrator uses json-render in chat mode to generate interactive components inline in the conversation instead of asking questions in plain text.

### Why

Users don't read long AI messages. They skim. Structured UI components force attention, ensure valid input, and return clean structured data to the orchestrator rather than free-form text that requires parsing.

### Integration

json-render runs in chat mode using `pipeJsonRender` on the API route and `useJsonRenderMessage` on the client. The orchestrator decides when to emit a UI component vs. plain text based on the nature of the question:

- **Plain text:** Explanations, summaries, context setting, agent output summaries
- **UI components:** Any decision with discrete options, any data requiring validation, any confirmation before irreversible steps

### Component Catalog

These are the only five components the orchestrator is permitted to generate. All styled with shadcn via `@json-render/shadcn`.

---

#### ChoiceCard — Pick between 2–4 discrete options

```json
{
  "type": "ChoiceCard",
  "props": {
    "question": "Which ORM should we use?",
    "options": [
      { "label": "Drizzle", "value": "drizzle", "description": "SQL-first, lightweight" },
      { "label": "Prisma", "value": "prisma", "description": "Schema-first, heavy abstraction" }
    ]
  }
}
```

---

#### FormCard — Collect structured data with validation

```json
{
  "type": "FormCard",
  "props": {
    "question": "Where is the service available?",
    "fields": [
      { "id": "pincode", "label": "PIN Code", "type": "number", "length": 6, "required": true },
      { "id": "city", "label": "City", "type": "text", "required": true }
    ]
  }
}
```

---

#### ConfirmCard — Yes/no before orchestrator proceeds

```json
{
  "type": "ConfirmCard",
  "props": {
    "message": "I'm going to re-run architecture planning with mobile-first requirements. This will update the tech stack. Proceed?",
    "confirmLabel": "Yes, update it",
    "cancelLabel": "No, keep current"
  }
}
```

---

#### SummaryCard — Show what has been gathered across the session

```json
{
  "type": "SummaryCard",
  "props": {
    "title": "What we know so far",
    "sections": [
      { "label": "Problem", "value": "Online shoppers have no visibility into carbon footprint." },
      { "label": "Stack", "value": "Next.js, PostgreSQL, Redis, REST API" },
      { "label": "MVP Scope", "value": "Product input, carbon scoring, basic alternatives" }
    ]
  }
}
```

---

#### AgentStatusCard — Show which specialist is currently running

```json
{
  "type": "AgentStatusCard",
  "props": {
    "agentName": "Feasibility Analyst",
    "status": "running",
    "message": "Checking technical feasibility and dependencies..."
  }
}
```

`AgentStatusCard` is ephemeral — it appears when an agent starts and is replaced or removed when the agent completes. It is not persisted in conversation history.

---

## 10. Additional AI Output Features

### 10.1 UML Diagram Generation

After execution planning is complete, a separate generation step produces all seven diagram types based on accumulated session context. Each diagram is:

- Generated as structured Mermaid or PlantUML syntax
- Rendered visually inline in the right panel
- Saved as an individual file in the session file directory

**Diagram types and their source context:**

| Diagram | Source Context |
|---|---|
| Use Case | Actors from feasibility + functional requirements |
| Sequence | API structure from architecture + execution phases |
| ER Diagram | Data entities from architecture planner |
| Class Diagram | Domain model from architecture planner |
| Activity Diagram | Business process from execution planner |
| Component Diagram | Module breakdown from architecture planner |
| Deployment Diagram | Infrastructure recommendation from architecture planner |

---

### 10.2 Technical Documentation Generation

A dedicated generation pass after PRD creation produces a structured documentation package. Documents are added to the session file directory:

| Document | Contents |
|---|---|
| `api-reference.md` | Endpoints, HTTP methods, request/response schemas, auth requirements |
| `data-model.md` | All entities, fields, types, relationships, indexes |
| `setup-guide.md` | Prerequisites, environment variables, local dev setup steps |
| `developer-guide.md` | Code structure, conventions, contribution guide |
| `deployment-runbook.md` | Build steps, environment configuration, deployment checklist |

---

### 10.3 AI Agent-Specific Prompt Generation

After all other artifacts are generated, the orchestrator asks the user which AI coding tools they use. Based on selection, it generates one or more optimized prompts.

Each prompt is constructed from the full session context: problem statement, tech stack, architecture, data model, execution phases, and MVP definition. The prompt is formatted specifically for the target tool's consumption pattern.

**Claude Code (`claude-code-prompt.md`)**
- Structured as a detailed agentic task description
- Includes file structure expectations, tech stack specifics, and coding constraints
- Optimized for long-context reasoning and multi-step tool use
- Includes explicit instructions for project initialization, scaffold, and first feature

**GitHub Copilot (`copilot-instructions.md`)**
- Formatted as a `.github/copilot-instructions.md` workspace instruction file
- Covers project context, coding conventions, architecture patterns, and do-nots
- Designed for inline completion context injection

**Cursor (`.cursorrules`)**
- Formatted as a `.cursorrules` file
- Includes codebase overview, tech stack, naming conventions, preferred patterns, anti-patterns

**Windsurf (`windsurf-rules.md`)**
- Project rules and multi-file reasoning context
- Formatted per Windsurf's rules specification

**v0 by Vercel (Component prompt)**
- Focused entirely on UI component generation
- Includes design system tokens, component requirements, and layout constraints from the session

---

## 11. Context Management

Session context is the single most important data structure in KilnSpec. Every agent decision depends on what came before it.

### Session Store Keys

```
original_idea              Raw text of the user's initial input
clarified_requirements     Structured output from Feasibility Analyst pass 1+
feasibility_analysis       Full feasibility report with complexity tier
architecture_plan          Stack, modules, data model, API structure
risk_assessment            Risk matrix with mitigations
execution_roadmap          Phase breakdown, MVP definition, launch checklist
prd_content                Final generated PRD.md content
uml_specs                  Mermaid/PlantUML source for each diagram type
tech_docs                  Generated documentation file contents
agent_prompts              Generated AI tool prompts keyed by tool name
```

### Context Injection Rules (Per Agent Call)

Before every agent invocation, the context manager:

1. Selects only the keys relevant to that agent (see table below)
2. Summarizes any key whose value exceeds a token threshold
3. Structures the injected context as a typed JSON object, not concatenated prose
4. Monitors total token count and trims oldest/least-relevant detail first

| Agent | Injected Context Keys |
|---|---|
| Feasibility Analyst | `original_idea` |
| Architecture Planner | `original_idea`, `clarified_requirements`, `feasibility_analysis` |
| Risk Analyst | `original_idea`, `feasibility_analysis`, `architecture_plan` |
| Execution Planner | `original_idea`, `feasibility_analysis`, `architecture_plan`, `risk_assessment` |
| PRD Generator | All keys except `agent_prompts` |
| UML Generator | `architecture_plan`, `execution_roadmap`, `clarified_requirements` |
| Docs Generator | `prd_content`, `architecture_plan`, `execution_roadmap` |
| Prompt Generator | All keys |

### Token Budget

A token budget is maintained per agent call. If injecting all relevant context would exceed 80% of the model's context window, the context manager summarizes the longest sections using a lightweight summarization call before injecting. The original full content remains in session storage — only the injected version is trimmed.

---

## 12. UI Layout & Design Language

### 12.1 Three-Panel Layout

The main application workspace is a fixed three-panel layout using `react-resizable-panels`. Panels are persistent across the entire session — they do not animate open or closed.

**Left Panel — 240px fixed (collapsible)**

Top section: four specialist agents with live status indicators.

```
[ ■ ] FEASIBILITY ANALYST          IDLE
[ ■ ] ARCHITECTURE PLANNER         IDLE
[ ■ ] RISK ANALYST                 IDLE
[ ■ ] EXECUTION PLANNER            IDLE
```

Status indicator states (8×8px squares, not circles):

| State | Color | Behavior |
|---|---|---|
| Idle | `#ccc9be` (gray) | Static |
| Running | `#c4390a` (orange-red) | Pulsing animation |
| Complete | `#111111` (black) | Solid, static |
| Needs Input | `#e8824a` (warm orange) | Static |
| Failed | `#c4390a` (orange-red) | No pulse |

Bottom section: session file directory. Empty at session start. Files appear here as artifacts are generated:

```
📄 PRD.md
📄 api-reference.md
📄 data-model.md
📄 setup-guide.md
📄 developer-guide.md
📄 deployment-runbook.md
📊 use-case-diagram
📊 sequence-diagram
📊 er-diagram
📊 class-diagram
📊 activity-diagram
📊 component-diagram
📊 deployment-diagram
📝 claude-code-prompt.md
📝 copilot-instructions.md
📝 .cursorrules
```

**Center Panel — flex (remaining width)**

The chat interface. User types here. Orchestrator responds here. json-render components render inline in the message feed. Input field is pinned to the bottom. Message types:

- **User messages:** `#111111` background, `#f5f1e8` text. Right-aligned with "YOU" label.
- **Orchestrator messages:** Transparent background, `3px solid #111111` left border, left-aligned with "KILNSPEC" label.
- **Agent output messages:** `#f0ede3` background, `2px solid #111111` border with `4px solid #c4390a` left accent. Agent name label in Barlow Condensed above.

**Right Panel — 360px fixed**

Live document preview. Empty until PRD generation begins. Renders markdown as it streams in section by section. Export button is pinned at the top and switches from secondary to primary (accent) style once the document is complete.

Document styling:
- Background: `#ffffff` (pure white, distinct from page cream)
- `Border-left: 2px solid #111111`
- Body: IBM Plex Mono 14px, line-height 1.7
- Headers: Barlow Condensed 700 uppercase

---

### 12.2 KilnSpec Design Language (KilnSpec Design System)

**Philosophy:** Brutalist, typographic, technical. The UI should feel like a specification document that gained consciousness. Not a dashboard, not a SaaS product. A professional instrument. Raw input goes in, hardened output comes out.

#### Colors

```
--bg-primary:     #f5f1e8    Warm raw paper. Default background everywhere.
--bg-inverted:    #111111    Near-pure black. Navbar, hero, inverted sections.
--bg-code:        #1a1a1a    Code/terminal areas.

--text-primary:   #111111    Near-pure black. Maximum contrast.
--text-inverted:  #f5f1e8    Warm cream on dark backgrounds.
--text-muted:     #777777    Timestamps, labels, secondary info.
--text-code:      #e8e4db    Inside dark code areas.

--accent:         #c4390a    Kiln fire. Active agents, primary CTA only.
--accent-hover:   #a32e08    Darker on hover.
--accent-warm:    #e8824a    Warning states, "Needs Input" indicators.

--border-strong:  #111111    2px. Cards, sections, primary dividers.
--border-subtle:  #ccc9be    1px. Inputs at rest, internal dividers.
--border-focus:   #c4390a    Focused inputs.
```

Color rules:
- Cream background is the default. Always.
- Orange-red (`--accent`) is reserved for exactly two things: running/active agent state and primary CTA buttons.
- Green does not exist in this palette.
- No gradients. No blurred box shadows.

#### Typography

```
Display:    Barlow Condensed 900, all caps
            Hero headlines, section titles, agent names.

Body/UI:    IBM Plex Mono 400 and 500
            ALL body text, labels, UI copy, descriptions.
            Everything in KilnSpec is technical. Mono everywhere.

Numbers:    IBM Plex Mono 700
            Stats, counters, timestamps, token counts.
```

Typography scale:
```
--text-display:   clamp(4rem, 8vw, 7rem)    Hero
--text-headline:  2.25rem / 36px            Section titles
--text-title:     1.25rem / 20px            Card titles, agent names
--text-body:      0.875rem / 14px           Standard body, labels
--text-small:     0.75rem / 12px            Timestamps, meta
--text-micro:     0.625rem / 10px           Status badges, version tags
```

#### Borders & Shape

- Primary card border: `2px solid #111111`
- Inputs at rest: `2px solid #ccc9be`
- Inputs focused: `2px solid #c4390a`
- `border-radius: 0` everywhere — no exceptions on primary UI
- Status indicators: 8×8px squares, not circles

#### Buttons

**Primary (CTA):** `background: #c4390a`, `color: #f5f1e8`, `border: 2px solid #c4390a`, uppercase, IBM Plex Mono 500.

**Secondary:** `background: transparent`, `color: #111111`, `border: 2px solid #111111`. On hover: inverts to `background: #111111`, `color: #f5f1e8`.

**Ghost/Destructive:** `background: transparent`, `color: #777777`, `border: 2px solid #ccc9be`. On hover: `border-color: #c4390a`, `color: #c4390a`.

#### Motion

- Agent status square pulse (running): `opacity 0.4s ease-in-out` alternating. Not a spinner.
- Chat message entry: `translateY(8px) opacity 0` → `translateY(0) opacity 1` over `200ms ease-out`.
- PRD section reveal: each section fades in as it streams, `150ms ease-out`.
- Panel transitions: none. Panels do not animate open/closed.
- No shimmer loading skeletons. Simple `opacity: 0.5` on loading content.

---

## 13. Database Schema

### blueprints
```sql
id              uuid primary key default gen_random_uuid()
user_id         text not null references users(id)
title           text
status          text not null default 'active'
                -- active | completed | abandoned
model_provider  text not null
model_name      text not null
created_at      timestamp not null default now()
updated_at      timestamp not null default now()
```

### messages
```sql
id              uuid primary key default gen_random_uuid()
blueprint_id    uuid not null references blueprints(id)
role            text not null
                -- user | assistant | agent_output
content         text not null
ui_spec         jsonb
                -- json-render spec if message contains a UI component
agent_index     integer
                -- 1-4 if specialist agent output, null otherwise
created_at      timestamp not null default now()
```

### agent_runs
```sql
id              uuid primary key default gen_random_uuid()
blueprint_id    uuid not null references blueprints(id)
agent_index     integer not null
                -- 1 feasibility | 2 architecture | 3 risk | 4 execution
run_number      integer not null default 1
                -- increments on re-run due to changed context
input_context   jsonb
output          text
status          text not null
                -- running | complete | failed
created_at      timestamp not null default now()
```

### documents
```sql
id              uuid primary key default gen_random_uuid()
blueprint_id    uuid not null references blueprints(id)
filename        text not null
                -- 'PRD.md' | 'api-reference.md' | '.cursorrules' | etc.
doc_type        text not null
                -- prd | tech_doc | uml | agent_prompt
content         text not null
created_at      timestamp not null default now()
updated_at      timestamp not null default now()
```

### user_preferences
```sql
id                uuid primary key default gen_random_uuid()
user_id           text not null references users(id)
default_provider  text not null default 'openai'
default_model     text not null default 'gpt-5-mini'
preferred_tools   text[]
                  -- AI coding tools user has selected (claude-code, copilot, cursor, etc.)
created_at        timestamp not null default now()
updated_at        timestamp not null default now()
```

---

## 14. Application Routes

```
/                               Landing page
/dashboard                      User's blueprint history
/blueprint/new                  Model selector + start session
/blueprint/[id]                 Active session — 3-panel workspace
/blueprint/[id]/export          Export any artifact as PDF or Markdown
/settings                       Default model and tool preferences
```

---

## 15. Supported Models

KilnSpec v1 is OpenAI-only. The user selects the model before starting a session. Selection is saved to user preferences and pre-filled on the next session.

| Model | Use Case |
|---|---|
| gpt-5.2 | Highest quality for complex, deep blueprinting sessions |
| gpt-5-mini | Fast default — covers most sessions |
| gpt-5-nano | Lowest-cost option for lightweight iteration |

Model is locked on session start. Cannot be changed mid-session.

---

## 16. PRD Generation & Output Structure

### Trigger Condition

The orchestrator triggers PRD generation when:
- All four specialist agents have completed at least one full pass
- No unresolved gaps remain in any specialist's last output
- User has confirmed via `ConfirmCard`

### Generation Process

1. Orchestrator emits a `SummaryCard` with all session context synthesized
2. Orchestrator emits a `ConfirmCard`: "Ready to generate your blueprint?"
3. On user confirmation, PRD generation begins streaming live to the right panel
4. Completed document saved to `documents` table with `doc_type = 'prd'`
5. `PRD.md` entry appears in left panel file directory
6. Export button switches to primary (accent) style

### PRD.md Output Structure

```markdown
# [Project Name] — Product Requirements Document

## 1. Problem Statement
## 2. Proposed Solution
## 3. Target Users
## 4. Functional Requirements
## 5. Non-Functional Requirements
## 6. Recommended Tech Stack
## 7. System Architecture
## 8. Data Model
## 9. API Overview
## 10. Risk Register
## 11. Execution Roadmap
## 12. MVP Definition
## 13. Launch Checklist
## 14. Open Questions
```

### Export Options

From the right panel export button or from `/blueprint/[id]/export`:
- Download as `PRD.md` (raw Markdown)
- Download as `PRD.pdf` (formatted PDF)
- Any other artifact in the file directory can also be exported in either format

---

## 17. Error States

**Agent fails mid-run**
Orchestrator catches the error, notifies user in chat, offers to retry. All prior conversation context is preserved in database. Session can be resumed without restarting.

**LLM provider timeout**
After 30 seconds with no stream response, a timeout message appears with a retry button. No context is lost.

**Session lost or page refresh**
Full conversation and all agent outputs are persisted to database after every message. User resumes exactly where they left off on refresh. No data is held only in memory.

**PRD generation fails**
Retry button appears in the right panel. Conversation context is fully preserved, so generation can resume without re-running any agent.

**Context token limit approached**
Context manager automatically summarizes and trims injected context. User is not interrupted. A small status indicator may show "Compressing context..." during this process.

**json-render component fails to parse**
Orchestrator falls back to plain text question. An error is logged silently. User experience degrades gracefully to plain chat — no crash.

---

## 18. Out of Scope for V1

Every item below is a v2 conversation. Do not scope creep v1.

- Team collaboration or shared blueprints
- User ability to manually edit agent outputs mid-session
- Custom agent creation or configuration
- Public API access
- Mobile app
- Integrations with Jira, Notion, Linear, GitHub Issues
- Voice input
- Non-English language support
- Uploading reference documents or codebases into a session
- Multi-provider support (Anthropic, Gemini, etc.)
- Real-time collaborative editing on the PRD

---

## 19. Open Questions

**Who pays for LLM calls?**
User brings their own API key, KilnSpec absorbs cost on a paid plan, or free tier with a usage cap. A single session (5 agents + PRD + UML + docs + prompts) can be 10–15 API calls. This must be resolved before any billing or pricing work.

**Rate limiting**
If KilnSpec absorbs API costs, define the daily cap per user before building the session management layer.

**Anonymous usage**
Can someone run one session without creating an account? Good for conversion funnel, adds complexity to session management and billing.

**PRD and artifact ownership and privacy**
Blueprints are private by default. Is there ever a public gallery of anonymized blueprints? Define data ownership policy before launch.

**Context summarization model**
Does context trimming use the same model as the session, or a cheaper model? This affects cost significantly for complex sessions.

---

## 20. Build Order

Execute in this sequence. Do not skip ahead.

1. Database schema + Drizzle migrations (include `doc_type` field from the start)
2. Auth pages using Better Auth (already configured — wire up login/signup UI)
3. Dashboard page with empty blueprint history
4. Blueprint new page with model selector
5. Three-panel layout shell with empty panels (`react-resizable-panels`)
6. Single orchestrator agent call working end-to-end with streaming to center panel
7. json-render integrated — `ChoiceCard` working in chat
8. All four specialist agents implemented as orchestrator tools
9. Full json-render catalog implemented (all five component types)
10. Agent status indicators live in left panel with correct state transitions
11. Context manager implemented with injection rules and token monitoring
12. PRD generation streaming to right panel in real time
13. Document saved to database, appears in left panel file directory
14. UML diagram generation — all seven diagram types
15. Technical documentation generation — all five document types
16. AI coding prompt generation — all five tool targets
17. Export to Markdown and PDF (per artifact)
18. Model selector wired to all agent and generation calls
19. Error states, loading states, retry logic for all generation paths
20. Session persistence and resume on refresh
21. User preferences (default model, preferred AI tools)
22. Polish, empty states, onboarding flow
23. Deploy

> **Before step 6:** Write and manually test all agent system prompts (orchestrator + four specialists + PRD generator + UML generator + docs generator + prompt generator) with at least 20 different idea inputs across wildly different domains. Verify consistent, structured, parseable output. Do not start building until this is done. The prompts are the product. Everything else is plumbing.

---

## 21. Demo Walkthrough — E-Commerce Carbon Tracker

This section traces a complete session from idea input to all artifacts generated, to concretely illustrate the full system in action.

**User's idea:**

> "I want to build a web app that calculates carbon footprint of products in a shopping cart and suggests eco-friendly alternatives."

---

### Step 1 — Idea Input

User types the idea into the chat. The orchestrator stores it as `original_idea` in the session context and updates the status bar.

Orchestrator response (plain text):
> "Got it. Let me start by checking the technical feasibility of this."

`AgentStatusCard` emitted: `"Running Feasibility Analyst — Checking technical feasibility and dependencies..."`

---

### Step 2 — Feasibility Analyst Runs

Feasibility Analyst evaluates:
- External data sources for carbon metrics (e.g., EXIOBASE, EPA datasets, commercial APIs like Climatiq)
- Need for a product-to-carbon mapping service or ML model
- Infrastructure complexity: data pipeline, scoring service, recommendation engine
- Complexity tier: **Moderate**

Unresolved gaps returned to orchestrator:
- Will users be able to search products by name, or is this integrated with an existing cart system?
- Should carbon scoring be rule-based (category lookup) or ML-based (trained model)?
- Is this B2C (individual shoppers) or B2B (e-commerce platforms via API)?

Orchestrator emits:

**ChoiceCard:**
```
How will users interact with the product list?
○ Search and add products manually
○ Import from an existing cart URL or API
○ Browser extension that reads the active cart
```

**ChoiceCard:**
```
How should carbon scoring work?
○ Rule-based: category lookup tables (faster to build, less accurate)
○ ML-based: trained emission model (slower to build, more accurate)
○ Hybrid: rules for MVP, ML in v2
```

**ChoiceCard:**
```
Who is the primary user?
○ Individual consumers (B2C web app)
○ E-commerce platforms via API (B2B)
○ Both
```

User selects: Manual product search / Rule-based for MVP / Individual consumers (B2C).

---

### Step 3 — Architecture Planner Runs

`AgentStatusCard` emitted: `"Running Architecture Planner..."`

Architecture Planner produces:

- **Frontend:** Next.js, Tailwind CSS, React Query
- **Backend:** Next.js API routes
- **Database:** PostgreSQL (products, carbon scores, user history)
- **Cache:** Redis (carbon score results, heavy product queries)
- **Carbon Scoring Service:** Standalone service layer consuming category lookup tables seeded from EPA/Climatiq
- **Recommendation Engine:** Simple category-based filter ranked by carbon delta
- **Auth:** NextAuth or Better Auth
- **Deployment:** Vercel (frontend + API) + managed Postgres

Decisions returned for user input:

**ChoiceCard:**
```
Database for carbon scores and product data?
○ PostgreSQL (relational, structured queries)
○ MongoDB (flexible schema for unstructured product data)
```

**ChoiceCard:**
```
Authentication approach?
○ Email/password only
○ Google OAuth + email
○ No auth — anonymous sessions only
```

User selects: PostgreSQL / Google OAuth + email.

Orchestrator confirms architecture with `SummaryCard`, then moves to risk analysis.

---

### Step 4 — Risk Analyst Runs

`AgentStatusCard` emitted: `"Running Risk Analyst..."`

Risk matrix returned:

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Inaccurate carbon data (lookup tables) | High | High | Display confidence score per product; caveat data sources |
| Scalability under heavy product search traffic | Medium | Medium | Redis cache for popular product scores; rate limit per user |
| Data staleness (carbon tables not updated) | Medium | Medium | Version carbon datasets; scheduled update jobs |
| API cost escalation if using commercial carbon APIs | Medium | High | Build own lookup tables; Climatiq as fallback only |
| Scope creep into full e-commerce integration | High | High | Hard boundary: v1 is manual input only, no cart integrations |

Top 3 critical risks highlighted in chat. Orchestrator asks:

**ChoiceCard:**
```
How should the app communicate data accuracy uncertainty to users?
○ Show a confidence percentage next to each score
○ Show a data source label (e.g., "Based on EPA 2023 data")
○ Show a disclaimer banner on the results page
○ All of the above
```

User selects: All of the above.

---

### Step 5 — Execution Planner Runs

`AgentStatusCard` emitted: `"Running Execution Planner..."`

Phased roadmap returned:

**Phase 1 — Foundation (2–3 weeks)**
- User authentication (Google OAuth + email)
- Basic product input form (name, category, quantity)
- Static carbon lookup table (seeded from EPA data, 50 categories)
- Carbon score display per product + total cart score
- Basic UI

**Phase 2 — Recommendations (2 weeks)**
- Alternative product suggestions (same category, lower carbon score)
- User sustainability score (lifetime total across sessions)
- Product search autocomplete

**Phase 3 — Data Quality + Transparency (1–2 weeks)**
- Confidence score display
- Data source labels
- Carbon score methodology explainer page
- Disclaimer UI

**Phase 4 — Optimization + Deployment (1 week)**
- Redis caching layer
- Performance optimization
- Production deployment
- Monitoring setup

**MVP Definition:** Phase 1 complete. A user can input products manually, see their carbon footprint per item and total, and receive category-based eco-friendly alternatives.

---

### Step 6 — PRD Generation

Orchestrator emits `SummaryCard`:

```
PROBLEM           Online shoppers have no visibility into product carbon footprint
SOLUTION          Manual product input → carbon scoring → eco-friendly alternatives
USERS             Individual consumers, B2C web app
STACK             Next.js, PostgreSQL, Redis, Google OAuth, Vercel
SCORING           Rule-based lookup tables (EPA 2023 data), 50 categories
MVP               Product input + carbon score + basic alternatives (Phase 1)
TIMELINE          ~8 weeks to production
TOP RISKS         Data accuracy, scope creep, API costs
```

`ConfirmCard`: "Ready to generate your blueprint?"

User confirms. PRD streams live to right panel. `PRD.md` appears in file directory.

---

### Step 7 — UML Diagrams Generated

Orchestrator: "Your PRD is ready. Want me to generate the architecture diagrams?"

User confirms. Seven diagrams generated and added to file directory:

- **Use Case:** Actors (User, Admin) and their interactions (search product, view score, view alternatives, manage carbon data)
- **Sequence:** User → frontend → API route → Carbon Scoring Service → DB → Response
- **ER Diagram:** `users`, `products`, `carbon_scores`, `user_sessions`, `alternatives`
- **Class Diagram:** `CarbonScoringService`, `ProductRepository`, `AlternativeEngine`, `UserSession`
- **Activity:** User inputs product → system checks cache → scoring service → render results
- **Component:** Frontend, API Layer, Carbon Scoring Service, Recommendation Engine, DB, Cache
- **Deployment:** Vercel Edge (frontend), Vercel Serverless (API), NeonDB, Upstash Redis

---

### Step 8 — Technical Documentation Generated

Orchestrator: "Want me to generate the technical documentation?"

User confirms. Five documents generated and added to file directory:

- `api-reference.md` — `POST /api/score`, `GET /api/alternatives`, `GET /api/history`
- `data-model.md` — All tables, columns, types, relationships, indexes
- `setup-guide.md` — Prerequisites, `.env` variables, `pnpm install`, `db:push`, `pnpm dev`
- `developer-guide.md` — File structure, conventions, adding new carbon categories
- `deployment-runbook.md` — Vercel project setup, NeonDB connection, Redis config, production checklist

---

### Step 9 — AI Coding Prompts Generated

Orchestrator: "Which AI coding tools do you use?"

**ChoiceCard (multi-select):**
```
☑ Claude Code
☑ GitHub Copilot
☑ Cursor
☐ Windsurf
☐ v0 by Vercel
```

User selects Claude Code + GitHub Copilot + Cursor. Three prompt files generated:

**`claude-code-prompt.md`** — Full agentic task description including project scaffold instructions, tech stack constraints, phase 1 scope, file structure expectations, and first three tasks to implement (auth setup, DB schema, product input form with carbon scoring).

**`copilot-instructions.md`** — Workspace instruction file covering project overview, stack, database naming conventions, API route patterns, component structure, and what not to generate (no class components, no raw SQL outside Drizzle, no inline styles).

**`.cursorrules`** — Codebase context, Next.js App Router conventions, Drizzle ORM usage patterns, carbon scoring service boundaries, and anti-patterns to avoid.

All three files added to the session file directory.

---

### Final State — Session File Directory

```
📄 PRD.md
📄 api-reference.md
📄 data-model.md
📄 setup-guide.md
📄 developer-guide.md
📄 deployment-runbook.md
📊 use-case-diagram.md
📊 sequence-diagram.md
📊 er-diagram.md
📊 class-diagram.md
📊 activity-diagram.md
📊 component-diagram.md
📊 deployment-diagram.md
📝 claude-code-prompt.md
📝 copilot-instructions.md
📝 .cursorrules
```

All 16 artifacts exportable as Markdown or PDF. Session fully persisted — user can close the browser, return tomorrow, and every artifact is exactly where they left it.

---

*End of KilnSpec PRD v3.0*
