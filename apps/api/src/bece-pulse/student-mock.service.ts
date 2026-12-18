import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import {
  calculateMockAggregate,
  type MockAggregateSubjectInput,
} from './aggregate/mock-aggregate.util';

const REQUIRED_CORE_COUNT = 4;
const MIN_ELIGIBLE_COUNT = 2;

@Injectable()
export class StudentMockService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves every MockClass pairing relevant to this student: either their
   * CURRENT class (covers Mocks still pending, with zero results yet) or a
   * pairing they already have their own MockResult rows against (covers
   * historical Mocks from a class they have since left — MockResult.classId
   * is the durable snapshot, never the student's live User.classId). Both
   * sources are resolved with one bounded query each; nothing is fetched
   * per-Mock. Shared by the Mock list endpoint and the Projected Aggregate
   * service, which both need this same "every Mock this student has a
   * legitimate stake in" resolution.
   */
  async resolveRelevantMockClasses(studentId: string, schoolId: string) {
    const student = await this.prisma.user.findFirst({
      where: { id: studentId, schoolId, role: 'STUDENT' },
      select: { classId: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const ownResults = await this.prisma.mockResult.findMany({
      where: { studentId },
      select: { mockId: true, classId: true, subjectId: true, grade: true },
    });

    const historicalKeys = new Set(
      ownResults.map((r) => `${r.mockId}::${r.classId}`),
    );

    const historicalMockIds = [...new Set(ownResults.map((r) => r.mockId))];
    const historicalClassIds = [...new Set(ownResults.map((r) => r.classId))];

    const orConditions: Array<Record<string, unknown>> = [];

    if (student.classId) {
      orConditions.push({ classId: student.classId });
    }

    if (historicalMockIds.length > 0) {
      orConditions.push({
        mockId: { in: historicalMockIds },
        classId: { in: historicalClassIds },
      });
    }

    if (orConditions.length === 0) {
      return {
        student,
        ownResults,
        relevantMockClasses: [] as Array<{
          id: string;
          mockId: string;
          classId: string;
          mock: {
            id: string;
            schoolId: string;
            mockNumber: number;
            name: string;
            date: Date | null;
            isActive: boolean;
          };
          completion: { id: string } | null;
          class: { level: string };
          requiredSubjects: Array<{
            subjectId: string;
            category: 'CORE' | 'ELIGIBLE';
            subject: { id: string; name: string };
          }>;
        }>,
      };
    }

    const mockClasses = await this.prisma.mockClass.findMany({
      where: {
        mock: { schoolId },
        OR: orConditions,
      },
      include: {
        mock: true,
        completion: true,
        class: { select: { level: true } },
        requiredSubjects: { include: { subject: true } },
      },
    });

    const relevantMockClasses = mockClasses.filter((mc) => {
      if (student.classId && mc.classId === student.classId) {
        return true;
      }
      return historicalKeys.has(`${mc.mockId}::${mc.classId}`);
    });

    return { student, ownResults, relevantMockClasses };
  }

  /**
   * Self-scoped Mock list for the requesting student.
   */
  async getStudentMockList(studentId: string, schoolId: string) {
    const { ownResults, relevantMockClasses } =
      await this.resolveRelevantMockClasses(studentId, schoolId);

    const resultsByMockClass = new Map<string, typeof ownResults>();

    for (const result of ownResults) {
      const key = `${result.mockId}::${result.classId}`;
      const existing = resultsByMockClass.get(key) ?? [];
      existing.push(result);
      resultsByMockClass.set(key, existing);
    }

    const mocks = relevantMockClasses.map((mockClass) => {
      const finalized = mockClass.completion !== null;

      let aggregate: number | null = null;

      if (finalized) {
        aggregate = this.calculateStudentAggregate(
          studentId,
          mockClass.mockId,
          mockClass.classId,
          mockClass.requiredSubjects,
          resultsByMockClass.get(`${mockClass.mockId}::${mockClass.classId}`) ??
            [],
        ).aggregate;
      }

      return {
        mockId: mockClass.mock.id,
        mockNumber: mockClass.mock.mockNumber,
        name: mockClass.mock.name,
        date: mockClass.mock.date,
        isActive: mockClass.mock.isActive,
        classId: mockClass.classId,
        className: mockClass.class.level,
        finalized,
        aggregate,
      };
    });

    mocks.sort((a, b) => b.mockNumber - a.mockNumber);

    return { mocks };
  }

  /**
   * Self-scoped single-Mock detail. No classId is accepted from the client
   * — the relevant class is resolved server-side, preferring the student's
   * own historical MockResult rows for this Mock (the durable snapshot) and
   * falling back to their current class only when no such history exists
   * yet (the "not started" / pending case).
   */
  async getStudentMockDetail(
    studentId: string,
    schoolId: string,
    mockId: string,
  ) {
    const student = await this.prisma.user.findFirst({
      where: { id: studentId, schoolId, role: 'STUDENT' },
      select: { classId: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const mock = await this.prisma.mock.findFirst({
      where: { id: mockId, schoolId },
    });

    if (!mock) {
      throw new NotFoundException('Mock not found');
    }

    const ownResults = await this.prisma.mockResult.findMany({
      where: { mockId, studentId },
    });

    let classId: string | null = null;

    if (ownResults.length > 0) {
      const distinctClassIds = new Set(ownResults.map((r) => r.classId));

      if (distinctClassIds.size > 1) {
        throw new InternalServerErrorException(
          'This student has Mock results recorded under more than one class for the same Mock',
        );
      }

      classId = ownResults[0].classId;
    } else if (student.classId) {
      classId = student.classId;
    }

    if (!classId) {
      throw new NotFoundException(
        'You do not have a participation record for this Mock',
      );
    }

    const mockClass = await this.prisma.mockClass.findUnique({
      where: { mockId_classId: { mockId, classId } },
      include: {
        completion: true,
        class: { select: { level: true } },
        requiredSubjects: { include: { subject: true } },
      },
    });

    if (!mockClass) {
      throw new NotFoundException(
        'You do not have a participation record for this Mock',
      );
    }

    if (!mockClass.completion) {
      throw new ConflictException(
        'Mock results are not available yet. Your results will be released once all required subjects have been entered for your class.',
      );
    }

    const aggregateResult = this.calculateStudentAggregate(
      studentId,
      mockId,
      classId,
      mockClass.requiredSubjects,
      ownResults,
    );

    return {
      mockId: mock.id,
      mockNumber: mock.mockNumber,
      mockName: mock.name,
      mockDate: mock.date,
      isActive: mock.isActive,
      classId,
      className: mockClass.class.level,
      finalized: true as const,
      aggregate: aggregateResult.aggregate,
      core: aggregateResult.core,
      eligible: aggregateResult.eligible,
    };
  }

  private calculateStudentAggregate(
    studentId: string,
    mockId: string,
    classId: string,
    requiredSubjects: Array<{
      subjectId: string;
      category: 'CORE' | 'ELIGIBLE';
      subject: { name: string };
    }>,
    resultRows: Array<{ subjectId: string; grade: number | null }>,
  ) {
    const coreCount = requiredSubjects.filter(
      (e) => e.category === 'CORE',
    ).length;
    const eligibleCount = requiredSubjects.filter(
      (e) => e.category === 'ELIGIBLE',
    ).length;

    if (coreCount !== REQUIRED_CORE_COUNT) {
      throw new BadRequestException(
        `This class's Mock subject configuration has ${coreCount} CORE subject(s); exactly ${REQUIRED_CORE_COUNT} are required for a Mock Aggregate`,
      );
    }

    if (eligibleCount < MIN_ELIGIBLE_COUNT) {
      throw new BadRequestException(
        `This class's Mock subject configuration has ${eligibleCount} ELIGIBLE subject(s); at least ${MIN_ELIGIBLE_COUNT} are required for a Mock Aggregate`,
      );
    }

    const resultBySubjectId = new Map(resultRows.map((r) => [r.subjectId, r]));

    const subjects: MockAggregateSubjectInput[] = requiredSubjects.map(
      (required) => {
        const result = resultBySubjectId.get(required.subjectId);

        if (!result) {
          throw new InternalServerErrorException(
            `Missing Mock result for subject "${required.subject.name}" despite this Mock being finalized`,
          );
        }

        if (
          result.grade === null ||
          !Number.isInteger(result.grade) ||
          result.grade < 1 ||
          result.grade > 9
        ) {
          throw new InternalServerErrorException(
            `Mock result for subject "${required.subject.name}" has an invalid grade (${result.grade})`,
          );
        }

        return {
          subjectId: required.subjectId,
          subjectName: required.subject.name,
          category: required.category,
          grade: result.grade,
        };
      },
    );

    return calculateMockAggregate({ mockId, classId, studentId, subjects });
  }
}
