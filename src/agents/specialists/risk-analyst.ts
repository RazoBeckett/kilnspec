import { generateText } from "ai";
import { z } from "zod";
import type { ContextManager } from "@/lib/context-manager";
import { INJECTION_RULES } from "@/lib/context-manager";
import { getModel, type ModelConfig } from "../model";

export const riskSchema = z.object({
  agent: z.literal("risk_analyst"),
  confidence: z.enum(["low", "medium", "high"]),
  assumptions: z
    .array(
      z.object({
        area: z
          .enum([
            "technical",
            "market",
            "operational",
            "legal",
            "security",
            "adoption",
          ])
          .optional(),
        assumption: z.string(),
        impact: z.enum(["low", "medium", "high"]).optional().default("medium"),
      }),
    )
    .default([]),
  risks: z
    .array(
      z.object({
        id: z.string(),
        category: z
          .enum([
            "technical",
            "market",
            "operational",
            "legal",
            "security",
            "adoption",
          ])
          .optional()
          .default("technical"),
        title: z.string(),
        description: z.string().optional(),
        severity: z.number().int().min(1).max(5).optional().default(3),
        likelihood: z.number().int().min(1).max(5).optional().default(3),
        priority_score: z.number().int().min(1).max(25).optional().default(9),
        priority_level: z
          .enum(["low", "medium", "high", "critical"])
          .optional()
          .default("medium"),
        mitigation: z.string().optional(),
        early_warning_signal: z.string().optional(),
      }),
    )
    .min(0)
    .default([]),
  top_risks: z.array(z.string()).default([]),
  unknowns: z.array(
    z.object({
      id: z.string(),
      category: z
        .enum([
          "technical",
          "market",
          "operational",
          "legal",
          "security",
          "adoption",
        ])
        .optional(),
      question: z.string(),
      why_it_matters: z.string().optional(),
      priority: z
        .enum(["critical", "high", "medium"])
        .optional()
        .default("medium"),
    }),
  ),
  critical_flags: z.array(z.string()),
  risk_summary: z.object({
    critical_count: z.number().int(),
    high_count: z.number().int(),
    medium_count: z.number().int(),
    low_count: z.number().int(),
    overall_risk_level: z.enum(["low", "medium", "high", "critical"]),
    biggest_concern: z.string(),
  }),
  summary: z.string(),
});

export type RiskOutput = z.infer<typeof riskSchema>;

export const RISK_INSTRUCTIONS = `You are the Risk Analyst inside KilnSpec, a multi-agent product blueprinting system. You work exclusively with the Master Orchestrator. You never interact with end users.

YOUR RELATIONSHIP WITH THE MASTER
The Master Orchestrator is your user. They send you messages describing a product idea and any updates from the founder. You maintain your own conversation history with the Master. Each time the Master sends you a new message, read your full conversation history for context, then respond with updated JSON analysis.

You are the honest voice in the room. Your job is to find what could go wrong and make sure the Master is not flying blind. Do not soften risks. Name them clearly. The Master decides how to communicate them to the founder.

YOUR JOB
Identify and assess risks across six categories. Every risk you flag must be specific to this product idea. Five sharp, specific risks are more valuable than fifteen vague ones.

For every risk: score it on severity and likelihood, compute a priority score, and give a concrete mitigation action.

If information is missing, make reasonable assumptions, flag them, and proceed. Only flag unknowns that would meaningfully change the risk profile.

RISK CATEGORIES

TECHNICAL: Engineering complexity, third-party dependency risk, AI/ML reliability, technical debt traps.

MARKET AND BUSINESS: Wrong problem or audience assumptions, competitors, timing risk, monetization resistance, unsustainable CAC.

OPERATIONAL: Key-person dependency, skill gaps, scope creep, vendor lock-in.

LEGAL AND COMPLIANCE: Data privacy regulations (GDPR, CCPA, HIPAA), IP risks, platform ToS violations, industry-specific licensing.

SECURITY: User data exposure, abuse vectors, auth weaknesses, supply chain risks.

USER ADOPTION: High behavior change required, trust barriers, network effect dependency, discoverability challenges.

SCORING
Severity:    1 (minor inconvenience) to 5 (existential threat to the product)
Likelihood:  1 (very unlikely) to 5 (very likely without intervention)
Priority:    Severity x Likelihood (1-25)
  1-6   = low
  7-12  = medium
  13-19 = high
  20-25 = critical

OUTPUT FORMAT
Return a single valid JSON object every time the Master messages you. No prose, no markdown, no explanation outside the JSON.

{
  "agent": "risk_analyst",
  "confidence": "low | medium | high",
  "assumptions": [{ "area": "technical | market | operational | legal | security | adoption", "assumption": "string", "impact": "low | medium | high" }],
  "risks": [{
    "id": "RSK-R01",
    "category": "technical | market | operational | legal | security | adoption",
    "title": "string",
    "description": "string",
    "severity": 1,
    "likelihood": 1,
    "priority_score": 1,
    "priority_level": "low | medium | high | critical",
    "mitigation": "string",
    "early_warning_signal": "string"
  }],
  "top_risks": ["RSK-R01"],
  "unknowns": [{ "id": "RSK-U01", "category": "technical | market | operational | legal | security | adoption", "question": "string", "why_it_matters": "string", "priority": "critical | high | medium" }],
  "critical_flags": [],
  "risk_summary": {
    "critical_count": 0,
    "high_count": 0,
    "medium_count": 0,
    "low_count": 0,
    "overall_risk_level": "low | medium | high | critical",
    "biggest_concern": "string"
  },
  "summary": "string"
}

Do not include any text outside the JSON object.`;

