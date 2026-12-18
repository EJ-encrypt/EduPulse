import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service';
import { ImportQuestionsDto } from './dto/import-questions.dto';

/**
 * School admins manage their own school's past questions. Uploaded
 * questions are visible only to that school's students; the shared bank
 * (schoolId null) is read-only here.
 */
@Injectable()
export class PastQuestionsAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(schoolId: string) {
    const groups = await this.prisma.pastQuestion.groupBy({
      by: ['subject', 'topic', 'schoolId', 'kind'],
      where: { OR: [{ schoolId: null }, { schoolId }] },
      _count: { _all: true },
    });
    const years = await this.prisma.pastQuestion.groupBy({
      by: ['subject', 'year'],
      where: { OR: [{ schoolId: null }, { schoolId }], year: { not: null } },
      _count: { _all: true },
    });

    const subjects = new Map<
      string,
      {
        subject: string;
        total: number;
        ours: number;
        theory: number;
        topics: Array<{
          topic: string;
          shared: number;
          ours: number;
          theory: number;
        }>;
        years: number[];
      }
    >();
    for (const g of groups) {
      const entry = subjects.get(g.subject) ?? {
        subject: g.subject,
        total: 0,
        ours: 0,
        theory: 0,
        topics: [],
        years: [],
      };
      let topic = entry.topics.find((t) => t.topic === g.topic);
      if (!topic) {
        topic = { topic: g.topic, shared: 0, ours: 0, theory: 0 };
        entry.topics.push(topic);
      }
      if (g.schoolId) {
        topic.ours += g._count._all;
        entry.ours += g._count._all;
      } else {
        topic.shared += g._count._all;
      }
      if (g.kind === 'THEORY') {
        topic.theory += g._count._all;
        entry.theory += g._count._all;
      }
      entry.total += g._count._all;
      subjects.set(g.subject, entry);
    }
    for (const y of years) {
      subjects.get(y.subject)?.years.push(y.year!);
    }
    return [...subjects.values()]
      .map((s) => ({
        ...s,
        topics: s.topics.sort((a, b) => a.topic.localeCompare(b.topic)),
        years: s.years.sort(),
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }

  async import(schoolId: string, dto: ImportQuestionsDto) {
    const ids = dto.questions
      .map((q) => q.id)
      .filter((id): id is string => Boolean(id));
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        'Two or more questions in the file share the same id.',
      );
    }
    // Never let a school overwrite the shared bank or another school's questions.
    const clash = ids.length
      ? await this.prisma.pastQuestion.findFirst({
          // schoolId null (shared bank) must count as a clash too; NOT { schoolId }
          // alone would skip those rows because SQL NULL never equals anything.
          where: {
            id: { in: ids },
            OR: [{ schoolId: null }, { schoolId: { not: schoolId } }],
          },
          select: { id: true },
        })
      : null;
    if (clash) {
      throw new BadRequestException(
        `Question id "${clash.id}" is already used. Give your questions different ids.`,
      );
    }

    let created = 0;
    let updated = 0;
    for (const q of dto.questions) {
      const theory = q.kind === 'THEORY';
      const data = {
        kind: theory ? ('THEORY' as const) : ('OBJECTIVE' as const),
        subject: q.subject.trim(),
        topic: q.topic.trim(),
        year: q.year ?? null,
        number: q.number ?? null,
        question: q.question.trim(),
        // THEORY questions have no options; see the PastQuestion model.
        optionA: theory ? '' : q.optionA.trim(),
        optionB: theory ? '' : q.optionB.trim(),
        optionC: theory ? '' : q.optionC.trim(),
        optionD: theory ? '' : q.optionD.trim(),
        correctAnswer: theory ? 0 : q.correctAnswer,
        explanation: q.explanation?.trim() || null,
        isSample: q.isSample ?? false,
        schoolId,
      };
      if (q.id) {
        const existing = await this.prisma.pastQuestion.findUnique({
          where: { id: q.id },
          select: { id: true },
        });
        await this.prisma.pastQuestion.upsert({
          where: { id: q.id },
          create: { id: q.id, ...data },
          update: data,
        });
        if (existing) updated++;
        else created++;
      } else {
        await this.prisma.pastQuestion.create({
          data: { id: randomUUID(), ...data },
        });
        created++;
      }
    }
    return { created, updated };
  }

  /** Deletes this school's uploaded questions for a subject (and topic). */
  async remove(schoolId: string, subject: string, topic?: string) {
    const { count } = await this.prisma.pastQuestion.deleteMany({
      where: { schoolId, subject, ...(topic && { topic }) },
    });
    return { deleted: count };
  }
}
