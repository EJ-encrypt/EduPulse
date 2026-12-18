import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma, QuestionKind } from '@prisma/client';
import { randomInt } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service';
import { DrawPastQuestionsDto } from './dto/draw-past-questions.dto';

/** Fisher-Yates shuffle with a cryptographic random source. */
function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Lets teachers fill a quiz from the past-question bank. The subject comes
 * from what the teacher teaches; they choose the topic, year and how many
 * objective and theory questions, and get a random selection in random
 * order. If the bank holds exactly as many as asked for, every question is
 * used but the order still changes each time.
 */
@Injectable()
export class QuizPastQuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async context(teacherId: string, subjectId: string) {
    const [assignment, teacher] = await Promise.all([
      this.prisma.teachingAssignment.findFirst({
        where: { teacherId, subjectId },
        select: { subject: { select: { name: true } } },
      }),
      this.prisma.user.findUnique({
        where: { id: teacherId },
        select: { schoolId: true },
      }),
    ]);
    if (!assignment)
      throw new ForbiddenException('You do not teach this subject');
    if (!teacher?.schoolId)
      throw new ForbiddenException('You are not linked to a school');
    const where: Prisma.PastQuestionWhereInput = {
      subject: { equals: assignment.subject.name, mode: 'insensitive' },
      OR: [{ schoolId: null }, { schoolId: teacher.schoolId }],
    };
    return { subjectName: assignment.subject.name, where };
  }

  /** Topics and years available for a subject, with objective/theory counts. */
  async options(teacherId: string, subjectId: string) {
    const { subjectName, where } = await this.context(teacherId, subjectId);
    const [byTopic, byYear] = await Promise.all([
      this.prisma.pastQuestion.groupBy({
        by: ['topic', 'kind'],
        where,
        _count: { _all: true },
      }),
      this.prisma.pastQuestion.groupBy({
        by: ['year', 'kind'],
        where: { AND: [where, { year: { not: null } }] },
        _count: { _all: true },
      }),
    ]);

    const topics = new Map<
      string,
      { name: string; objective: number; theory: number }
    >();
    for (const g of byTopic) {
      const t = topics.get(g.topic) ?? {
        name: g.topic,
        objective: 0,
        theory: 0,
      };
      if (g.kind === QuestionKind.THEORY) t.theory += g._count._all;
      else t.objective += g._count._all;
      topics.set(g.topic, t);
    }
    const years = new Map<
      number,
      { year: number; objective: number; theory: number }
    >();
    for (const g of byYear) {
      const y = years.get(g.year!) ?? {
        year: g.year!,
        objective: 0,
        theory: 0,
      };
      if (g.kind === QuestionKind.THEORY) y.theory += g._count._all;
      else y.objective += g._count._all;
      years.set(g.year!, y);
    }

    return {
      subjectName,
      topics: [...topics.values()].sort((a, b) => a.name.localeCompare(b.name)),
      years: [...years.values()].sort((a, b) => b.year - a.year),
    };
  }

  async draw(teacherId: string, dto: DrawPastQuestionsDto) {
    if (dto.objectiveCount + dto.theoryCount === 0) {
      throw new BadRequestException('Ask for at least one question');
    }
    const { where } = await this.context(teacherId, dto.subjectId);
    const filter: Prisma.PastQuestionWhereInput = {
      AND: [
        where,
        ...(dto.topic ? [{ topic: dto.topic }] : []),
        ...(dto.year ? [{ year: dto.year }] : []),
        ...(dto.excludeIds?.length ? [{ id: { notIn: dto.excludeIds } }] : []),
      ],
    };
    const select = {
      id: true,
      kind: true,
      topic: true,
      year: true,
      number: true,
      question: true,
      optionA: true,
      optionB: true,
      optionC: true,
      optionD: true,
      correctAnswer: true,
      explanation: true,
    } as const;

    const pick = async (kind: QuestionKind, count: number) => {
      if (count === 0) return { questions: [], available: 0 };
      // Draw from ids first so a large bank is not loaded in full.
      const ids = await this.prisma.pastQuestion.findMany({
        where: { AND: [filter, { kind }] },
        select: { id: true },
      });
      const chosen = shuffle(ids)
        .slice(0, count)
        .map((q) => q.id);
      const rows = await this.prisma.pastQuestion.findMany({
        where: { id: { in: chosen } },
        select,
      });
      const byId = new Map(rows.map((r) => [r.id, r]));
      return {
        questions: chosen.map((id) => byId.get(id)!),
        available: ids.length,
      };
    };

    const [objective, theory] = await Promise.all([
      pick(QuestionKind.OBJECTIVE, dto.objectiveCount),
      pick(QuestionKind.THEORY, dto.theoryCount),
    ]);
    return {
      objective: objective.questions,
      theory: theory.questions,
      available: { objective: objective.available, theory: theory.available },
    };
  }
}
