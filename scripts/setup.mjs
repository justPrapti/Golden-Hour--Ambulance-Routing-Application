// Runs before `next dev`: creates the SQLite schema and seeds simulated data if the DB is empty.
import { execSync } from "node:child_process";

const reset = process.argv.includes("--reset");
execSync("npx prisma generate", { stdio: "inherit" });
execSync("npx prisma db push --skip-generate --accept-data-loss", { stdio: "inherit" });

// Import AFTER generate so the client exists.
const { PrismaClient } = await import("@prisma/client");
const { seedDatabase } = await import("../lib/seed.mjs");
const prisma = new PrismaClient();
try {
  const seeded = await seedDatabase(prisma, { reset });
  console.log(seeded ? "Seeded simulated Mumbai data." : "Database already seeded.");
} finally {
  await prisma.$disconnect();
}
