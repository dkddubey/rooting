export interface LegacyMemberDetailFields {
  maidenName?: string | null;
  gender?: string | null;
  birthYear?: number | null;
  birthPlace?: string | null;
  deathYear?: number | null;
  deathPlace?: string | null;
}

/**
 * Intelligently compose a human-readable descriptive `details` string
 * from legacy structured member fields (birth, death, maiden name).
 */
export function buildMemberDetails(fields: LegacyMemberDetailFields): string | null {
  const parts: string[] = [];

  const maiden = fields.maidenName?.trim();
  if (maiden) {
    parts.push(fields.gender === 'male' ? `Birth surname ${maiden}.` : `Née ${maiden}.`);
  }

  const birthYear = fields.birthYear ?? null;
  const birthPlace = fields.birthPlace?.trim() || null;
  if (birthYear && birthPlace) {
    parts.push(`Born in ${birthYear} in ${birthPlace}.`);
  } else if (birthYear) {
    parts.push(`Born in ${birthYear}.`);
  } else if (birthPlace) {
    parts.push(`Born in ${birthPlace}.`);
  }

  const deathYear = fields.deathYear ?? null;
  const deathPlace = fields.deathPlace?.trim() || null;
  if (deathYear && deathPlace) {
    parts.push(`Passed away in ${deathYear} in ${deathPlace}.`);
  } else if (deathYear) {
    parts.push(`Passed away in ${deathYear}.`);
  } else if (deathPlace) {
    parts.push(`Passed away in ${deathPlace}.`);
  }

  return parts.length > 0 ? parts.join(' ') : null;
}

/**
 * Best-effort extraction of birth year and birth place from descriptive `details`
 * for fuzzy ancestor matching and search filtering.
 */
export function extractBirthInfoFromDetails(details?: string | null): {
  birthYear: number | null;
  birthPlace: string | null;
} {
  if (!details) return { birthYear: null, birthPlace: null };

  const bornMatch = details.match(
    /\bborn\b(?:\s+(?:in|on))?(?:\s+(\d{4}))?(?:\s+(?:in|at)\s+([^.;\n]+))?/i
  );

  let birthYear: number | null = null;
  let birthPlace: string | null = null;

  if (bornMatch) {
    if (bornMatch[1]) {
      const y = parseInt(bornMatch[1], 10);
      if (y >= 1000 && y <= 2100) birthYear = y;
    }
    if (bornMatch[2]) {
      birthPlace = bornMatch[2].trim();
    }
  }

  if (birthYear === null) {
    const anyYear = details.match(/\b(1[6-9]\d{2}|20[0-2]\d)\b/);
    if (anyYear) {
      birthYear = parseInt(anyYear[1], 10);
    }
  }

  return { birthYear, birthPlace };
}
