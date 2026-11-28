/**
 * Adds the feedback tables (migration 005_feedback) to a database, without booting the app.
 *
 *   Dry run (default, touches nothing):
 *     TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npx tsx scripts/migrate-feedback.ts
 *   Apply:
 *     TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npx tsx scripts/migrate-feedback.ts --apply
 *
 * Idempotent: every statement is CREATE ... IF NOT EXISTS and the migration is recorded with
 * ON CONFLICT DO NOTHING, so running it twice, or letting the app apply the same migration on
 * its next boot, is safe. It never alters or drops an existing table and writes no rows other
 * than the schema_migrations marker.
 */
import { getClient, databaseUrl } from "../src/lib/db";
import { FEEDBACK_MIGRATION_STATEMENTS } from "../src/lib/schema";

const MIGRATION_ID = "005_feedback";

async function main() {
  const apply = process.argv.includes("--apply");
  const url = databaseUrl();
  const host = url.startsWith("file:") ? url : url.replace(/^libsql:\/\//, "").replace(/^https:\/\//, "");
  const db = getClient();
  console.log(`Database: ${host}`);

  const existing = await db.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('feedback', 'feedback_replies')");
  const present = existing.rows.map((row) => String(row.name));
  let recorded = false;
  try {
    const marker = await db.execute({ sql: "SELECT 1 AS n FROM schema_migrations WHERE id = ?", args: [MIGRATION_ID] });
    recorded = marker.rows.length > 0;
  } catch {
    recorded = false;
  }
  console.log(`Feedback tables present: ${present.length ? present.join(", ") : "none"}. Migration recorded: ${recorded ? "yes" : "no"}.`);

  if (!apply) {
    console.log(`\nDry run. ${FEEDBACK_MIGRATION_STATEMENTS.length} statements would run (re-run with --apply):\n`);
    for (const statement of FEEDBACK_MIGRATION_STATEMENTS) console.log(`${statement.replace(/\s+/g, " ").trim()};\n`);
    return;
  }

  for (const statement of FEEDBACK_MIGRATION_STATEMENTS) await db.execute(statement);
  await db.execute({
    sql: "INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?) ON CONFLICT(id) DO NOTHING",
    args: [MIGRATION_ID, new Date().toISOString()],
  });
  const after = await db.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('feedback', 'feedback_replies') ORDER BY name");
  console.log(`Applied ${MIGRATION_ID}. Feedback tables now: ${after.rows.map((row) => String(row.name)).join(", ")}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
