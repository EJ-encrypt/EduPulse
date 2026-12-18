import { Prisma, PrismaClient, Role } from '@prisma/client';

/**
 * Student IDs are the school's initials followed by a number, with no
 * hyphen: the first student at "Signovic Science Academy" is SSA001.
 *
 * Each school's prefix is unique, so an ID never hints at another school's
 * students. When two schools share initials, the later school's prefix gets
 * extra letters (SSA, then SSAC, ...). Prefixes are letters only, so a prefix
 * plus digits can never collide with another school's IDs.
 */

type Db = PrismaClient | Prisma.TransactionClient;

const FILLER_WORDS = new Set(['of', 'and', 'the', '&']);

/** "Signovic Science Academy" → "SSA"; "Achimota" → "ACH". */
export function schoolInitials(name: string): string {
  const words = name
    .replace(/['’]/g, '')
    .split(/[^A-Za-z]+/)
    .filter((w) => w && !FILLER_WORDS.has(w.toLowerCase()));
  if (!words.length) return 'SCH';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .map((w) => w[0])
    .join('')
    .slice(0, 5)
    .toUpperCase();
}

/** Prefixes to try in order: SSA, then SSA plus a letter from the name, then SSAA, SSAB, ... */
export function prefixCandidates(name: string): string[] {
  const base = schoolInitials(name);
  const letters = name.replace(/[^A-Za-z]/g, '').toUpperCase();
  const candidates = [base];
  for (const ch of letters.slice(1)) candidates.push(base + ch);
  for (let i = 0; i < 26; i++)
    candidates.push(base + String.fromCharCode(65 + i));
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++)
      candidates.push(base + String.fromCharCode(65 + i, 65 + j));
  }
  return [...new Set(candidates)];
}

/** The school's prefix, choosing and saving one the first time it is needed. */
export async function ensureStudentIdPrefix(
  db: Db,
  schoolId: string,
): Promise<string> {
  const school = await db.school.findUnique({
    where: { id: schoolId },
    select: { name: true, studentIdPrefix: true },
  });
  if (!school) throw new Error('School not found');
  if (school.studentIdPrefix) return school.studentIdPrefix;

  for (const candidate of prefixCandidates(school.name)) {
    const taken = await db.school.findFirst({
      where: { studentIdPrefix: candidate },
      select: { id: true },
    });
    if (!taken) {
      await db.school.update({
        where: { id: schoolId },
        data: { studentIdPrefix: candidate },
      });
      return candidate;
    }
  }
  throw new Error('Could not choose a student ID prefix');
}

/** The number part of an ID with this prefix, or null if it isn't one. */
export function studentNumber(
  studentId: string | null,
  prefix: string,
): number | null {
  if (!studentId || !studentId.startsWith(prefix)) return null;
  const rest = studentId.slice(prefix.length);
  return /^\d+$/.test(rest) ? Number(rest) : null;
}

export function formatStudentId(prefix: string, n: number): string {
  return `${prefix}${String(n).padStart(3, '0')}`;
}

/**
 * The next `count` free IDs for the school, continuing from the highest
 * number used so far (IDs are never reused).
 */
export async function nextStudentIds(
  db: Db,
  schoolId: string,
  count = 1,
): Promise<string[]> {
  const prefix = await ensureStudentIdPrefix(db, schoolId);
  const existing = await db.user.findMany({
    where: { schoolId, role: Role.STUDENT, studentId: { startsWith: prefix } },
    select: { studentId: true },
  });
  let highest = 0;
  for (const { studentId } of existing) {
    const n = studentNumber(studentId, prefix);
    if (n !== null && n > highest) highest = n;
  }
  return Array.from({ length: count }, (_, i) =>
    formatStudentId(prefix, highest + i + 1),
  );
}
