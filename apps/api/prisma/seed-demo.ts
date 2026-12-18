/**
 * Creates a self-contained demo school with realistic data for demos and
 * walkthroughs: an admin, two teachers, two classes, students, topics,
 * quizzes with submitted attempts, and a completed BECE mock with results.
 *
 * Safe to run against any database: it only ever creates the
 * "Signovic Science Academy" school. If it already exists, it only brings
 * its names and mock data up to date.
 *
 *   npm run seed:demo -w api
 *
 * Logins it prints at the end:
 *   admin     admin@signovic.edupulse.app    / Showcase@2026
 *   teachers  bismark.mensah@signovic.edupulse.app, divine@signovic.edupulse.app
 *             / Teacher@2026
 *   students  SSA001 ... SSA012 (pick the school on the login page) / 24680
 */
import {
  BeceSubjectCategory,
  PrismaClient,
  QuizType,
  Role,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import {
  ensureStudentIdPrefix,
  formatStudentId,
} from '../src/students/student-id.util';
import { FIXED_SUBJECT_CATALOG } from '../src/subjects/fixed-subject-catalog';
import { rawScoreToGrade } from '../src/bece-pulse/grading/mock-grading.util';
import {
  DOMAIN,
  SCHOOL_NAME,
  ensureDemoIdentity,
  ensureDemoMocks,
} from './seed-demo-mocks';

const prisma = new PrismaClient();

const ADMIN_PASSWORD = 'Showcase@2026';
const TEACHER_PASSWORD = 'Teacher@2026';
const STUDENT_PASSWORD = '24680';

// Deterministic pseudo-random numbers so every run produces the same data.
let seed = 20261215;
function rand(): number {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

const JHS3_STUDENTS: Array<[string, string, number]> = [
  // first, last, ability (0..1) — drives quiz and mock performance
  ['Ama', 'Asante', 0.92],
  ['Kofi', 'Boateng', 0.81],
  ['Esi', 'Mensah', 0.74],
  ['Yaw', 'Darko', 0.66],
  ['Akosua', 'Appiah', 0.58],
  ['Kwesi', 'Ofori', 0.49],
  ['Adjoa', 'Amoah', 0.41],
  ['Kojo', 'Agyeman', 0.33],
];

const JHS2_STUDENTS: Array<[string, string, number]> = [
  ['Afua', 'Owusu', 0.85],
  ['Kwaku', 'Sarpong', 0.7],
  ['Abena', 'Addo', 0.55],
  ['Fiifi', 'Quaye', 0.4],
];

const TOPICS: Record<string, string[]> = {
  Mathematics: ['Fractions', 'Algebraic Expressions', 'Geometry', 'Statistics'],
  'English Language': ['Comprehension', 'Grammar', 'Vocabulary', 'Composition'],
  Science: ['Matter', 'Energy', 'Living Systems', 'Forces'],
  'Social Studies': ['Governance', 'Environment', 'Culture', 'Economy'],
};

type Q = [
  question: string,
  a: string,
  b: string,
  c: string,
  d: string,
  correct: number,
  topic: string,
];

const MATHS_QUIZ: Q[] = [
  ['What is 3/4 + 1/8?', '7/8', '4/12', '1', '5/8', 1, 'Fractions'],
  ['Simplify 2x + 3x - x', '6x', '4x', '5x', '4', 2, 'Algebraic Expressions'],
  [
    'How many degrees are in a triangle?',
    '90',
    '360',
    '270',
    '180',
    4,
    'Geometry',
  ],
  ['The mean of 2, 4, 6, 8 is', '4', '5', '6', '20', 2, 'Statistics'],
  [
    'Expand 3(a + 2)',
    '3a + 2',
    '3a + 6',
    'a + 6',
    '6a',
    2,
    'Algebraic Expressions',
  ],
  [
    'What is 0.25 as a fraction?',
    '1/4',
    '2/5',
    '1/25',
    '25/10',
    1,
    'Fractions',
  ],
  [
    'A square has side 5 cm. Its area is',
    '20 cm²',
    '10 cm²',
    '25 cm²',
    '15 cm²',
    3,
    'Geometry',
  ],
  ['The mode of 3, 5, 5, 7, 9 is', '3', '7', '9', '5', 4, 'Statistics'],
];

const SCIENCE_QUIZ: Q[] = [
  [
    'Which is a state of matter?',
    'Energy',
    'Gas',
    'Force',
    'Heat',
    2,
    'Matter',
  ],
  [
    'The unit of energy is the',
    'Newton',
    'Watt',
    'Joule',
    'Metre',
    3,
    'Energy',
  ],
  [
    'Plants make food by',
    'Respiration',
    'Photosynthesis',
    'Digestion',
    'Excretion',
    2,
    'Living Systems',
  ],
  ['Friction is a type of', 'Force', 'Energy', 'Matter', 'Cell', 1, 'Forces'],
  [
    'Water boils at (sea level)',
    '50 °C',
    '0 °C',
    '100 °C',
    '212 °C',
    3,
    'Matter',
  ],
  [
    'Which organ pumps blood?',
    'Lungs',
    'Liver',
    'Kidney',
    'Heart',
    4,
    'Living Systems',
  ],
];

const ENGLISH_QUIZ: Q[] = [
  [
    'Choose the noun: "The boy ran fast."',
    'ran',
    'boy',
    'fast',
    'the',
    2,
    'Grammar',
  ],
  [
    'The opposite of "ancient" is',
    'old',
    'modern',
    'large',
    'quiet',
    2,
    'Vocabulary',
  ],
  [
    'Plural of "child" is',
    'childs',
    'childes',
    'children',
    'childrens',
    3,
    'Grammar',
  ],
  [
    'A synonym of "happy" is',
    'joyful',
    'angry',
    'tired',
    'sad',
    1,
    'Vocabulary',
  ],
  [
    '"She ___ to school every day."',
    'go',
    'going',
    'gone',
    'goes',
    4,
    'Grammar',
  ],
];

async function main() {
  await ensureDemoIdentity(prisma);
  const existing = await prisma.school.findFirst({
    where: { name: SCHOOL_NAME },
  });
  if (existing) {
    console.log(`"${SCHOOL_NAME}" already exists; checking its mock data.`);
    await ensureDemoMocks(prisma);
    return;
  }

  const [adminHash, teacherHash, studentHash] = await Promise.all([
    bcrypt.hash(ADMIN_PASSWORD, 12),
    bcrypt.hash(TEACHER_PASSWORD, 12),
    bcrypt.hash(STUDENT_PASSWORD, 12),
  ]);

  await prisma.$transaction(
    async (tx) => {
      const school = await tx.school.create({
        data: {
          name: SCHOOL_NAME,
          email: `office@${DOMAIN}`,
          address: 'Accra, Ghana',
        },
      });

      await tx.user.create({
        data: {
          schoolId: school.id,
          email: `admin@${DOMAIN}`,
          passwordHash: adminHash,
          firstName: 'Grace',
          lastName: 'Tetteh',
          role: Role.SCHOOL_ADMIN,
          emailVerified: true,
        },
      });

      await tx.subject.createMany({
        data: FIXED_SUBJECT_CATALOG.map((name) => ({
          name,
          schoolId: school.id,
        })),
      });
      const subjects = await tx.subject.findMany({
        where: { schoolId: school.id },
      });
      const subject = (name: string) => {
        const found = subjects.find((s) => s.name === name);
        if (!found) throw new Error(`Subject "${name}" missing from catalog`);
        return found;
      };
      const core = [
        'Mathematics',
        'English Language',
        'Science',
        'Social Studies',
      ].map(subject);

      const topicIds: Record<string, string> = {};
      for (const [subjectName, names] of Object.entries(TOPICS)) {
        for (const name of names) {
          const topic = await tx.topic.create({
            data: { subjectId: subject(subjectName).id, name },
          });
          topicIds[`${subjectName}:${name}`] = topic.id;
        }
      }

      const jhs3 = await tx.class.create({
        data: { level: 'JHS 3', schoolId: school.id },
      });
      const jhs2 = await tx.class.create({
        data: { level: 'JHS 2', schoolId: school.id },
      });

      for (const cls of [jhs3, jhs2]) {
        await tx.classSubject.createMany({
          data: subjects.map((s) => ({ classId: cls.id, subjectId: s.id })),
        });
        await tx.beceSubjectConfig.createMany({
          data: subjects.map((s) => ({
            classId: cls.id,
            subjectId: s.id,
            category: core.some((c) => c.id === s.id)
              ? BeceSubjectCategory.CORE
              : BeceSubjectCategory.ELIGIBLE,
          })),
        });
      }

      const bismark = await tx.user.create({
        data: {
          schoolId: school.id,
          email: `bismark.mensah@${DOMAIN}`,
          passwordHash: teacherHash,
          firstName: 'Sir Bismark',
          lastName: 'Mensah',
          role: Role.TEACHER,
          emailVerified: true,
        },
      });
      const divine = await tx.user.create({
        data: {
          schoolId: school.id,
          email: `divine@${DOMAIN}`,
          passwordHash: teacherHash,
          firstName: 'Madam',
          lastName: 'Divine',
          role: Role.TEACHER,
          emailVerified: true,
        },
      });

      // Sir Bismark: Maths + Science in both classes. Madam Divine: English + Social Studies.
      const teacherFor: Record<string, string> = {
        Mathematics: bismark.id,
        Science: bismark.id,
        'English Language': divine.id,
        'Social Studies': divine.id,
      };
      for (const cls of [jhs3, jhs2]) {
        await tx.teachingAssignment.createMany({
          data: Object.entries(teacherFor).map(([name, teacherId]) => ({
            teacherId,
            classId: cls.id,
            subjectId: subject(name).id,
          })),
        });
      }

      let studentNumber = 0;
      const prefix = await ensureStudentIdPrefix(tx, school.id);
      const createStudents = async (
        list: Array<[string, string, number]>,
        classId: string,
      ) => {
        const created: Array<{ id: string; ability: number }> = [];
        for (const [firstName, lastName, ability] of list) {
          studentNumber += 1;
          const student = await tx.user.create({
            data: {
              schoolId: school.id,
              classId,
              studentId: formatStudentId(prefix, studentNumber),
              passwordHash: studentHash,
              firstName,
              lastName,
              role: Role.STUDENT,
            },
          });
          created.push({ id: student.id, ability });
        }
        return created;
      };
      const jhs3Students = await createStudents(JHS3_STUDENTS, jhs3.id);
      const jhs2Students = await createStudents(JHS2_STUDENTS, jhs2.id);

      const createQuiz = async (opts: {
        title: string;
        description: string;
        subjectName: string;
        classId: string;
        teacherId: string;
        questions: Q[];
        type: QuizType;
        countsForLeaderboard: boolean;
        isPublished: boolean;
        takers: Array<{ id: string; ability: number }>;
        daysAgo: number;
      }) => {
        const totalMarks = opts.questions.length;
        const quiz = await tx.quiz.create({
          data: {
            title: opts.title,
            description: opts.description,
            type: opts.type,
            durationMinutes: 20,
            totalMarks,
            countsForLeaderboard: opts.countsForLeaderboard,
            isPublished: opts.isPublished,
            teacherId: opts.teacherId,
            classId: opts.classId,
            subjectId: subject(opts.subjectName).id,
          },
        });
        const questions: Array<{ id: string; correctAnswer: number }> = [];
        for (const [
          question,
          optionA,
          optionB,
          optionC,
          optionD,
          correctAnswer,
          topic,
        ] of opts.questions) {
          questions.push(
            await tx.question.create({
              data: {
                quizId: quiz.id,
                question,
                optionA,
                optionB,
                optionC,
                optionD,
                correctAnswer,
                marks: 1,
                topicId: topicIds[`${opts.subjectName}:${topic}`],
              },
            }),
          );
        }

        for (const taker of opts.takers) {
          const startedAt = new Date(
            Date.now() - opts.daysAgo * 86_400_000 - rand() * 3_600_000,
          );
          const answers = questions.map((q) => {
            const correct = rand() < taker.ability;
            const wrong = ((q.correctAnswer + Math.floor(rand() * 3)) % 4) + 1;
            return {
              questionId: q.id,
              selectedAnswer: correct
                ? q.correctAnswer
                : wrong === q.correctAnswer
                  ? (wrong % 4) + 1
                  : wrong,
            };
          });
          const score = answers.filter(
            (a, i) => a.selectedAnswer === questions[i].correctAnswer,
          ).length;
          await tx.quizAttempt.create({
            data: {
              quizId: quiz.id,
              studentId: taker.id,
              score,
              totalMarks,
              startedAt,
              submittedAt: new Date(
                startedAt.getTime() + (8 + rand() * 10) * 60_000,
              ),
              answers: { create: answers },
            },
          });
        }
        return quiz;
      };

      await createQuiz({
        title: 'Mathematics Mid-Term Test',
        description: 'Fractions, algebra, geometry and statistics.',
        subjectName: 'Mathematics',
        classId: jhs3.id,
        teacherId: bismark.id,
        questions: MATHS_QUIZ,
        type: QuizType.TEST,
        countsForLeaderboard: true,
        isPublished: true,
        takers: jhs3Students,
        daysAgo: 9,
      });
      await createQuiz({
        title: 'Integrated Science Weekly Quiz',
        description: 'Matter, energy, living systems and forces.',
        subjectName: 'Science',
        classId: jhs3.id,
        teacherId: bismark.id,
        questions: SCIENCE_QUIZ,
        type: QuizType.TEST,
        countsForLeaderboard: true,
        isPublished: true,
        takers: jhs3Students.slice(0, 7),
        daysAgo: 4,
      });
      // Published but not yet attempted, so a student can take it live in a demo.
      await createQuiz({
        title: 'English Grammar Practice',
        description: 'Quick practice on grammar and vocabulary.',
        subjectName: 'English Language',
        classId: jhs3.id,
        teacherId: divine.id,
        questions: ENGLISH_QUIZ,
        type: QuizType.PRACTICE,
        countsForLeaderboard: false,
        isPublished: true,
        takers: [],
        daysAgo: 0,
      });
      await createQuiz({
        title: 'Mathematics Practice: Fractions',
        description: 'Warm-up practice for JHS 2.',
        subjectName: 'Mathematics',
        classId: jhs2.id,
        teacherId: bismark.id,
        questions: MATHS_QUIZ.slice(0, 5),
        type: QuizType.PRACTICE,
        countsForLeaderboard: false,
        isPublished: true,
        takers: jhs2Students,
        daysAgo: 6,
      });

      // BECE mock for JHS 3: core subjects, all results entered, marked complete.
      const mock = await tx.mock.create({
        data: {
          schoolId: school.id,
          mockNumber: 1,
          name: 'First Term Mock',
          date: new Date(Date.now() - 21 * 86_400_000),
        },
      });
      const mockClass = await tx.mockClass.create({
        data: { mockId: mock.id, classId: jhs3.id },
      });
      await tx.mockClassRequiredSubject.createMany({
        data: core.map((s) => ({
          mockClassId: mockClass.id,
          subjectId: s.id,
          category: BeceSubjectCategory.CORE,
        })),
      });
      for (const student of jhs3Students) {
        for (const s of core) {
          const rawScore = Math.max(
            12,
            Math.min(
              100,
              Math.round(student.ability * 100 + (rand() - 0.5) * 20),
            ),
          );
          await tx.mockResult.create({
            data: {
              mockId: mock.id,
              studentId: student.id,
              subjectId: s.id,
              classId: jhs3.id,
              teacherId: teacherFor[s.name],
              rawScore,
              maxScore: 100,
              grade: rawScoreToGrade(rawScore, 100),
            },
          });
        }
      }
      await tx.mockClassCompletion.create({
        data: { mockClassId: mockClass.id },
      });
    },
    { timeout: 120_000 },
  );

  console.log(`Created "${SCHOOL_NAME}".

  Admin     admin@${DOMAIN}  /  ${ADMIN_PASSWORD}
  Teachers  bismark.mensah@${DOMAIN}  (Maths, Science)
            divine@${DOMAIN}          (English, Social Studies)
            password: ${TEACHER_PASSWORD}
  Students  SSA001 to SSA008 (JHS 3), SSA009 to SSA012 (JHS 2)
            choose "${SCHOOL_NAME}" on the student login, password: ${STUDENT_PASSWORD}`);

  // Electives for Mock 1 and a second Mock, so aggregates can be calculated.
  await ensureDemoMocks(prisma);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
