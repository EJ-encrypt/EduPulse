import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
export class TeacherMockResultsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Class-level, post-completion Mock results for Teachers: every
   * participating student's Mock Aggregate + full Core/Eligible grade
   * breakdown, calculated once per student in memory from a handful of
   * bulk-fetched queries — never one aggregate-service call per student.
   *
   * Category/subject-set data comes exclusively from the frozen
   * MockClassRequiredSubject snapshot (never live BeceSubjectConfig).
   * Reuses the same pure calculateMockAggregate utility the per-student
   * aggregate endpoint uses — the 4-Core-plus-best-2-Eligible algorithm
   * lives in exactly one place.
   */
  async getClassResults(
    // null when a school admin asks: admins see every class in their school.
    teacherId: string | null,
    schoolId: string,
    classId: string,
    mockId: string,
  ) {
    const schoolClass = await this.prisma.class.findFirst({
      where: {
        id: classId,
        schoolId,
      },
    });

    if (!schoolClass) {
      throw new NotFoundException('Class not found');
    }

    const mock = await this.prisma.mock.findFirst({
      where: {
        id: mockId,
        schoolId,
      },
    });

    if (!mock) {
      throw new NotFoundException('Mock not found');
    }

    const mockClass = await this.prisma.mockClass.findUnique({
      where: {
        mockId_classId: {
          mockId,
          classId,
        },
      },
    });

    if (!mockClass) {
      throw new NotFoundException(
        'This class is not participating in this Mock',
      );
    }

    // Authorization comes before the completion/business-state check, so
    // an unassigned teacher never learns whether a Mock is complete.
    if (teacherId !== null) {
      const teachingAssignment = await this.prisma.teachingAssignment.findFirst(
        {
          where: {
            teacherId,
            classId,
          },
        },
      );

      if (!teachingAssignment) {
        throw new ForbiddenException(
          'You are not assigned to teach this class',
        );
      }
    }

    const completion = await this.prisma.mockClassCompletion.findUnique({
      where: {
        mockClassId: mockClass.id,
      },
    });

    if (!completion) {
      throw new ConflictException(
        'This Mock has not yet been finalized for this class; results are not available until every required subject has been submitted for the whole class',
      );
    }

    const requiredSubjects =
      await this.prisma.mockClassRequiredSubject.findMany({
        where: {
          mockClassId: mockClass.id,
        },
        include: {
          subject: true,
        },
      });

    const coreCount = requiredSubjects.filter(
      (entry) => entry.category === 'CORE',
    ).length;
    const eligibleCount = requiredSubjects.filter(
      (entry) => entry.category === 'ELIGIBLE',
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

    const students = await this.prisma.user.findMany({
      where: {
        classId,
        role: 'STUDENT',
      },
      select: {
        id: true,
        studentId: true,
        firstName: true,
        lastName: true,
      },
    });

    if (students.length === 0) {
      throw new InternalServerErrorException(
        'This class has been marked complete for this Mock but has no students on its current roster — this indicates a data-integrity problem',
      );
    }

    const results = await this.prisma.mockResult.findMany({
      where: {
        mockId,
        classId,
      },
    });

    const requiredSubjectIds = new Set(
      requiredSubjects.map((entry) => entry.subjectId),
    );

    const resultsByStudentId = new Map<string, typeof results>();

    for (const result of results) {
      if (!requiredSubjectIds.has(result.subjectId)) {
        throw new InternalServerErrorException(
          `A Mock result exists for subject ${result.subjectId}, which is not part of this class's frozen Mock subject set`,
        );
      }

      const existing = resultsByStudentId.get(result.studentId) ?? [];
      existing.push(result);
      resultsByStudentId.set(result.studentId, existing);
    }

    const studentResults = students.map((student) => {
      const studentResultRows = resultsByStudentId.get(student.id) ?? [];
      const resultBySubjectId = new Map(
        studentResultRows.map((result) => [result.subjectId, result]),
      );

      const subjects: MockAggregateSubjectInput[] = requiredSubjects.map(
        (required) => {
          const result = resultBySubjectId.get(required.subjectId);

          if (!result) {
            throw new InternalServerErrorException(
              `Missing Mock result for student ${student.id}, subject "${required.subject.name}", despite this class's Mock being finalized`,
            );
          }

          if (
            result.grade === null ||
            !Number.isInteger(result.grade) ||
            result.grade < 1 ||
            result.grade > 9
          ) {
            throw new InternalServerErrorException(
              `Mock result for student ${student.id}, subject "${required.subject.name}" has an invalid grade (${result.grade})`,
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

      const aggregateResult = calculateMockAggregate({
        mockId,
        classId,
        studentId: student.id,
        subjects,
      });

      // Admins also get each result's id and raw score so they can correct
      // a grade. Teachers never see other subjects' raw scores.
      const withScores = <T extends { subjectId: string }>(entry: T) => {
        if (teacherId !== null) return entry;
        const result = resultBySubjectId.get(entry.subjectId)!;
        return {
          ...entry,
          resultId: result.id,
          rawScore: Number(result.rawScore),
          maxScore: Number(result.maxScore),
        };
      };

      return {
        studentId: student.id,
        studentCode: student.studentId,
        name: `${student.firstName} ${student.lastName}`,
        aggregate: aggregateResult.aggregate,
        core: aggregateResult.core.map(withScores),
        eligible: aggregateResult.eligible.map(withScores),
      };
    });

    // Lower aggregate is better -> ascending. Ties broken deterministically
    // by name only; this carries no academic significance.
    studentResults.sort((a, b) => {
      if (a.aggregate !== b.aggregate) {
        return a.aggregate - b.aggregate;
      }
      return a.name.localeCompare(b.name);
    });

    return {
      mockId: mock.id,
      mockNumber: mock.mockNumber,
      mockName: mock.name,
      mockDate: mock.date,
      isActive: mock.isActive,

      classId: schoolClass.id,
      className: schoolClass.level,

      finalized: true as const,

      students: studentResults,
    };
  }
}
