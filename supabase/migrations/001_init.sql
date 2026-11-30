-- DrishAI 2.0 - Stage 2 PostgreSQL Initial Schema Migration
-- Converted from prisma/schema.prisma (11 models) for Supabase PostgreSQL 17.
-- Note: Exact table names (@@map) and quoted camelCase identifiers are preserved
-- for 1:1 compatibility with existing application types, queries, and payloads.

BEGIN;

-- Helper function to keep "updatedAt" synchronized on UPDATE statements
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$;

-- 1. Role -> roles
CREATE TABLE IF NOT EXISTS public."roles" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "name" TEXT NOT NULL,

  CONSTRAINT "roles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "roles_name_key" UNIQUE ("name")
);

-- 2. User -> users
CREATE TABLE IF NOT EXISTS public."users" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phoneNumber" TEXT,
  "passwordHash" TEXT NOT NULL,
  "isBlocked" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "roleId" TEXT NOT NULL,

  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_email_key" UNIQUE ("email"),
  CONSTRAINT "users_roleId_fkey"
    FOREIGN KEY ("roleId") REFERENCES public."roles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "users_roleId_idx" ON public."users"("roleId");

-- 3. Admin -> admins
CREATE TABLE IF NOT EXISTS public."admins" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "admins_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admins_userId_key" UNIQUE ("userId"),
  CONSTRAINT "admins_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4. PasswordResetToken -> password_reset_tokens
CREATE TABLE IF NOT EXISTS public."password_reset_tokens" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "usedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "userId" TEXT NOT NULL,

  CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "password_reset_tokens_tokenHash_key" UNIQUE ("tokenHash"),
  CONSTRAINT "password_reset_tokens_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "password_reset_tokens_userId_idx" ON public."password_reset_tokens"("userId");

-- 5. Otp -> otps
CREATE TABLE IF NOT EXISTS public."otps" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "code" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "resendAt" TIMESTAMPTZ(3) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "userId" TEXT NOT NULL,

  CONSTRAINT "otps_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "otps_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "otps_userId_idx" ON public."otps"("userId");

-- 6. LoginHistory -> login_histories
CREATE TABLE IF NOT EXISTS public."login_histories" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "userId" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "status" TEXT NOT NULL,
  "loggedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "login_histories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "login_histories_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "login_histories_userId_idx" ON public."login_histories"("userId");
CREATE INDEX IF NOT EXISTS "login_histories_loggedAt_idx" ON public."login_histories"("loggedAt");

-- 7. ActivityLog -> activity_logs
CREATE TABLE IF NOT EXISTS public."activity_logs" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "userId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "details" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "activity_logs_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "activity_logs_userId_idx" ON public."activity_logs"("userId");
CREATE INDEX IF NOT EXISTS "activity_logs_createdAt_idx" ON public."activity_logs"("createdAt");

-- 8. Patient -> patients
CREATE TABLE IF NOT EXISTS public."patients" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "name" TEXT NOT NULL,
  "age" INTEGER NOT NULL,
  "gender" TEXT NOT NULL,
  "diabetesDuration" INTEGER,
  "contactNumber" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "userId" TEXT,
  "createdById" TEXT NOT NULL,

  CONSTRAINT "patients_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "patients_userId_key" UNIQUE ("userId"),
  CONSTRAINT "patients_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "patients_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES public."users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "patients_createdById_idx" ON public."patients"("createdById");
CREATE INDEX IF NOT EXISTS "patients_createdAt_idx" ON public."patients"("createdAt");

-- 9. ScreeningRecord -> screening_records
CREATE TABLE IF NOT EXISTS public."screening_records" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "screeningDate" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "drStage" TEXT,
  "confidenceScore" DOUBLE PRECISION,
  "recommendation" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "patientId" TEXT NOT NULL,
  "sentToDoctorId" TEXT,
  "sentAt" TIMESTAMPTZ(3),

  CONSTRAINT "screening_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "screening_records_patientId_fkey"
    FOREIGN KEY ("patientId") REFERENCES public."patients"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "screening_records_sentToDoctorId_fkey"
    FOREIGN KEY ("sentToDoctorId") REFERENCES public."users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "screening_records_patientId_idx" ON public."screening_records"("patientId");
CREATE INDEX IF NOT EXISTS "screening_records_sentToDoctorId_idx" ON public."screening_records"("sentToDoctorId");
CREATE INDEX IF NOT EXISTS "screening_records_screeningDate_idx" ON public."screening_records"("screeningDate");

-- 10. RetinalImage -> retinal_images
CREATE TABLE IF NOT EXISTS public."retinal_images" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "imagePath" TEXT NOT NULL,
  "eyeSide" TEXT NOT NULL,
  "capturedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "screeningId" TEXT NOT NULL,

  CONSTRAINT "retinal_images_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "retinal_images_screeningId_fkey"
    FOREIGN KEY ("screeningId") REFERENCES public."screening_records"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "retinal_images_screeningId_idx" ON public."retinal_images"("screeningId");

-- 11. AiAnalysis -> ai_analyses
CREATE TABLE IF NOT EXISTS public."ai_analyses" (
  "id" TEXT NOT NULL DEFAULT ('c' || replace(gen_random_uuid()::text, '-', '')),
  "modelVersion" TEXT NOT NULL,
  "heatmapPath" TEXT,
  "analyzedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "screeningId" TEXT NOT NULL,

  CONSTRAINT "ai_analyses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_analyses_screeningId_key" UNIQUE ("screeningId"),
  CONSTRAINT "ai_analyses_screeningId_fkey"
    FOREIGN KEY ("screeningId") REFERENCES public."screening_records"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

-- UpdatedAt triggers (mirrors Prisma @updatedAt behavior)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated_at') THEN
    CREATE TRIGGER trg_users_updated_at
      BEFORE UPDATE ON public."users"
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_admins_updated_at') THEN
    CREATE TRIGGER trg_admins_updated_at
      BEFORE UPDATE ON public."admins"
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_patients_updated_at') THEN
    CREATE TRIGGER trg_patients_updated_at
      BEFORE UPDATE ON public."patients"
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END;
$$;

COMMIT;