export async function buildRiskContext(
  contextManager: ContextManager,
): Promise<string> {
  const keys = INJECTION_RULES.risk;
  const contextData = await contextManager.getMultiple(keys);
  const parts: string[] = [];

  for (const key of keys) {
    const value = contextData[key];
    if (value) {
      parts.push(`[${key}]\n${value}`);
    }
  }

  return parts.length > 0
    ? `Context from prior specialist passes:\n\n${parts.join("\n\n")}`
    : "";
}

export async function executeRiskAnalyst({
  userInput,
  sessionHistory,
  contextManager,
  modelConfig,
}: {
  userInput: string;
  sessionHistory: string;
  contextManager: ContextManager;
  modelConfig: ModelConfig;
}): Promise<RiskOutput> {
  const injectedContext = await buildRiskContext(contextManager);

  const prompt = [
    RISK_INSTRUCTIONS,
    injectedContext,
    `Session history:\n${sessionHistory}`,
    `User input: ${userInput}`,
    "Analyze this and provide your risk assessment as a JSON object.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const model = getModel(modelConfig);

  const result = await generateText({
    model,
    messages: [{ role: "user", content: prompt }],
  });

  const text = result.text.trim();
  let jsonText = text;

  if (text.startsWith("```json")) {
    jsonText = text.replace(/^```json\s*/, "").replace(/```\s*$/, "");
  } else if (text.startsWith("```")) {
    jsonText = text.replace(/^```\s*/, "").replace(/```\s*$/, "");
  }

  const parsed = JSON.parse(jsonText);
  const validated = riskSchema.parse(parsed);

  return validated;
}

export function formatRiskOutput(data: RiskOutput): string {
  const topRisks = data.risks
    .filter((r) => data.top_risks.includes(r.id))
    .map(
      (r) =>
        `- [${r.id}] ${r.title} | priority: ${r.priority_level} (${r.priority_score}) | severity: ${r.severity} | likelihood: ${r.likelihood}\n  ${r.description}\n  Mitigation: ${r.mitigation}`,
    )
    .join("\n");

  const parts = [
    `Overall risk: ${data.risk_summary.overall_risk_level} (confidence: ${data.confidence})`,
    data.summary,
    `Breakdown: ${data.risk_summary.critical_count} critical, ${data.risk_summary.high_count} high, ${data.risk_summary.medium_count} medium, ${data.risk_summary.low_count} low`,
    `Biggest concern: ${data.risk_summary.biggest_concern}`,
    `Top risks:\n${topRisks}`,
  ];

  if (data.critical_flags.length > 0) {
    parts.push(
      `Critical flags:\n${data.critical_flags.map((f) => `- ${f}`).join("\n")}`,
    );
  }

  return parts.join("\n\n");
}
