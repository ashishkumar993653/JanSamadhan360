import { execSync } from "node:child_process";

function run(cmd) {
  console.log(`▶ ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
}

const dbUrl = process.env.DATABASE_URL?.trim() || "";
if (process.env.VERCEL && !dbUrl) {
  console.error(
    "❌ Missing DATABASE_URL environment variable on Vercel.\n" +
      "   Add a PostgreSQL connection string (e.g., from Neon or Supabase) in:\n" +
      "   Vercel Project Settings → Environment Variables → DATABASE_URL"
  );
  process.exit(1);
}

run("npx prisma generate");

if (dbUrl.startsWith("postgres")) {
  run("npx prisma db push");
  run("npx tsx prisma/seed.ts");
}

run("npx next build");
