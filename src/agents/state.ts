import type { BaseMessage } from "@langchain/core/messages";
import { Annotation } from "@langchain/langgraph";
import type { SpecialistId, SpecialistResult } from "./types";

export const BlueprintState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (left: BaseMessage[], right: BaseMessage | BaseMessage[]) => {
      if (Array.isArray(right)) {
        return left.concat(right);
      }
      return left.concat([right]);
    },
    default: () => [],
  }),

  blueprintId: Annotation<string>,

  completedSpecialists: Annotation<Set<SpecialistId>>({
    reducer: (left: Set<SpecialistId>, right: Set<SpecialistId>) => {
      return new Set([...left, ...right]);
    },
    default: () => new Set(),
  }),

  pendingSpecialists: Annotation<SpecialistId[]>({
    reducer: (_left: SpecialistId[], right: SpecialistId[]) => right,
    default: () => [],
  }),

  currentStep: Annotation<number>({
    reducer: (left: number, right: number) => left + right,
    default: () => 0,
  }),

  specialistResults: Annotation<SpecialistResult[]>({
    reducer: (
      left: SpecialistResult[],
      right: SpecialistResult | SpecialistResult[],
    ) => {
      if (Array.isArray(right)) {
        return left.concat(right);
      }
      return left.concat([right]);
    },
    default: () => [],
  }),

  finalResponse: Annotation<string | undefined>({
    reducer: (_left: string | undefined, right: string | undefined) => right,
    default: () => undefined,
  }),

  error: Annotation<string | undefined>({
    reducer: (_left: string | undefined, right: string | undefined) => right,
    default: () => undefined,
  }),
});

export type BlueprintStateType = typeof BlueprintState.State;
export type BlueprintUpdateType = typeof BlueprintState.Update;
