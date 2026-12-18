/**
 * Brings an existing demo school up to date:
 *
 *  - Renames it from "EduPulse Showcase JHS" to "Signovic Science Academy"
 *    and gives the admin and teachers their new names and emails.
 *
 *  - Mock 1 gets its elective subjects and results. An aggregate needs
 *    4 core subjects plus the best 2 electives, and the first version of
 *    the demo seed only entered the core subjects, so no aggregate (and no
 *    class ranking or projection) could be calculated.
 *  - Mock 2 ("Second Term Mock") is added for JHS 3 with slightly better
 *    results, so rankings show movement and projections have a trend.
 *
 * Safe to run repeatedly; it only changes what is out of date.
 *
 *   npm run seed:demo-mocks -w api
 */
import { BeceSubjectCategory, PrismaClient } from '@prisma/client';

import { rawScoreToGrade } from '../src/bece-pulse/grading/mock-grading.util';

export const SCHOOL_NAME = 'Signovic Science Academy';
export const DOMAIN = 'signovic.edupulse.app';
const OLD_SCHOOL_NAME = 'EduPulse Showcase JHS';
const OLD_DOMAIN = 'showcase.edupulse.app';

/** Renames the demo school and its staff from the first version of the demo. */
export async function ensureDemoIdentity(prisma: PrismaClient) {
  const school = await prisma.school.findFirst({
    where: { name: { in: [SCHOOL_NAME, OLD_SCHOOL_NAME] } },
  });
  if (!school) return;
  if (school.name !== SCHOOL_NAME) {
    await prisma.school.update({
      where: { id: school.id },
      data: { name: SCHOOL_NAME, email: `office@${DOMAIN}` },
    });
    console.log(`Renamed "${OLD_SCHOOL_NAME}" to "${SCHOOL_NAME}".`);
  }
  const staff: [
    string,
    { email: string; firstName?: string; lastName?: string },
  ][] = [
    [`admin@${OLD_DOMAIN}`, { email: `admin@${DOMAIN}` }],
    [
      `kwame.mensah@${OLD_DOMAIN}`,
      {
        email: `bismark.mensah@${DOMAIN}`,
        firstName: 'Sir Bismark',
        lastName: 'Mensah',
      },
    ],
    [
      `abena.owusu@${OLD_DOMAIN}`,
      { email: `divine@${DOMAIN}`, firstName: 'Madam', lastName: 'Divine' },
    ],
  ];
  for (const [oldEmail, data] of staff) {
    const { count } = await prisma.user.updateMany({
      where: { email: oldEmail, schoolId: school.id },
      data,
    });
    if (count) console.log(`Updated ${oldEmail} -> ${data.email}`);
  }
}

// Same abilities as seed-demo.ts, keyed by student name.
const ABILITY: Record<string, number> = {
  'Ama Asante': 0.92,
  'Kofi Boateng': 0.81,
  'Esi Mensah': 0.74,
  'Yaw Darko': 0.66,
  'Akosua Appiah': 0.58,
  'Kwesi Ofori': 0.49,
  'Adjoa Amoah': 0.41,
  'Kojo Agyeman': 0.33,
};

// Improvement from Mock 1 to Mock 2, per student (some improve more, one slips).
const MOCK2_CHANGE: Record<string, number> = {
  'Ama Asante': 0.02,
  'Kofi Boateng': 0.06,
  'Esi Mensah': 0.1,
  'Yaw Darko': 0.03,
  'Akosua Appiah': 0.09,
  'Kwesi Ofori': -0.04,
  'Adjoa Amoah': 0.12,
  'Kojo Agyeman': 0.07,
};

