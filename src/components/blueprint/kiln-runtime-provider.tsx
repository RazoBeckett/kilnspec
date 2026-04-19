"use client";

import {
  type AppendMessage,
  AssistantRuntimeProvider,
  type ThreadMessageLike,
  useExternalStoreRuntime,
} from "@assistant-ui/react";
import * as React from "react";
import { submitBlueprintMessageAction } from "@/app/actions/blueprint";
import type {
  ChoiceCardSpec,
  ConfirmCardSpec,
  FormCardSpec,
  UiSpec,
} from "@/lib/blueprint";
import {
  serializeChoiceResponse,
  serializeConfirmResponse,
  serializeFormResponse,
} from "@/lib/blueprint-engine";

export interface KilnWorkspaceMessage {
  id: string;
  role: "user" | "assistant" | "agent_output";
  content: string;
  uiSpec: UiSpec | null;
  agentIndex: number | null;
  createdAt: Date;
}

interface KilnContextValue {
  isPending: boolean;
  isGenerating: boolean;
  sendRawMessage: (content: string, agentIndices?: number[]) => Promise<void>;
  handleChoice: (value: string, spec: ChoiceCardSpec) => void;
  handleForm: (values: Record<string, string>, spec: FormCardSpec) => void;
  handleConfirm: (
    value: boolean,
    spec: ConfirmCardSpec,
    onGenerate?: () => void,
  ) => void;
}

export const KilnContext = React.createContext<KilnContextValue>(null as never);

export function useKilnContext() {
  return React.useContext(KilnContext);
}

function convertMessage(msg: KilnWorkspaceMessage): ThreadMessageLike {
  return {
    role: msg.role === "user" ? "user" : "assistant",
    id: msg.id,
    content: [{ type: "text" as const, text: msg.content }],
    metadata: {
      custom: {
        originalRole: msg.role,
        agentIndex: msg.agentIndex,
        uiSpec: msg.uiSpec,
      },
    },
  };
}

interface KilnRuntimeProviderProps {
  blueprintId: string;
  messages: KilnWorkspaceMessage[];
  isPending: boolean;
  isGenerating: boolean;
  onSendMessage: (content: string, agentIndices?: number[]) => Promise<void>;
  onGenerateDocument: () => Promise<void>;
  children: React.ReactNode;
}

export function KilnRuntimeProvider({
  blueprintId: _blueprintId,
  messages,
  isPending,
  isGenerating,
  onSendMessage,
  onGenerateDocument,
  children,
}: KilnRuntimeProviderProps) {
  const onNew = React.useCallback(
    async (msg: AppendMessage) => {
      const textPart = msg.content.find((p) => p.type === "text");
      if (!textPart || textPart.type !== "text") return;
      await onSendMessage(textPart.text);
    },
    [onSendMessage],
  );

  const runtime = useExternalStoreRuntime({
    isRunning: isPending || isGenerating,
    messages,
    convertMessage,
    onNew,
  });

  const handleChoice = React.useCallback(
    (value: string, spec: ChoiceCardSpec) => {
      void onSendMessage(
        serializeChoiceResponse(value, spec),
        spec.props.affectedAgentIndices ?? [],
      );
    },
    [onSendMessage],
  );

  const handleForm = React.useCallback(
    (values: Record<string, string>, spec: FormCardSpec) => {
      void onSendMessage(
        serializeFormResponse(values, spec),
        spec.props.affectedAgentIndices ?? [],
      );
    },
    [onSendMessage],
  );

  const handleConfirm = React.useCallback(
    (value: boolean, spec: ConfirmCardSpec, onGenerate?: () => void) => {
      const serialized = serializeConfirmResponse(value, spec);
      const shouldGenerate =
        value && spec.props.confirmLabel.toLowerCase().includes("generate prd");

      if (shouldGenerate) {
        void onSendMessage(serialized).then(onGenerate ?? onGenerateDocument);
        return;
      }
      void onSendMessage(serialized);
    },
    [onSendMessage, onGenerateDocument],
  );

  const ctx: KilnContextValue = React.useMemo(
    () => ({
      isPending,
      isGenerating,
      sendRawMessage: onSendMessage,
      handleChoice,
      handleForm,
      handleConfirm,
    }),
    [
      isPending,
      isGenerating,
      onSendMessage,
      handleChoice,
      handleForm,
      handleConfirm,
    ],
  );

  return (
    <KilnContext.Provider value={ctx}>
      <AssistantRuntimeProvider runtime={runtime}>
        {children}
      </AssistantRuntimeProvider>
    </KilnContext.Provider>
  );
}

export { submitBlueprintMessageAction };
