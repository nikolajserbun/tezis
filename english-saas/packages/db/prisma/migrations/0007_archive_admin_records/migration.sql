-- Admin deletes are archives: keep historical rows but hide them from the apps.
ALTER TABLE "Exercise" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Expense" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "Exercise_isActive_idx" ON "Exercise"("isActive");
CREATE INDEX "Expense_isActive_createdAt_idx" ON "Expense"("isActive", "createdAt");