let seed = 20261217;
function rand(): number {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

function score(ability: number) {
  return Math.max(
    12,
    Math.min(100, Math.round(ability * 100 + (rand() - 0.5) * 20)),
  );
}

export async function ensureDemoMocks(prisma: PrismaClient) {
  const school = await prisma.school.findFirst({
    where: { name: SCHOOL_NAME },
  });
  if (!school) {
    console.log(`"${SCHOOL_NAME}" not found; run seed:demo first.`);
    return;
  }
  const jhs3 = await prisma.class.findFirst({
    where: { schoolId: school.id, level: 'JHS 3' },
  });
  if (!jhs3) return;

  const config = await prisma.beceSubjectConfig.findMany({
    where: { classId: jhs3.id },
    include: { subject: true },
  });
  const students = await prisma.user.findMany({
    where: { classId: jhs3.id, role: 'STUDENT' },
    select: { id: true, firstName: true, lastName: true },
  });
  const assignments = await prisma.teachingAssignment.findMany({
    where: { classId: jhs3.id },
  });
  const fallbackTeacher = assignments[0]?.teacherId;
  if (!fallbackTeacher || !config.length) return;
  const teacherFor = (subjectId: string) =>
    assignments.find((a) => a.subjectId === subjectId)?.teacherId ??
    fallbackTeacher;

  const fill = async (
    mockId: string,
    mockClassId: string,
    change: (name: string) => number,
  ) => {
    await prisma.mockClassRequiredSubject.createMany({
      data: config.map((c) => ({
        mockClassId,
        subjectId: c.subjectId,
        category: c.category as BeceSubjectCategory,
      })),
      skipDuplicates: true,
    });
    const existing = await prisma.mockResult.findMany({
      where: { mockId, classId: jhs3.id },
      select: { studentId: true, subjectId: true },
    });
    const have = new Set(existing.map((r) => `${r.studentId}:${r.subjectId}`));
    let added = 0;
    for (const student of students) {
      const name = `${student.firstName} ${student.lastName}`;
      const ability = Math.min(
        0.98,
        Math.max(0.2, (ABILITY[name] ?? 0.6) + change(name)),
      );
      for (const c of config) {
        if (have.has(`${student.id}:${c.subjectId}`)) continue;
        const raw = score(ability);
        await prisma.mockResult.create({
          data: {
            mockId,
            studentId: student.id,
            subjectId: c.subjectId,
            classId: jhs3.id,
            teacherId: teacherFor(c.subjectId),
            rawScore: raw,
            maxScore: 100,
            grade: rawScoreToGrade(raw, 100),
          },
        });
        added++;
      }
    }
    return added;
  };

  // Mock 1: add the electives that were missing.
  const mock1 = await prisma.mock.findFirst({
    where: { schoolId: school.id, mockNumber: 1 },
  });
  if (mock1) {
    const mc1 = await prisma.mockClass.findUnique({
      where: { mockId_classId: { mockId: mock1.id, classId: jhs3.id } },
    });
    if (mc1) {
      const added = await fill(mock1.id, mc1.id, () => 0);
      await prisma.mockClassCompletion.upsert({
        where: { mockClassId: mc1.id },
        create: { mockClassId: mc1.id },
        update: {},
      });
      console.log(`Mock 1: ${added} results added.`);
    }
  }

  // Mock 2: create it if missing.
  let mock2 = await prisma.mock.findFirst({
    where: { schoolId: school.id, mockNumber: 2 },
  });
  if (!mock2) {
    mock2 = await prisma.mock.create({
      data: {
        schoolId: school.id,
        mockNumber: 2,
        name: 'Second Term Mock',
        date: new Date(Date.now() - 4 * 86_400_000),
      },
    });
  }
  const mc2 =
    (await prisma.mockClass.findUnique({
      where: { mockId_classId: { mockId: mock2.id, classId: jhs3.id } },
    })) ??
    (await prisma.mockClass.create({
      data: { mockId: mock2.id, classId: jhs3.id },
    }));
  const added2 = await fill(
    mock2.id,
    mc2.id,
    (name) => MOCK2_CHANGE[name] ?? 0.05,
  );
  await prisma.mockClassCompletion.upsert({
    where: { mockClassId: mc2.id },
    create: { mockClassId: mc2.id },
    update: {},
  });
  console.log(`Mock 2: ${added2} results added.`);
}

if (require.main === module) {
  const prisma = new PrismaClient();
  ensureDemoIdentity(prisma)
    .then(() => ensureDemoMocks(prisma))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
