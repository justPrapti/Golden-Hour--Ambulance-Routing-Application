// Vercel build: same Prisma schema, but PostgreSQL instead of SQLite (Vercel has no persistent disk).
// Local dev is untouched: `npm run dev` still uses SQLite via prisma/schema.prisma.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const url = process.env.DATABASE_URL || "";
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error("DATABASE_URL must be a postgres:// connection string for Vercel builds (add Neon/Postgres from the Vercel Marketplace).");
  process.exit(1);
}

const src = readFileSync("prisma/schema.prisma", "utf8");
writeFileSync("prisma/schema.postgres.prisma", src.replace('provider = "sqlite"', 'provider = "postgresql"'));

const run = (cmd, env = {}) => execSync(cmd, { stdio: "inherit", env: { ...process.env, ...env } });
run("npx prisma generate --schema prisma/schema.postgres.prisma");
// Schema changes should use the direct (unpooled) connection when the integration provides one.
const direct = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || url;
run("npx prisma db push --skip-generate --accept-data-loss --schema prisma/schema.postgres.prisma", { DATABASE_URL: direct });

// Seed hospitals/ambulances/hazards once (no-op if already seeded). Demo cases load lazily on first dashboard view.
const { PrismaClient } = await import("@prisma/client");
const { seedDatabase } = await import("../lib/seed.mjs");
const prisma = new PrismaClient({ datasources: { db: { url: direct } } });
try {
  console.log((await seedDatabase(prisma)) ? "Seeded simulated Mumbai data." : "Database already seeded.");
} finally {
  await prisma.$disconnect();
}

run("npx next build");
