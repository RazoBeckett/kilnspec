# KilnSpec
## Product Requirements Document

**Version:** 2.0  
**Status:** Active  
**Last Updated:** March 2026

---

## 1. One Line

KilnSpec turns a raw idea into a production-ready blueprint by running it through a structured AI pipeline that asks the right questions, validates every decision, and delivers a PRD you can actually build from.

---

## 2. The Problem

Developers and founders with an idea have two bad options today:

**Option A:** Dump the idea into ChatGPT. Get a wall of unstructured text that feels comprehensive but has no validation, no follow-up, no structured output. Useless for actually building.

**Option B:** Write a PRD manually. Takes days. Goes in circles. Still misses technical gaps.

There is no tool that has a real conversation with you about your idea, validates it through specialized lenses, fills in the gaps with targeted questions, and produces a structured document a developer can work from immediately.

That is KilnSpec.

---

## 3. How It Works

The user describes their idea in a chat interface. A main orchestrator agent takes that idea and runs it through four specialist agents behind the scenes. Each specialist returns findings to the orchestrator. The orchestrator then asks the user intelligent, targeted follow-up questions based on what the specialists found unclear or incomplete. This loop continues until the idea is fully defined, technically validated, and production-ready. At the end, a PRD.md is generated and saved to the session.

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
| AI Orchestration | OpenAI Agents SDK (TypeScript) | Real agent primitives, handoffs, sessions, tool calling |
| Multi-Provider LLM | Vercel AI SDK | TypeScript native, streaming, supports all major providers |
| Generative UI | json-render (chat mode) | AI-generated UI components inline in chat, validated inputs |
| Database | NeonDB (PostgreSQL) | Serverless Postgres, scales to zero, supports branching |
| ORM | Drizzle ORM | SQL-first, lightweight, fast on serverless |
| Cache + Sessions | Valkey (Redis) | Agent session persistence, already configured |
| Authentication | Better Auth | Already configured |
| UI Components | shadcn/ui | Used as json-render renderer target |
| Deployment | Vercel | Native Next.js, zero config |

---

## 6. Agent Architecture

### 6.1 The Orchestrator (Main Agent)

The orchestrator lives in the chat window. It is the only agent the user interacts with directly. It receives the user's idea, decides which specialist agents to call and when, synthesizes their outputs, and asks the user follow-up questions based on gaps or ambiguities found. It decides when the idea is fully defined and triggers PRD generation.

The orchestrator uses the OpenAI Agents SDK with the four specialists registered as callable tools.

**Orchestrator responsibilities:**
- Receive and parse initial idea input
- Determine which specialist agents to invoke and in what order
- Synthesize specialist outputs into coherent follow-up questions
- Use json-render to generate interactive UI components when collecting structured input
- Loop until all specialist agents have completed at least one full pass with no unresolved gaps
- Confirm with user before generating the final PRD
- Trigger PRD generation and save to session

---

### 6.2 Specialist Agent 1: Feasibility Analyst

**Triggered by:** Orchestrator after initial idea is captured  
**Job:** Determine if the idea is technically buildable. Identify blockers, dependencies, and complexity.

**Evaluates:**
- Technical complexity (Simple / Moderate / Complex)
- Required external APIs or services
- Data availability requirements
- Infrastructure needs
- Hard blockers that would prevent building this

**Returns to orchestrator:**
- Feasibility rating with reasoning
- List of dependencies
- List of unresolved questions that need user clarification
- Estimated complexity tier

---

### 6.3 Specialist Agent 2: Architecture Planner

**Triggered by:** Orchestrator after feasibility is resolved  
**Job:** Design the technical system. Recommend stack, define modules, outline data model.

**Produces:**
- Recommended tech stack per layer with reasoning
- System module breakdown
- Key data entities and relationships
- API structure overview
- Third-party integration requirements
- Deployment recommendation

**Returns to orchestrator:**
- Full architecture proposal
- Stack decisions that require user confirmation (e.g. "SQL or NoSQL?", "monolith or microservices?")
- Any assumptions made that need validation

---

### 6.4 Specialist Agent 3: Risk Analyst

**Triggered by:** Orchestrator after architecture is defined  
**Job:** Identify risks across technical, product, and operational dimensions.

**Evaluates:**
- Technical risks (scalability, third-party dependencies, data integrity)
- Product risks (scope creep, wrong assumptions, market fit gaps)
- Operational risks (cost, compliance, maintenance burden)

**Returns to orchestrator:**
- Risk list with likelihood and impact per item
- Top 3 critical risks called out explicitly
- Mitigation strategy per risk
- Assumptions being made that if wrong would break the plan

---

### 6.5 Specialist Agent 4: Execution Planner

**Triggered by:** Orchestrator after risks are assessed  
**Job:** Break the validated, de-risked plan into actionable development phases.

