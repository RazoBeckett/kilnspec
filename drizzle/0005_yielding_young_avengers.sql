CREATE TABLE "blueprint_state_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"blueprint_id" uuid NOT NULL,
	"namespace" text NOT NULL,
	"key" text NOT NULL,
	"value" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "blueprint_state_entries" ADD CONSTRAINT "blueprint_state_entries_blueprint_id_blueprints_id_fk" FOREIGN KEY ("blueprint_id") REFERENCES "public"."blueprints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "blueprint_state_entries_blueprint_id_idx" ON "blueprint_state_entries" USING btree ("blueprint_id");--> statement-breakpoint
CREATE INDEX "blueprint_state_entries_lookup_idx" ON "blueprint_state_entries" USING btree ("blueprint_id","namespace");--> statement-breakpoint
CREATE UNIQUE INDEX "blueprint_state_entries_unique_entry_idx" ON "blueprint_state_entries" USING btree ("blueprint_id","namespace","key");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "documents_blueprint_filename_idx" ON "documents" USING btree ("blueprint_id","filename");--> statement-breakpoint
CREATE INDEX "documents_blueprint_doc_type_idx" ON "documents" USING btree ("blueprint_id","doc_type");