import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PastQuestion, Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { AnswerPracticeDto } from './dto/answer-practice.dto';
import { StartPracticeDto } from './dto/start-practice.dto';

export const DEFAULT_PRACTICE_COUNT = 10;

/** One answered question, as stored in PracticeAttempt.answers. */
export interface PracticeAnswer {
  questionId: string;
  selected: number;
  correct: boolean;
}

/**
 * Past questions are national and keyed by subject name, while subjects are
 * per school. Names are compared case-insensitively, with a few aliases for
 * names schools commonly use.
 */
const SUBJECT_ALIASES: Record<string, string> = {
  'integrated science': 'science',
  english: 'english language',
  'religious and moral education': 'r.m.e',
  rme: 'r.m.e',
  ict: 'computing',
};

export function normaliseSubject(name: string): string {
  const key = name.trim().toLowerCase();
  return SUBJECT_ALIASES[key] ?? key;
}

/**
 * Objective questions from the shared bank plus those the student's own
 * school uploaded. Theory questions need a teacher to mark them, so they are
 * only used in teacher-set quizzes, never in self-marked practice.
 */
function visibleTo(schoolId: string | null): Prisma.PastQuestionWhereInput {
  return {
    kind: 'OBJECTIVE',
    OR: [{ schoolId: null }, ...(schoolId ? [{ schoolId }] : [])],
  };
}