**Produces:**
- Phase-by-phase breakdown (typically 3-4 phases)
- Goals and deliverables per phase
- Estimated duration per phase
- Testing strategy
- Launch checklist
- Definition of MVP

**Returns to orchestrator:**
- Complete phased roadmap
- Any sequencing questions that need user input

---

## 7. Conversation Flow

```
User opens new blueprint session
          |
          v
Orchestrator: "What do you want to build?"
          |
          v
User describes idea in chat
          |
          v
Orchestrator invokes Feasibility Analyst (background)
          |
          v
Feasibility returns gaps and questions
          |
          v
Orchestrator asks user targeted questions via json-render UI components
(choice cards, input forms, confirmations — not walls of text)
          |
          v
User answers via interactive UI
          |
          v
Orchestrator invokes Architecture Planner (background)
          |
          v
Architecture returns stack proposals and decisions needed
          |
          v
Orchestrator surfaces key decisions to user as choice cards
          |
          v
User selects and confirms
          |
          v
Orchestrator invokes Risk Analyst (background)
          |
          v
Risk Analyst returns risk matrix
          |
          v
Orchestrator highlights critical risks, asks user about mitigations
          |
          v
Orchestrator invokes Execution Planner (background)
          |
          v
Execution Planner returns phased roadmap
          |
          v
Orchestrator presents summary:
"Here's everything we've defined. Ready to generate your blueprint?"
          |
          v
User confirms
          |
          v
PRD.md generated and saved to session file directory
Right panel shows live document being written
```

The orchestrator may re-invoke any specialist agent if the user changes a fundamental decision mid-conversation. For example if the user switches from web to mobile after architecture planning, the orchestrator re-runs the architecture agent with updated context automatically.

---

## 8. Generative UI with json-render

The orchestrator uses json-render in chat mode to generate interactive components inline in the conversation instead of asking questions in plain text.

### 8.1 Why

Users don't read long AI messages. They skim. Structured UI components force attention, ensure valid input, and produce clean data that goes back to the orchestrator rather than free-form text that needs parsing.

### 8.2 Integration

json-render runs in chat mode using `pipeJsonRender` on the API route and `useJsonRenderMessage` on the client. The orchestrator decides when to emit UI components vs plain text based on the nature of the question.

Plain text for: explanations, summaries, context setting.  
UI components for: any decision with discrete options, any data that needs validation, any confirmation before irreversible steps.

### 8.3 KilnSpec Component Catalog

These are the only components the orchestrator is allowed to generate. All styled with shadcn via `@json-render/shadcn`.

**ChoiceCard** - Pick between 2-4 discrete options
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

**FormCard** - Collect structured data with validation
```json
{
  "type": "FormCard",
  "props": {
    "question": "Where is the restaurant located?",
    "fields": [
      { "id": "pincode", "label": "PIN Code", "type": "number", "length": 6, "required": true },
      { "id": "city", "label": "City", "type": "text", "required": true }
    ]
  }
}
```

**ConfirmCard** - Yes/no before orchestrator proceeds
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

**SummaryCard** - Show what's been gathered so far
```json
{
  "type": "SummaryCard",
  "props": {
    "title": "What we know so far",
    "sections": [
      { "label": "Problem", "value": "..." },
      { "label": "Stack", "value": "..." },
      { "label": "MVP Scope", "value": "..." }
    ]
  }
}
```

**AgentStatusCard** - Show which specialist is running
```json
{
  "type": "AgentStatusCard",
  "props": {
    "agentName": "Feasibility Analyst",
    "status": "running",
    "message": "Checking technical feasibility..."
  }
}
```

---

## 9. UI Layout

Three panel layout. Persistent across the entire session.

### Left Panel

**Top section:** Four specialist agents with live status badges.

```
[ Feasibility Analyst    ] [● Running ]
[ Architecture Planner   ] [○ Idle    ]
[ Risk Analyst           ] [○ Idle    ]
[ Execution Planner      ] [○ Idle    ]
```

Status values:
- `Idle` - gray, not yet invoked
- `Running` - pulsing blue indicator
- `Complete` - green checkmark
- `Needs Input` - amber, orchestrator is waiting on user response related to this agent

**Bottom section:** File directory for the session. Empty at the start. PRD.md appears here when generated.

### Center Panel

The chat interface. User types here, orchestrator responds here. json-render components render inline in the message feed. Input field pinned to the bottom.

### Right Panel

Live document preview. Empty until PRD generation begins. Renders markdown with clean formatting as it streams in section by section. Export button appears at the top of this panel once the document is complete.

---

## 10. Database Schema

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
                -- 1-4 if this message is a specialist agent output, null otherwise
created_at      timestamp not null default now()
```

### agent_runs
```sql
id              uuid primary key default gen_random_uuid()
blueprint_id    uuid not null references blueprints(id)
agent_index     integer not null
                -- 1 feasibility 2 architecture 3 risk 4 execution
