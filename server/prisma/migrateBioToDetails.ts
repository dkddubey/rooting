import { execFileSync } from 'node:child_process';
import path from 'node:path';

const dbPath = path.resolve(__dirname, 'dev.db');

function runSqlJson<T = Record<string, any>>(sql: string): T[] {
  const out = execFileSync('sqlite3', ['-json', dbPath, sql], { encoding: 'utf8' }).trim();
  return out ? (JSON.parse(out) as T[]) : [];
}

function runSqlExec(sql: string): void {
  execFileSync('sqlite3', [dbPath, sql], { encoding: 'utf8' });
}

function escapeSql(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

function main() {
  const cols = runSqlJson<{ name: string }>(`PRAGMA table_info('Member');`);
  const colNames = new Set(cols.map(c => c.name));

  if (!colNames.has('bio')) {
    console.log('Column "bio" already removed; nothing to migrate.');
    return;
  }

  const rows = runSqlJson<{
    id: string;
    firstName: string;
    lastName: string;
    details: string | null;
    bio: string | null;
  }>(`SELECT id, firstName, lastName, details, bio FROM "Member";`);

  let migrated = 0;
  for (const row of rows) {
    const bio = row.bio?.trim();
    if (!bio) continue;

    const existingDetails = row.details?.trim() || '';
    const merged = existingDetails
      ? existingDetails.toLowerCase().includes(bio.toLowerCase())
        ? existingDetails
        : `${existingDetails}\n${bio}`
      : bio;

    runSqlExec(`UPDATE "Member" SET "details" = ${escapeSql(merged)} WHERE "id" = ${escapeSql(row.id)};`);
    migrated += 1;
    console.log(`Merged bio into details for ${row.firstName} ${row.lastName}`);
  }

  console.log(`Bio migration complete. Updated ${migrated} of ${rows.length} member(s).`);
}

main();
