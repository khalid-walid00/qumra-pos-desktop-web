import type { Migration } from "./types";
import { runMigrations } from "./runner";

const migrations: Migration[] = [
  /* Add migrations here in chronological order.
   *
   * Each migration:
   *  - Has a unique `id` (use date + short description)
   *  - Has a `description` explaining what it does
   *  - Has a `migrate` function that runs the transformation
   *
   * Migrations run once, in order. Applied IDs are stored in db.meta
   * with key "migration_applied:<id>" so they survive cache clears.
   */
];

export async function run(): Promise<string[]> {
  return runMigrations(migrations);
}