run_number      integer not null default 1
                -- increments if agent is re-run due to changed context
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
filename        text not null default 'PRD.md'
content         text not null
created_at      timestamp not null default now()
updated_at      timestamp not null default now()
```

### user_preferences
```sql
id                uuid primary key default gen_random_uuid()
user_id           text not null references users(id)
default_provider  text not null default 'openai'
default_model     text not null default 'gpt-4o'
created_at        timestamp not null default now()
updated_at        timestamp not null default now()
```

---

## 11. Application Routes

```
/                           Landing page
/dashboard                  User's blueprint history
/blueprint/new              Model selector + start session
/blueprint/[id]             Active session (3 panel layout)
/blueprint/[id]/export      Export PRD as PDF or Markdown
/settings                   Default model preferences
```

---

## 12. Supported LLM Providers

All via Vercel AI SDK. User selects provider and model before starting a session. Selection saved to user preferences and pre-filled next time.

| Provider | Example Models |
|---|---|
| OpenAI | gpt-4o, gpt-4o-mini |
| Anthropic | claude-sonnet-4-20250514, claude-haiku |
| Groq | llama-3.3-70b-versatile, mixtral-8x7b |
| Google | gemini-2.0-flash, gemini-1.5-pro |
| Mistral | mistral-large, mistral-small |

Model is locked on session start and cannot be changed mid-session.

---

## 13. PRD Generation

When the orchestrator determines all four specialist agents have completed at least one full pass with no unresolved gaps it:

1. Emits a `SummaryCard` with everything gathered across the session
2. Asks user to confirm via `ConfirmCard`: "Ready to generate your blueprint?"
3. On confirmation, streams PRD.md generation live to the right panel
4. Saves completed document to the `documents` table
5. Adds PRD.md entry to the left panel file directory
6. Enables the export button in the right panel

### PRD.md Output Structure

```markdown
# [Project Name] - Product Requirements Document

## 1. Problem Statement
## 2. Proposed Solution
## 3. Target Users
## 4. Functional Requirements
## 5. Non-Functional Requirements
## 6. Recommended Tech Stack
## 7. System Architecture
## 8. Data Model
## 9. Risk Register
## 10. Execution Roadmap
## 11. MVP Definition
## 12. Launch Checklist
## 13. Open Questions
```

---

## 14. Error States

**Agent fails mid-run**  
Orchestrator catches the error, notifies user in chat, offers to retry. Prior conversation context is preserved.

**LLM provider timeout**  
After 30 seconds with no stream response, show timeout message with retry option.

**Session lost or page refresh**  
Full conversation and all agent outputs are persisted to database after every message. User resumes exactly where they left off on refresh.

**PRD generation fails**  
Retry button appears in right panel. Conversation context is preserved so generation can resume without re-running agents.

---

## 15. What Is Not Being Built in V1

- Team collaboration or shared blueprints
- User ability to manually edit agent outputs mid-session
- Custom agent creation or configuration
- Public API access
- Mobile app
- Integrations with Jira, Notion, Linear, GitHub
- Voice input
- Non-English language support
- Uploading reference documents into a session

Every single one of these is a v2 conversation. Do not scope creep v1.

---

## 16. Open Questions (Must Be Answered Before Launch)

**Who pays for LLM calls?**  
User brings their own API key, KilnSpec absorbs cost on a paid plan, or free tier with a usage cap. Running 5 agent calls per session on GPT-4o is not free. This must be decided before any billing or pricing work.

**Rate limiting**  
If KilnSpec absorbs API costs, cap blueprints per user per day. Define the number before building.

**Anonymous usage**  
Can someone run one session without creating an account? Good for conversion funnel, adds complexity to session management.

**PRD ownership and privacy**  
Blueprints are private by default. Is there ever a public gallery of anonymized blueprints? Define data ownership policy before launch.

---

## 17. Build Order

Execute in this sequence. Do not skip ahead.

1. Database schema + Drizzle migrations
2. Auth pages using Better Auth (already configured, wire up login/signup UI)
3. Dashboard page showing empty blueprint history
4. Blueprint new page with model selector
5. Three panel layout shell with empty panels
6. Single orchestrator agent call working end to end with streaming in center panel
7. json-render integrated, ChoiceCard working in chat
8. All four specialist agents implemented as orchestrator tools
9. Full json-render catalog implemented (all 5 component types)
10. Agent status indicators live in left panel
11. PRD generation streaming to right panel in real time
12. Document saved to database, appears in left panel file directory
13. Export to Markdown and PDF
14. Model selector wired to all agent calls
15. Error states, loading states, retry logic
16. Session persistence and resume on refresh
17. Polish, empty states, onboarding flow
18. Deploy

---

> **Before step 6:** Write and manually test all five agent system prompts with at least 20 different idea inputs. Verify they produce consistent, structured, parseable output across wildly different ideas. Do not start building until this is done. The prompts are the product. Everything else is just plumbing.
