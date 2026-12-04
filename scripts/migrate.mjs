// Runs before every build. Safe to repeat: it only creates what is missing.
import { neon } from "@neondatabase/serverless";

if (process.env.VERCEL && !process.env.APP_PASSPHRASE) {
  throw new Error("APP_PASSPHRASE is missing. Add it in Vercel under Settings > Environment Variables, then redeploy.");
}
if (!process.env.DATABASE_URL) {
  if (process.env.VERCEL) throw new Error("DATABASE_URL is missing. Connect a Neon database to this Vercel project, then redeploy.");
  console.log("No DATABASE_URL, skipping database setup.");
} else {
  const sql = neon(process.env.DATABASE_URL);
  await sql`create table if not exists weigh_in (
    id uuid primary key,
    at timestamptz not null,
    pounds numeric(4,1) not null check (pounds between 50 and 600)
  )`;
  await sql`create table if not exists goal_weight (
    only_row boolean primary key default true check (only_row),
    pounds numeric(4,1) not null check (pounds between 50 and 600)
  )`;
  await sql`create table if not exists failed_sign_in (at timestamptz not null default now())`;
  console.log("Database ready.");
}
