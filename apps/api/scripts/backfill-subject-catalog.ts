/**
 * One-time, idempotent backfill: ensures every existing school has all
 * fixed-catalog subjects. Only creates subjects that are missing for a
 * given school; never deletes or duplicates existing rows.
 *
 * Run with: npx ts-node scripts/backfill-subject-catalog.ts
 */

import { PrismaClient } from '@prisma/client';

import { FIXED_SUBJECT_CATALOG } from '../src/subjects/fixed-subject-catalog';

const prisma = new PrismaClient();

async function main() {
  const schools = await prisma.school.findMany({
    select: { id: true, name: true },
  });

  let totalCreated = 0;

  for (const school of schools) {
    const existingSubjects = await prisma.subject.findMany({
      where: { schoolId: school.id },
      select: { name: true },
    });

    const existingNames = new Set(
      existingSubjects.map((subject) => subject.name),
    );

    const missing = FIXED_SUBJECT_CATALOG.filter(
      (name) => !existingNames.has(name),
    );

    if (missing.length === 0) {
      console.log(`${school.name}: already has all fixed subjects, skipped`);
      continue;
    }

    await prisma.subject.createMany({
      data: missing.map((name) => ({ name, schoolId: school.id })),
    });

    totalCreated += missing.length;

    console.log(
      `${school.name}: created ${missing.length} subject(s) — ${missing.join(', ')}`,
    );
  }

  console.log(`Done. Total subjects created: ${totalCreated}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
