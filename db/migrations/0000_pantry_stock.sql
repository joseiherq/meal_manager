CREATE SCHEMA "pantry";
--> statement-breakpoint
CREATE TYPE "pantry"."stock_unit" AS ENUM('g', 'ml', 'each');--> statement-breakpoint
CREATE TABLE "pantry"."households" (
	"id" uuid PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pantry"."ingredients" (
	"id" uuid PRIMARY KEY NOT NULL,
	"unit" "pantry"."stock_unit" NOT NULL,
	CONSTRAINT "ingredients_id_unit_unique" UNIQUE("id","unit")
);
--> statement-breakpoint
CREATE TABLE "pantry"."stock" (
	"household_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"unit" "pantry"."stock_unit" NOT NULL,
	"quantity" numeric NOT NULL,
	CONSTRAINT "stock_household_id_ingredient_id_pk" PRIMARY KEY("household_id","ingredient_id"),
	CONSTRAINT "stock_household_id_ingredient_id_unit_unique" UNIQUE("household_id","ingredient_id","unit"),
	CONSTRAINT "stock_quantity_check" CHECK ("pantry"."stock"."quantity" >= 0 AND "pantry"."stock"."quantity" <= 999999999999.999999
          AND scale("pantry"."stock"."quantity") <= 6
          AND ("pantry"."stock"."unit" <> 'each' OR "pantry"."stock"."quantity" = trunc("pantry"."stock"."quantity")))
);
--> statement-breakpoint
ALTER TABLE "pantry"."stock" ADD CONSTRAINT "stock_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "pantry"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry"."stock" ADD CONSTRAINT "stock_ingredient_unit_fk" FOREIGN KEY ("ingredient_id","unit") REFERENCES "pantry"."ingredients"("id","unit") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "pantry" TO meal_runtime;
--> statement-breakpoint
GRANT SELECT ON "pantry"."ingredients", "pantry"."stock" TO meal_runtime;
--> statement-breakpoint
GRANT INSERT, UPDATE ("quantity") ON "pantry"."stock" TO meal_runtime;