function toQuestionView(q: PastQuestion) {
  return {
    id: q.id,
    topic: q.topic,
    year: q.year,
    number: q.number,
    isSample: q.isSample,
    question: q.question,
    options: [q.optionA, q.optionB, q.optionC, q.optionD],
  };
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

@Injectable()
export class PracticeService {
  constructor(private readonly prisma: PrismaService) {}

  /** The student's class subjects, each with its past-question topics. */
  async getCatalog(studentId: string) {
    const { subjects, schoolId } = await this.getStudentContext(studentId);
    const counts = await this.prisma.pastQuestion.groupBy({
      by: ['subject', 'topic'],
      where: visibleTo(schoolId),
      _count: { _all: true },
    });

    return subjects
      .map((subject) => {
        const key = normaliseSubject(subject.name);
        const topics = counts
          .filter((c) => normaliseSubject(c.subject) === key)
          .map((c) => ({ name: c.topic, questionCount: c._count._all }))
          .sort((a, b) => a.name.localeCompare(b.name));
        return {
          subjectId: subject.id,
          name: subject.name,
          questionCount: topics.reduce((sum, t) => sum + t.questionCount, 0),
          topics,
        };
      })
      .sort(
        (a, b) =>
          b.questionCount - a.questionCount || a.name.localeCompare(b.name),
      );
  }

  async start(studentId: string, dto: StartPracticeDto) {
    const { subjects, schoolId } = await this.getStudentContext(studentId);
    const subject = subjects.find((s) => s.id === dto.subjectId);
    if (!subject) {
      throw new ForbiddenException(
        'That subject is not offered in your class.',
      );
    }

    const candidates = await this.questionsForSubject(
      subject.name,
      schoolId,
      dto.topic,
    );
    if (!candidates.length) {
      throw new NotFoundException(
        'There are no practice questions for this selection yet.',
      );
    }

    const picked = shuffle(candidates).slice(
      0,
      dto.count ?? DEFAULT_PRACTICE_COUNT,
    );

    const attempt = await this.prisma.practiceAttempt.create({
      data: {
        studentId,
        subjectId: subject.id,
        topic: dto.topic ?? null,
        questionIds: picked.map((q) => q.id),
        totalQuestions: picked.length,
      },
    });

    return {
      attemptId: attempt.id,
      subject: { id: subject.id, name: subject.name },
      topic: attempt.topic,
      questions: picked.map(toQuestionView),
    };
  }

  /**
   * Saves (or changes) the student's answer to one question. Nothing is
   * marked until the session is submitted, so no feedback is returned here.
   */
  async answer(studentId: string, attemptId: string, dto: AnswerPracticeDto) {
    const attempt = await this.getOwnAttempt(studentId, attemptId);
    if (attempt.submittedAt) {
      throw new BadRequestException(
        'This practice session is already finished.',
      );
    }
    if (!attempt.questionIds.includes(dto.questionId)) {
      throw new BadRequestException(
        'That question is not part of this session.',
      );
    }

    const question = await this.prisma.pastQuestion.findUnique({
      where: { id: dto.questionId },
    });
    if (!question) {
      throw new NotFoundException('Question not found.');
    }

    const recorded: PracticeAnswer = {
      questionId: dto.questionId,
      selected: dto.selectedAnswer,
      correct: dto.selectedAnswer === question.correctAnswer,
    };
    const answers = (attempt.answers as unknown as PracticeAnswer[]).filter(
      (a) => a.questionId !== dto.questionId,
    );
    const next = [...answers, recorded];
    await this.prisma.practiceAttempt.update({
      where: { id: attempt.id },
      data: {
        answers: next as unknown as Prisma.InputJsonValue,
        score: next.filter((a) => a.correct).length,
      },
    });

    return { questionId: question.id, selected: recorded.selected };
  }

  async finish(studentId: string, attemptId: string) {
    const attempt = await this.getOwnAttempt(studentId, attemptId);
    const updated = attempt.submittedAt
      ? attempt
      : await this.prisma.practiceAttempt.update({
          where: { id: attempt.id },
          data: { submittedAt: new Date() },
        });
    return this.review(studentId, updated.id);
  }

  /** Full session with answers and explanations, for the summary screen. */
  async review(studentId: string, attemptId: string) {
    const attempt = await this.getOwnAttempt(studentId, attemptId);
    const subject = await this.prisma.subject.findUnique({
      where: { id: attempt.subjectId },
      select: { id: true, name: true },
    });
    const questions = await this.prisma.pastQuestion.findMany({
      where: { id: { in: attempt.questionIds } },
    });
    const byId = new Map(questions.map((q) => [q.id, q]));
    const answers = attempt.answers as unknown as PracticeAnswer[];
    const finished = Boolean(attempt.submittedAt);

    return {
      attemptId: attempt.id,
      subject,
      topic: attempt.topic,
      score: finished ? attempt.score : 0,
      totalQuestions: attempt.totalQuestions,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      questions: attempt.questionIds
        .map((id) => byId.get(id))
        .filter((q): q is PastQuestion => Boolean(q))
        .map((q) => {
          const answer = answers.find((a) => a.questionId === q.id);
          // Marking, answers and explanations appear only after submission.
          return {
            ...toQuestionView(q),
            selected: answer?.selected ?? null,
            correct: finished ? (answer?.correct ?? null) : null,
            correctAnswer: finished ? q.correctAnswer : null,
            explanation: finished ? q.explanation : null,
          };
        }),
    };
  }

  /** Finished sessions, newest first, optionally for one subject/topic. */
  async history(studentId: string, subjectId?: string, topic?: string) {
    const attempts = await this.prisma.practiceAttempt.findMany({
      where: {
        studentId,
        submittedAt: { not: null },
        ...(subjectId && { subjectId }),
        ...(topic && { topic }),
      },
      include: { subject: { select: { id: true, name: true } } },
      orderBy: { submittedAt: 'desc' },
    });

    return attempts.map((a) => ({
      id: a.id,
      subject: a.subject,
      topic: a.topic,
      source: a.source,
      score: a.score,
      totalQuestions: a.totalQuestions,
      answered: (a.answers as unknown as PracticeAnswer[]).length,
      percentage: a.totalQuestions
        ? Math.round((a.score / a.totalQuestions) * 100)
        : 0,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt,
    }));
  }

  private async getStudentContext(studentId: string) {
    const student = await this.prisma.user.findUnique({
      where: { id: studentId },
      select: { classId: true, schoolId: true },
    });
    if (!student?.classId) {
      throw new ForbiddenException('You are not assigned to a class yet.');
    }
    const classSubjects = await this.prisma.classSubject.findMany({
      where: { classId: student.classId },
      include: { subject: { select: { id: true, name: true } } },
    });
    return {
      subjects: classSubjects.map((cs) => cs.subject),
      schoolId: student.schoolId,
    };
  }

  private async questionsForSubject(
    subjectName: string,
    schoolId: string | null,
    topic?: string,
  ) {
    const key = normaliseSubject(subjectName);
    const names = await this.prisma.pastQuestion.findMany({
      where: visibleTo(schoolId),
      distinct: ['subject'],
      select: { subject: true },
    });
    const matching = names
      .map((n) => n.subject)
      .filter((n) => normaliseSubject(n) === key);
    if (!matching.length) return [];
    return this.prisma.pastQuestion.findMany({
      where: {
        ...visibleTo(schoolId),
        subject: { in: matching },
        ...(topic && { topic }),
      },
    });
  }

  private async getOwnAttempt(studentId: string, attemptId: string) {
    const attempt = await this.prisma.practiceAttempt.findUnique({
      where: { id: attemptId },
    });
    if (!attempt || attempt.studentId !== studentId) {
      throw new NotFoundException('Practice session not found.');
    }
    return attempt;
  }
}
