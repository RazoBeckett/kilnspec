import {
  clearStateNamespace,
  getStateEntries,
  getStateEntry,
  setStateEntry,
} from "@/lib/blueprint-state-store";

export interface TrackedDecision {
  key: string;
  value: string;
  agentIndex: number;
  timestamp: number;
}

const DECISION_NAMESPACE = "decision";

export interface DecisionChange {
  decision: TrackedDecision;
  newValue: string;
  affectedAgents: number[];
}

export class DecisionTracker {
  private readonly blueprintId: string;
  private decisionsCache: Map<string, TrackedDecision> = new Map();

  constructor(blueprintId: string) {
    this.blueprintId = blueprintId;
  }

  async getDecision(key: string): Promise<TrackedDecision | null> {
    if (this.decisionsCache.has(key)) {
      return this.decisionsCache.get(key) ?? null;
    }

    const stored = await getStateEntry(
      this.blueprintId,
      DECISION_NAMESPACE,
      key,
    );
    if (stored) {
      try {
        const decision = JSON.parse(stored) as TrackedDecision;
        this.decisionsCache.set(key, decision);
        return decision;
      } catch {
        return null;
      }
    }

    return null;
  }

  async setDecision(
    key: string,
    value: string,
    agentIndex: number,
  ): Promise<void> {
    const decision: TrackedDecision = {
      key,
      value,
      agentIndex,
      timestamp: Date.now(),
    };

    await setStateEntry(
      this.blueprintId,
      DECISION_NAMESPACE,
      key,
      JSON.stringify(decision),
    );
    this.decisionsCache.set(key, decision);
  }

  async getAllDecisions(): Promise<TrackedDecision[]> {
    const stored = await getStateEntries(this.blueprintId, DECISION_NAMESPACE);
    const decisions: TrackedDecision[] = [];

    for (const value of Object.values(stored)) {
      try {
        const decision = JSON.parse(value) as TrackedDecision;
        decisions.push(decision);
        this.decisionsCache.set(decision.key, decision);
      } catch {}
    }

    return decisions;
  }

  async checkForDecisionChange(
    key: string,
    newValue: string,
  ): Promise<DecisionChange | null> {
    const existing = await this.getDecision(key);

    if (!existing) {
      return null;
    }

    if (existing.value === newValue) {
      return null;
    }

    const affectedAgents = this.getAffectedAgents(existing.agentIndex);
    return {
      decision: existing,
      newValue,
      affectedAgents,
    };
  }

  getAffectedAgents(changedAgentIndex: number): number[] {
    const allAgents = [1, 2, 3, 4];
    return allAgents.filter((index) => index >= changedAgentIndex);
  }

  async clearDecisions(): Promise<void> {
    await clearStateNamespace(this.blueprintId, DECISION_NAMESPACE);
    this.decisionsCache.clear();
  }
}

export function createDecisionTracker(blueprintId: string): DecisionTracker {
  return new DecisionTracker(blueprintId);
}

export const DECISION_KEYS = [
  "target_platform",
  "database_type",
  "auth_method",
  "hosting_platform",
  "api_style",
  "frontend_framework",
  "scoring_method",
  "user_type",
  "product_input_method",
] as const;

export type DecisionKey = (typeof DECISION_KEYS)[number];
