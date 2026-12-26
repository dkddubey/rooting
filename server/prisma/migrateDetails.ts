import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { buildMemberDetails } from '../src/utils/memberDetails.js';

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

  if (!colNames.has('details')) {
    runSqlExec(`ALTER TABLE "Member" ADD COLUMN "details" TEXT;`);
    console.log('Added "details" column to Member table.');
  }

  const hasLegacyCols = ['maidenName', 'birthYear', 'birthPlace', 'deathYear', 'deathPlace'].some(c =>
    colNames.has(c)
  );

  if (!hasLegacyCols) {
    console.log('Legacy columns already removed; nothing to migrate.');
    return;
  }

  const rows = runSqlJson<{
    id: string;
    firstName: string;
    lastName: string;
    maidenName: string | null;
    gender: string | null;
    birthYear: number | null;
    birthPlace: string | null;
    deathYear: number | null;
    deathPlace: string | null;
    details: string | null;
  }>(
    `SELECT id, firstName, lastName, maidenName, gender, birthYear, birthPlace, deathYear, deathPlace, details FROM "Member";`
  );

  let migratedCount = 0;
  for (const row of rows) {
    const generated = buildMemberDetails({
      maidenName: row.maidenName,
      gender: row.gender,
      birthYear: row.birthYear,
      birthPlace: row.birthPlace,
      deathYear: row.deathYear,
      deathPlace: row.deathPlace
    });

    if (generated && !row.details) {
      runSqlExec(`UPDATE "Member" SET "details" = ${escapeSql(generated)} WHERE "id" = ${escapeSql(row.id)};`);
      migratedCount += 1;
      console.log(`Migrated ${row.firstName} ${row.lastName}: ${generated}`);
    }
  }

  console.log(`Migration complete. Updated ${migratedCount} of ${rows.length} member(s).`);
}

main();
