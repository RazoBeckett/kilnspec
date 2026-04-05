import { valkey } from "@/lib/valkey";

export interface TrackedDecision {
  key: string;
  value: string;
  agentIndex: number;
  timestamp: number;
}

const DECISION_KEY_PREFIX = "kilnspec:blueprint:decisions";

function getDecisionKey(blueprintId: string) {
  return `${DECISION_KEY_PREFIX}:${blueprintId}`;
}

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

    const stored = await valkey.hget(getDecisionKey(this.blueprintId), key);
    if (stored) {
      const decision = JSON.parse(stored) as TrackedDecision;
      this.decisionsCache.set(key, decision);
      return decision;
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

    await valkey.hset(
      getDecisionKey(this.blueprintId),
      key,
      JSON.stringify(decision),
    );
    this.decisionsCache.set(key, decision);
  }

  async getAllDecisions(): Promise<TrackedDecision[]> {
    const stored = await valkey.hgetall(getDecisionKey(this.blueprintId));
    const decisions: TrackedDecision[] = [];

    for (const [, value] of Object.entries(stored)) {
      const decision = JSON.parse(value) as TrackedDecision;
      decisions.push(decision);
      this.decisionsCache.set(decision.key, decision);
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
    await valkey.del(getDecisionKey(this.blueprintId));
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
