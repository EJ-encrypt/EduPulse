import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { StudentMockService } from '../../bece-pulse/student-mock.service';

import {
  calculateProjectedAggregate,
  poolSubjectQuizEvidence,
  type ProjectedSubjectInput,
  type ProjectedSubjectMockHistoryEntry,
  type ProjectedSubjectQuizEvidence,
} from './projected-aggregate.util';
import {
  REQUIRED_CORE_COUNT,
  MIN_ELIGIBLE_COUNT,
} from './projected-aggregate.constants';

const MOCK_1_NUMBER = 1;

export type ProjectedAggregateStatus = 'NOT_AVAILABLE' | 'AVAILABLE';

@Injectable()
export class ProjectedAggregateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly studentMockService: StudentMockService,
  ) {}

  /**
   * Self-scoped Projected Aggregate / Performance Intelligence for the
   * requesting student. Dynamically calculated on every call from source
   * data — nothing is persisted, so an Admin correction to a MockResult or
   * a newly submitted quiz attempt is reflected on the very next request.
   *
   * Unlock gate: Mock 1 must be completed/finalized for a class this
   * student legitimately participated in (via the same current-class +
   * historical-MockResult resolution the Mock list/detail endpoints use —
   * see StudentMockService.resolveRelevantMockClasses). Before that, no
   * projection is calculated at all.
   */
  async getStudentProjection(studentId: string, schoolId: string) {
    const { student, ownResults, relevantMockClasses } =
      await this.studentMockService.resolveRelevantMockClasses(
        studentId,
        schoolId,
      );

    const completedMockClasses = relevantMockClasses.filter(
      (mc) => mc.completion !== null,
    );

    const mock1Completed = completedMockClasses.some(
      (mc) => mc.mock.mockNumber === MOCK_1_NUMBER,
    );

    if (!mock1Completed) {
      return {
        status: 'NOT_AVAILABLE' as const,
        reason: 'Complete Mock 1 to unlock your BECE projection.',
        studentId,
        classId: student.classId ?? '',
        basedOnMock: null,
        projectedAggregate: null,
        mocksUsed: 0,
        confidence: null,
        explanation: null,
        subjects: [],
      };
    }

    // Anchor on the most recently completed Mock overall (Mock 1 itself,
    // if that's still the only one complete) — never an incomplete or
    // inactive-but-unfinished Mock.
    const anchor = [...completedMockClasses].sort(
      (a, b) => b.mock.mockNumber - a.mock.mockNumber,
    )[0];

    const coreCount = anchor.requiredSubjects.filter(
      (s) => s.category === 'CORE',
    ).length;
    const eligibleCount = anchor.requiredSubjects.filter(
      (s) => s.category === 'ELIGIBLE',
    ).length;

    if (coreCount !== REQUIRED_CORE_COUNT) {
      throw new BadRequestException(
        `This class's Mock subject configuration has ${coreCount} CORE subject(s); exactly ${REQUIRED_CORE_COUNT} are required for a Projected Aggregate`,
      );
    }

    if (eligibleCount < MIN_ELIGIBLE_COUNT) {
      throw new BadRequestException(
        `This class's Mock subject configuration has ${eligibleCount} ELIGIBLE subject(s); at least ${MIN_ELIGIBLE_COUNT} are required for a Projected Aggregate`,
      );
    }

    // Own-result grade lookup, keyed by (mockId, classId, subjectId) — one
    // bulk fetch already happened inside resolveRelevantMockClasses.
    const gradeByKey = new Map<string, number>();
    for (const result of ownResults) {
      if (result.grade !== null) {
        gradeByKey.set(
          `${result.mockId}::${result.classId}::${result.subjectId}`,
          result.grade,
        );
      }
    }

    const anchorSubjectIds = anchor.requiredSubjects.map((s) => s.subjectId);

    // Build each anchor subject's completed-Mock grade history, ascending
    // by mockNumber, using every completed Mock/Class pairing (current or
    // historical) whose OWN frozen requiredSubjects snapshot includes this
    // subjectId — never today's live BeceSubjectConfig.
    const historyBySubjectId = new Map<
      string,
      ProjectedSubjectMockHistoryEntry[]
    >();

    const sortedCompleted = [...completedMockClasses].sort(
      (a, b) => a.mock.mockNumber - b.mock.mockNumber,
    );

    for (const mc of sortedCompleted) {
      for (const required of mc.requiredSubjects) {
        if (!anchorSubjectIds.includes(required.subjectId)) {
          continue;
        }

        const grade = gradeByKey.get(
          `${mc.mockId}::${mc.classId}::${required.subjectId}`,
        );

        if (grade === undefined) {
          throw new InternalServerErrorException(
            `Missing Mock result for subject "${required.subject.name}" in a completed Mock, despite finalization`,
          );
        }

        const existing = historyBySubjectId.get(required.subjectId) ?? [];
        existing.push({ mockNumber: mc.mock.mockNumber, grade });
        historyBySubjectId.set(required.subjectId, existing);
      }
    }

    // One bulk query for every submitted quiz attempt across every anchor
    // subject — grouped in memory afterward, never queried per subject.
    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        studentId,
        submittedAt: { not: null },
        quiz: { subjectId: { in: anchorSubjectIds } },
      },
      select: {
        quiz: { select: { subjectId: true } },
        answers: {
          where: { question: { kind: 'OBJECTIVE' as const } },
          select: {
            selectedAnswer: true,
            question: { select: { marks: true, correctAnswer: true } },
          },
        },
      },
    });

    const evidenceRowsBySubjectId = new Map<
      string,
      { marks: number; isCorrect: boolean }[]
    >();

    for (const attempt of attempts) {
      const subjectId = attempt.quiz.subjectId;
      const rows = evidenceRowsBySubjectId.get(subjectId) ?? [];
      for (const answer of attempt.answers) {
        rows.push({
          marks: answer.question.marks,
          isCorrect: answer.selectedAnswer === answer.question.correctAnswer,
        });
      }
      evidenceRowsBySubjectId.set(subjectId, rows);
    }

    const quizEvidenceBySubjectId = new Map<
      string,
      ProjectedSubjectQuizEvidence
    >();
    for (const subjectId of anchorSubjectIds) {
      quizEvidenceBySubjectId.set(
        subjectId,
        poolSubjectQuizEvidence(evidenceRowsBySubjectId.get(subjectId) ?? []),
      );
    }

    const subjectInputs: ProjectedSubjectInput[] = anchor.requiredSubjects.map(
      (required) => ({
        subjectId: required.subjectId,
        subjectName: required.subject.name,
        category: required.category,
        mockHistory: historyBySubjectId.get(required.subjectId) ?? [],
        quizEvidence: quizEvidenceBySubjectId.get(required.subjectId) ?? null,
      }),
    );

    const result = calculateProjectedAggregate({
      studentId,
      classId: anchor.classId,
      anchorMock: {
        mockId: anchor.mock.id,
        mockNumber: anchor.mock.mockNumber,
        name: anchor.mock.name,
        date: anchor.mock.date ? anchor.mock.date.toISOString() : null,
      },
      subjects: subjectInputs,
    });

    return {
      status: 'AVAILABLE' as const,
      reason: null,
      studentId: result.studentId,
      classId: result.classId,
      basedOnMock: result.anchorMock,
      projectedAggregate: result.projectedAggregate,
      mocksUsed: result.mocksUsed,
      confidence: result.confidence,
      explanation: result.explanation,
      subjects: result.subjects,
    };
  }
}
