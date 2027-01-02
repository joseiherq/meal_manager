ALTER TABLE "pantry"."operations" ADD COLUMN "execution_path" text;
--> statement-breakpoint
ALTER TABLE "pantry"."operations" ADD CONSTRAINT "operation_execution_path_check" CHECK ("pantry"."operations"."execution_path" = 'direct');
