/**
 * Loads past BECE questions from prisma/past-questions/*.json.
 * Idempotent: questions are upserted by id. See past-questions/README.md.
 *
 *   npm run seed:past-questions -w api
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';

interface PastQuestionFile {
  id: string;
  subject: string;
  topic: string;
  year: number | null;
  number: number | null;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: number;
  explanation?: string | null;
  kind?: 'OBJECTIVE' | 'THEORY';
  isSample?: boolean;
}

const prisma = new PrismaClient();
const DIR = join(__dirname, 'past-questions');

function check(q: PastQuestionFile, file: string) {
  const where = `${file}: question "${q.id ?? '(no id)'}"`;
  const theory = q.kind === 'THEORY';
  const required = theory
    ? (['id', 'subject', 'topic', 'question'] as const)
    : ([
        'id',
        'subject',
        'topic',
        'question',
        'optionA',
        'optionB',
        'optionC',
        'optionD',
      ] as const);
  for (const key of required) {
    if (typeof q[key] !== 'string' || !q[key].trim())
      throw new Error(`${where} is missing "${key}"`);
  }
  if (!theory && ![1, 2, 3, 4].includes(q.correctAnswer))
    throw new Error(`${where}: correctAnswer must be 1-4`);
}

async function main() {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
  let total = 0;
  for (const file of files) {
    const questions = JSON.parse(
      readFileSync(join(DIR, file), 'utf8'),
    ) as PastQuestionFile[];
    questions.forEach((q) => check(q, file));
    for (const q of questions) {
      const data = {
        subject: q.subject.trim(),
        topic: q.topic.trim(),
        year: q.year ?? null,
        number: q.number ?? null,
        kind:
          q.kind === 'THEORY' ? ('THEORY' as const) : ('OBJECTIVE' as const),
        question: q.question,
        // THEORY questions have no options (see the PastQuestion model).
        optionA: q.kind === 'THEORY' ? '' : q.optionA,
        optionB: q.kind === 'THEORY' ? '' : q.optionB,
        optionC: q.kind === 'THEORY' ? '' : q.optionC,
        optionD: q.kind === 'THEORY' ? '' : q.optionD,
        correctAnswer: q.kind === 'THEORY' ? 0 : q.correctAnswer,
        explanation: q.explanation ?? null,
        isSample: q.isSample ?? false,
        // Files in this folder form the shared bank for every school.
        schoolId: null,
      };
      await prisma.pastQuestion.upsert({
        where: { id: q.id },
        create: { id: q.id, ...data },
        update: data,
      });
    }
    console.log(`${file}: ${questions.length} questions`);
    total += questions.length;
  }
  console.log(`Loaded ${total} past questions.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
