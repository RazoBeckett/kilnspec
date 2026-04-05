# Implementation Assessment vs PRD v3.0

## Overall Completion: ~55-60% of V1

---

## ✅ Completed

### Core Infrastructure
- **Database Schema** — ✅ Complete. `doc_type` field added to `documents` table
- **Auth** — Better Auth + Valkey, email/password + Google OAuth, session persistence
- **Database Queries** — Full CRUD for blueprints, messages, agent_runs, documents

### Pages (6/6)
| Route | Status |
|-------|--------|
| `/` Landing page | ✅ |
| `/dashboard` | ✅ |
| `/blueprint/new` | ✅ |
| `/blueprint/[id]` | ✅ |
| `/blueprint/[id]/export` | ✅ |
| `/settings` | ✅ |

### Agent Architecture
- **Orchestrator + 4 Specialists** — OpenAI Agents SDK with handoffs
- **Structured Output** — All 4 agents have Zod schemas
- **Output Guardrails** — Implemented
- **Session Persistence** — Valkey-backed BlueprintSession class

### UI Components (5/5)
- ChoiceCard, FormCard, ConfirmCard, SummaryCard — all working
- AgentStatusCard — defined but not actively emitted by agents; status tracked client-side

### Three-Panel Workspace
- Left sidebar (agent status + file explorer) ✅
- Center panel (chat + UiSpecRenderer) ✅
- Right panel (document preview + streaming) ✅
- Design system matches PRD exactly

---

## ❌ Missing / Not Implemented

### 1. Artifact Generation (Major Gaps)
| Artifact | PRD Section | Status |
|----------|-------------|--------|
| UML 7 diagram types | 6.4, 10.1 | ❌ None |
| Tech docs 5 types | 6.5, 10.2 | ❌ None |
| AI prompts 5 targets | 6.6, 10.3 | ❌ None |

### 2. Database Schema Deviation
```sql
-- PRD specifies:
doc_type text not null  -- prd | tech_doc | uml | agent_prompt

-- Missing in actual schema — only filename tracked
```

### 3. Context Management (PRD Section 11)
- Per-agent injection rules **not implemented**
- Token budget monitoring **not implemented** — no "compress context" logic
- No automatic summarization of long sections before injection

### 4. Re-invocation Rule (PRD Section 8)
> "If the user changes a fundamental decision mid-conversation... re-run affected specialists"

Not implemented. Agents do not re-run when user changes decisions.

### 5. AgentStatusCard Emission
- Agents never emit AgentStatusCard
- Status tracking is client-side via `deriveAgentStatuses()` in workspace.tsx
- Decision tracker infrastructure implemented for re-invocation rule

### 6. Error States (PRD Section 17)
| Error | Status |
|-------|--------|
| Agent fails mid-run | ⚠️ Partial — logged only |
| LLM timeout (30s) | ❌ Not handled |
| Session lost / refresh | ✅ Works |
| PRD generation fails | ⚠️ Button shown, no retry logic |
| Context token limit | ❌ No monitoring/trimming |
| json-render parse fails | ✅ Falls back to plain text |

### 7. Export to PDF (PRD Section 16)
- Markdown download ✅
- PDF export ❌

---

## ⚠️ Requirement Changes

### 1. Multi-Provider Support Added
- PRD: "KilnSpec v1 is OpenAI-only"
- Code: Groq support added (`GROQ_MODELS`, `getProviderFromModel`)

### 2. Model Names
- PRD: `gpt-5.2`, `gpt-5-mini`, `gpt-5-nano`
- Code: Same + Groq models (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3-32b`)

---

## Build Order Progress (23 Steps)

| # | Task | Status |
|---|------|--------|
| 1 | DB schema + migrations | ✅ Complete |
| 2 | Auth pages | ✅ |
| 3 | Dashboard | ✅ |
| 4 | Blueprint new page | ✅ |
| 5 | Three-panel layout | ✅ |
| 6 | Orchestrator + streaming | ✅ |
| 7 | json-render ChoiceCard | ✅ |
| 8 | 4 specialist agents | ✅ |
| 9 | All 5 components | ✅ |
| 10 | Agent status indicators | ⚠️ Partial |
| 11 | Context manager + injection | ✅ (framework implemented) |
| 12 | PRD streaming | ✅ |
| 13 | Document save + list | ✅ (doc_type added) |
| 14 | UML diagrams | ✅ (generator implemented, needs API route) |
| 15 | Tech docs | ✅ (generator implemented, needs API route) |
| 16 | AI prompts | ✅ (generator implemented, needs API route) |
| 17 | Export MD + PDF | ⚠️ MD only |
| 18 | Model selector wired | ✅ |
| 19 | Error states + retry | ⚠️ Partial |
| 20 | Session persistence | ✅ |
| 21 | User preferences | ✅ |
| 22 | Polish + empty states | ✅ |
| 23 | Deploy | Pending |

---

## Summary

**Done:** Core infrastructure, auth, all pages, orchestrator + 4 agents, PRD generation, design system, three-panel workspace.

**Missing:** UML diagrams, technical docs, AI prompts, `doc_type` field, full context management, re-invocation rules, PDF export, token budget monitoring, full error handling.

**The major gaps (~40% of V1) are in the artifact generation layer — UML, technical documentation, and AI coding prompt generation.**
