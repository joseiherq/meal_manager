CREATE TABLE "pantry"."movements" (
	"household_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"operation_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"unit" "pantry"."stock_unit" NOT NULL,
	"direction" text NOT NULL,
	"quantity" numeric NOT NULL,
	CONSTRAINT "movements_household_id_actor_id_operation_id_ingredient_id_pk" PRIMARY KEY("household_id","actor_id","operation_id","ingredient_id"),
	CONSTRAINT "movement_direction_check" CHECK ("pantry"."movements"."direction" IN ('add', 'deduct')),
	CONSTRAINT "movement_quantity_check" CHECK ("pantry"."movements"."quantity" > 0 AND "pantry"."movements"."quantity" <= 999999999999.999999
          AND scale("pantry"."movements"."quantity") <= 6
          AND ("pantry"."movements"."unit" <> 'each' OR "pantry"."movements"."quantity" = trunc("pantry"."movements"."quantity")))
);
--> statement-breakpoint
CREATE TABLE "pantry"."operations" (
	"household_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"operation_id" uuid NOT NULL,
	"payload" text NOT NULL,
	"result" jsonb,
	CONSTRAINT "operations_household_id_actor_id_operation_id_pk" PRIMARY KEY("household_id","actor_id","operation_id")
);
--> statement-breakpoint
ALTER TABLE "pantry"."movements" ADD CONSTRAINT "movement_operation_fk" FOREIGN KEY ("household_id","actor_id","operation_id") REFERENCES "pantry"."operations"("household_id","actor_id","operation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry"."movements" ADD CONSTRAINT "movement_stock_fk" FOREIGN KEY ("household_id","ingredient_id","unit") REFERENCES "pantry"."stock"("household_id","ingredient_id","unit") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry"."operations" ADD CONSTRAINT "operations_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "pantry"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movements_household_id_ingredient_id_index" ON "pantry"."movements" USING btree ("household_id","ingredient_id");
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("result") ON "pantry"."operations" TO meal_runtime;
--> statement-breakpoint
GRANT INSERT ON "pantry"."movements" TO meal_runtime;
