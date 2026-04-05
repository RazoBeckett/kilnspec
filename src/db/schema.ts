import { relations } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { UiSpec } from "@/lib/blueprint";
import { user } from "./auth-schema";

export const blueprints = pgTable(
  "blueprints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title"),
    status: text("status").notNull().default("active"),
    modelProvider: text("model_provider").notNull(),
    modelName: text("model_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("blueprints_user_id_idx").on(table.userId),
    index("blueprints_status_idx").on(table.status),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    blueprintId: uuid("blueprint_id")
      .notNull()
      .references(() => blueprints.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    uiSpec: jsonb("ui_spec").$type<UiSpec | null>(),
    agentIndex: integer("agent_index"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("messages_blueprint_id_idx").on(table.blueprintId),
    index("messages_agent_index_idx").on(table.agentIndex),
  ],
);

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    blueprintId: uuid("blueprint_id")
      .notNull()
      .references(() => blueprints.id, { onDelete: "cascade" }),
    agentIndex: integer("agent_index").notNull(),
    runNumber: integer("run_number").notNull().default(1),
    inputContext: jsonb("input_context"),
    output: text("output"),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("agent_runs_blueprint_id_idx").on(table.blueprintId),
    index("agent_runs_agent_index_idx").on(table.agentIndex),
  ],
);

export const documentTypes = [
  "prd",
  "tech_doc",
  "uml",
  "agent_prompt",
] as const;

export type DocumentType = (typeof documentTypes)[number];

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    blueprintId: uuid("blueprint_id")
      .notNull()
      .references(() => blueprints.id, { onDelete: "cascade" }),
    filename: text("filename").notNull().default("PRD.md"),
    docType: text("doc_type").$type<DocumentType>().notNull().default("prd"),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("documents_blueprint_id_idx").on(table.blueprintId)],
);

export const userPreferences = pgTable(
  "user_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" })
      .unique(),
    defaultProvider: text("default_provider").notNull().default("openai"),
    defaultModel: text("default_model").notNull().default("gpt-5-mini"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("user_preferences_user_id_idx").on(table.userId)],
);

export const blueprintRelations = relations(blueprints, ({ many, one }) => ({
  owner: one(user, {
    fields: [blueprints.userId],
    references: [user.id],
  }),
  messages: many(messages),
  agentRuns: many(agentRuns),
  documents: many(documents),
}));

export const messageRelations = relations(messages, ({ one }) => ({
  blueprint: one(blueprints, {
    fields: [messages.blueprintId],
    references: [blueprints.id],
  }),
}));

export const agentRunRelations = relations(agentRuns, ({ one }) => ({
  blueprint: one(blueprints, {
    fields: [agentRuns.blueprintId],
    references: [blueprints.id],
  }),
}));

export const documentRelations = relations(documents, ({ one }) => ({
  blueprint: one(blueprints, {
    fields: [documents.blueprintId],
    references: [blueprints.id],
  }),
}));

export const userPreferenceRelations = relations(
  userPreferences,
  ({ one }) => ({
    owner: one(user, {
      fields: [userPreferences.userId],
      references: [user.id],
    }),
  }),
);

export type Blueprint = typeof blueprints.$inferSelect;
export type NewBlueprint = typeof blueprints.$inferInsert;
export type BlueprintMessage = typeof messages.$inferSelect;
export type NewBlueprintMessage = typeof messages.$inferInsert;
export type AgentRun = typeof agentRuns.$inferSelect;
export type NewAgentRun = typeof agentRuns.$inferInsert;
export type BlueprintDocument = typeof documents.$inferSelect;
export type NewBlueprintDocument = typeof documents.$inferInsert;
export type UserPreference = typeof userPreferences.$inferSelect;
