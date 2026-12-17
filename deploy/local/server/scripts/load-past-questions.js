/**
 * Loads the shared past BECE questions bundled in app\api\prisma\past-questions
 * into the school database. run-app.js calls it after migrations on every
 * start, so new question files shipped in an update appear automatically.
 * Questions are upserted by id, so running it again is safe.
 *
 * Files whose names start with "sample-" hold BECE-style practice questions
 * that are not from real papers. They are skipped unless edupulse.env sets
 * LOAD_SAMPLE_QUESTIONS=1.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const API_DIR = path.resolve(__dirname, '..', 'app', 'api');
const DIR = path.join(API_DIR, 'prisma', 'past-questions');
const { PrismaClient } = require(require.resolve('@prisma/client', { paths: [API_DIR] }));

function check(q, file) {
  const where = `${file}: question "${q.id || '(no id)'}"`;
  const theory = q.kind === 'THEORY';
  const required = theory
    ? ['id', 'subject', 'topic', 'question']
    : ['id', 'subject', 'topic', 'question', 'optionA', 'optionB', 'optionC', 'optionD'];
  for (const key of required) {
    if (typeof q[key] !== 'string' || !q[key].trim()) throw new Error(`${where} is missing "${key}"`);
  }
  if (!theory && ![1, 2, 3, 4].includes(q.correctAnswer)) throw new Error(`${where}: correctAnswer must be 1-4`);
}

async function main() {
  if (!fs.existsSync(DIR)) {
    console.log('No past-questions folder; nothing to load.');
    return;
  }
  const includeSamples = process.env.LOAD_SAMPLE_QUESTIONS === '1';
  const files = fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith('.json'))
    .filter((f) => includeSamples || !f.startsWith('sample-'));

  const prisma = new PrismaClient();
  let total = 0;
  try {
    for (const file of files) {
      const questions = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
      questions.forEach((q) => check(q, file));
      for (const q of questions) {
        const data = {
          subject: q.subject.trim(),
          topic: q.topic.trim(),
          year: q.year ?? null,
          number: q.number ?? null,
          kind: q.kind === 'THEORY' ? 'THEORY' : 'OBJECTIVE',
          question: q.question,
          // THEORY questions have no options (see the PastQuestion model).
          optionA: q.kind === 'THEORY' ? '' : q.optionA,
          optionB: q.kind === 'THEORY' ? '' : q.optionB,
          optionC: q.kind === 'THEORY' ? '' : q.optionC,
          optionD: q.kind === 'THEORY' ? '' : q.optionD,
          correctAnswer: q.kind === 'THEORY' ? 0 : q.correctAnswer,
          explanation: q.explanation ?? null,
          isSample: q.isSample ?? false,
          schoolId: null,
        };
        await prisma.pastQuestion.upsert({ where: { id: q.id }, create: { id: q.id, ...data }, update: data });
      }
      console.log(`${file}: ${questions.length} questions`);
      total += questions.length;
    }
  } finally {
    await prisma.$disconnect();
  }
  console.log(`Loaded ${total} past questions${includeSamples ? '' : ' (sample files skipped)'}.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
