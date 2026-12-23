-- One new table. No existing table, column or row is changed.
CREATE TABLE IF NOT EXISTS "ActivityLog" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "userName" TEXT NOT NULL,
    "userRole" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "detail" TEXT,
    "removed" BOOLEAN NOT NULL DEFAULT false,
    "amount" DOUBLE PRECISION,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ActivityLog_createdAt_idx" ON "ActivityLog"("createdAt");
CREATE INDEX IF NOT EXISTS "ActivityLog_area_createdAt_idx" ON "ActivityLog"("area", "createdAt");

-- Same protection as every other table: the public Supabase API roles get no access.
ALTER TABLE "ActivityLog" ENABLE ROW LEVEL SECURITY;
