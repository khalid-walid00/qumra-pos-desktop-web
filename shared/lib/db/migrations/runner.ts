import { db } from "../qumra.db";
import type { Migration } from "./types";

const META_PREFIX = "migration_applied:";

async function getAppliedIds(): Promise<Set<string>> {
  const rows = await db.meta.filter((m) => m.key.startsWith(META_PREFIX)).toArray();
  return new Set(rows.map((r) => r.key.slice(META_PREFIX.length)));
}

async function markApplied(id: string): Promise<void> {
  await db.meta.put({
    key: `${META_PREFIX}${id}`,
    value: new Date().toISOString(),
  });
}

export async function runMigrations(migrations: Migration[]): Promise<string[]> {
  const applied = await getAppliedIds();
  const pending = migrations.filter((m) => !applied.has(m.id));

  if (pending.length === 0) return [];

  const ran: string[] = [];
  for (const m of pending) {
    await m.migrate();
    await markApplied(m.id);
    ran.push(m.id);
  }
  return ran;
}
