import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { closePool, getPool, withTransaction } from "../lib/db";

/**
 * Loads `.env.local` (preferred) and `.env` for standalone CLI execution so
 * `DATABASE_URL` resolves to the Supabase Session Pooler URI rather than MySQL.
 */
function loadEnvForCli(): void {
  const root = process.cwd();
  for (const fileName of [".env", ".env.local"]) {
    const filePath = path.join(root, fileName);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      // `.env.local` runs second and overrides `.env`, mirroring Next.js precedence.
      if (fileName === ".env.local" || !(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

function generateId(): string {
  return `c${crypto.randomUUID().replace(/-/g, "")}`;
}

async function seed(): Promise<void> {
  loadEnvForCli();
  // Ensure singleton pool initializes after `.env.local` overrides `.env`
  getPool();

  console.log("Seeding Supabase PostgreSQL database...");

  await withTransaction(async (client) => {
    // 1. Seed core roles (PATIENT, DOCTOR, NGO, ADMIN)
    const roleNames = ["PATIENT", "DOCTOR", "NGO", "ADMIN"] as const;
    const roleIds: Record<string, string> = {};

    for (const roleName of roleNames) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO public."roles" ("id", "name")
         VALUES ($1, $2)
         ON CONFLICT ("name") DO UPDATE SET "name" = EXCLUDED."name"
         RETURNING "id";`,
        [generateId(), roleName]
      );
      roleIds[roleName] = res.rows[0].id;
    }
    console.log("Roles seeded.");

    // 2. Seed local clinical context / reference accounts (no login gate introduced;
    // used by on-device actor resolution and FK references).
    const placeholderSecretHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);

    async function upsertUser(name: string, email: string, roleName: (typeof roleNames)[number]) {
      const res = await client.query<{ id: string; email: string }>(
        `INSERT INTO public."users" ("id", "name", "email", "passwordHash", "roleId")
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT ("email") DO UPDATE SET "roleId" = EXCLUDED."roleId"
         RETURNING "id", "email";`,
        [generateId(), name, email, placeholderSecretHash, roleIds[roleName]]
      );
      return res.rows[0];
    }

    const admin = await upsertUser("Admin User", "admin@drishai.dev", "ADMIN");
    const myAdmin = await upsertUser("Logeshwari Admin", "lokeshwariiiiii.1@gmail.com", "ADMIN");
    const doctor = await upsertUser("Dr. Anjali Rao", "doctor@drishai.dev", "DOCTOR");
    const ngo = await upsertUser("Vision NGO Coordinator", "ngo@drishai.dev", "NGO");
    const patientUser = await upsertUser("Ravi Kumar", "patient@drishai.dev", "PATIENT");
    console.log("Reference users seeded.");

    // 3. Seed Admin profile records
    for (const adminUser of [admin, myAdmin]) {
      await client.query(
        `INSERT INTO public."admins" ("id", "userId")
         VALUES ($1, $2)
         ON CONFLICT ("userId") DO NOTHING;`,
        [generateId(), adminUser.id]
      );
    }
    console.log("Admin profiles seeded.");

    // 4. Seed initial reference Patient record
    await client.query(
      `INSERT INTO public."patients" (
         "id", "name", "age", "gender", "diabetesDuration", "contactNumber", "userId", "createdById"
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT ("userId") DO NOTHING;`,
      [
        generateId(),
        "Ravi Kumar",
        54,
        "Male",
        8,
        "+91-90000-00000",
        patientUser.id,
        doctor.id,
      ]
    );
    console.log("Reference patient profile seeded.");

    // 5. Seed baseline analytics rows only when login_histories is empty
    const countRes = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM public."login_histories";`
    );
    if (Number(countRes.rows[0]?.count || "0") === 0) {
      const now = Date.now();
      const historyRows = [
        [admin.id, "SUCCESS", "127.0.0.1", "Mozilla/5.0", new Date(now - 5 * 60_000)],
        [doctor.id, "SUCCESS", "127.0.0.2", "Chrome/114.0", new Date(now - 30 * 60_000)],
        [ngo.id, "SUCCESS", "127.0.0.3", "Safari/16.1", new Date(now - 60 * 60_000)],
        [patientUser.id, "SUCCESS", "127.0.0.4", "Firefox/113.0", new Date(now - 120 * 60_000)],
        [admin.id, "FAILED", "192.168.1.50", "Unknown Scanner", new Date(now - 10 * 60_000)],
      ] as const;

      for (const [userId, status, ipAddress, userAgent, loggedAt] of historyRows) {
        await client.query(
          `INSERT INTO public."login_histories" ("id", "userId", "status", "ipAddress", "userAgent", "loggedAt")
           VALUES ($1, $2, $3, $4, $5, $6);`,
          [generateId(), userId, status, ipAddress, userAgent, loggedAt]
        );
      }

      const activityRows = [
        [admin.id, "USER_MANAGEMENT", "Admin accessed user management panel"],
        [doctor.id, "PATIENT_CREATION", "Created patient profile for Ravi Kumar"],
        [ngo.id, "SCREENING_ROUTE", "Routed screening request to Dr. Anjali Rao"],
        [admin.id, "SYSTEM_SEEDED", "Seeded Supabase PostgreSQL baseline clinical records"],
      ] as const;

      for (const [userId, action, details] of activityRows) {
        await client.query(
          `INSERT INTO public."activity_logs" ("id", "userId", "action", "details")
           VALUES ($1, $2, $3, $4);`,
          [generateId(), userId, action, details]
        );
      }
      console.log("Baseline analytics activity seeded.");
    }
  });

  console.log("PostgreSQL seed preparation script completed successfully.");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
