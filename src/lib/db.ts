import "server-only";
import { neon } from "@neondatabase/serverless";
import type { TrackerData, WeighIn } from "./weight";

function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return neon(process.env.DATABASE_URL)(strings, ...values);
}

export async function loadTracker(): Promise<TrackerData> {
  const [weighIns, goal] = await Promise.all([
    sql`select id, (extract(epoch from at) * 1000)::float8 as at, pounds::float8 as pounds from weigh_in order by at`,
    sql`select pounds::float8 as pounds from goal_weight`,
  ]);
  return { weighIns: weighIns as WeighIn[], goal: goal[0]?.pounds ?? null };
}

/** Creates or replaces, so retrying a save that half-worked never makes a duplicate. */
export async function saveWeighIn({ id, at, pounds }: WeighIn) {
  await sql`insert into weigh_in (id, at, pounds) values (${id}, ${new Date(at).toISOString()}, ${pounds})
    on conflict (id) do update set at = excluded.at, pounds = excluded.pounds`;
}

export async function deleteWeighIn(id: string) {
  await sql`delete from weigh_in where id = ${id}`;
}

export async function saveGoal(pounds: number | null) {
  if (pounds === null) await sql`delete from goal_weight`;
  else await sql`insert into goal_weight (pounds) values (${pounds}) on conflict (only_row) do update set pounds = excluded.pounds`;
}

export async function tooManyFailedSignIns() {
  const [row] = await sql`select count(*)::int as n from failed_sign_in where at > now() - interval '15 minutes'`;
  return row.n >= 10;
}

export async function recordFailedSignIn() {
  await sql`insert into failed_sign_in default values`;
  await sql`delete from failed_sign_in where at < now() - interval '1 day'`;
}
