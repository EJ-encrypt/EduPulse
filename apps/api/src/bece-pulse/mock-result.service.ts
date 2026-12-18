import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { SubmitMockResultsDto } from './dto/submit-mock-results.dto';
import { UpdateMockResultDto } from './dto/update-mock-result.dto';
import { rawScoreToGrade } from './grading/mock-grading.util';

@Injectable()
export class MockResultService {
  constructor(private readonly prisma: PrismaService) {}

  async getRoster(
    teacherId: string,
    schoolId: string,
    mockId: string,
    classId: string,
    subjectId: string,
  ) {
    const mockClass = await this.assertTeacherCanAccess(
      teacherId,
      schoolId,
      mockId,
      classId,
      subjectId,
    );

    return this.buildRosterResponse(mockClass.id, mockId, classId, subjectId);
  }

  /**
   * Bulk class-roster submission. All students in the payload are validated
   * before anything is written; the whole payload is rejected together if
   * any entry is invalid, and every write happens inside one transaction —
   * a partially-invalid payload never partially lands.
   */
  async submitResults(
    teacherId: string,
    schoolId: string,
    mockId: string,
    classId: string,
    subjectId: string,
    dto: SubmitMockResultsDto,
  ) {
    const mockClass = await this.assertTeacherCanAccess(
      teacherId,
      schoolId,
      mockId,
      classId,
      subjectId,
      { requireActiveMock: true },
    );

    const completion = await this.prisma.mockClassCompletion.findUnique({
      where: {
        mockClassId: mockClass.id,
      },
    });

    if (completion) {
      throw new ForbiddenException(
        'This Mock has been finalized for this class; corrections must go through an Administrator',
      );
    }

    if (!dto.results || dto.results.length === 0) {
      throw new BadRequestException('No results submitted');
    }

    const studentIds = dto.results.map((entry) => entry.studentId);
    const uniqueStudentIds = new Set(studentIds);

    if (uniqueStudentIds.size !== studentIds.length) {
      throw new BadRequestException('Duplicate student in submission payload');
    }

    for (const entry of dto.results) {
      if (entry.maxScore <= 0) {
        throw new BadRequestException(
          `maxScore must be greater than 0 for student ${entry.studentId}`,
        );
      }

      if (entry.rawScore < 0) {
        throw new BadRequestException(
          `rawScore cannot be negative for student ${entry.studentId}`,
        );
      }

      if (entry.rawScore > entry.maxScore) {
        throw new BadRequestException(
          `rawScore cannot exceed maxScore for student ${entry.studentId}`,
        );
      }

      const student = await this.prisma.user.findFirst({
        where: {
          id: entry.studentId,
          schoolId,
          classId,
          role: 'STUDENT',
        },
      });

      if (!student) {
        throw new NotFoundException(
          `Student ${entry.studentId} was not found in this class`,
        );
      }
    }

    const existingResults = await this.prisma.mockResult.findMany({
      where: {
        mockId,
        subjectId,
        studentId: {
          in: studentIds,
        },
      },
    });

    const existingByStudentId = new Map(
      existingResults.map((result) => [result.studentId, result]),
    );

    for (const entry of dto.results) {
      const existing = existingByStudentId.get(entry.studentId);

      if (existing && existing.teacherId !== teacherId) {
        throw new ForbiddenException(
          `The result for student ${entry.studentId} was submitted by another teacher and cannot be overwritten`,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const entry of dto.results) {
        const grade = rawScoreToGrade(entry.rawScore, entry.maxScore);

        await tx.mockResult.upsert({
          where: {
            mockId_studentId_subjectId: {
              mockId,
              studentId: entry.studentId,
              subjectId,
            },
          },

          create: {
            mockId,
            studentId: entry.studentId,
            subjectId,
            classId,
            teacherId,
            rawScore: entry.rawScore,
            maxScore: entry.maxScore,
            grade,
          },

          update: {
            rawScore: entry.rawScore,
            maxScore: entry.maxScore,
            grade,
          },
        });
      }
    });

    await this.checkAndFinalizeCompletion(mockClass.id, mockId, classId);

    return this.buildRosterResponse(mockClass.id, mockId, classId, subjectId);
  }

  /**
   * Admin correction path. Available regardless of finalization state —
   * finalization only blocks teacher self-service edits (see
   * submitResults), never Admin. Preserves student/subject/class/mock/
   * teacher attribution; only rawScore/maxScore/grade may change.
   */
  async correctResult(
    schoolId: string,
    resultId: string,
    dto: UpdateMockResultDto,
  ) {
    const result = await this.prisma.mockResult.findFirst({
      where: {
        id: resultId,
        mock: {
          schoolId,
        },
      },
    });

    if (!result) {
      throw new NotFoundException('Mock result not found');
    }

    const rawScore =
      dto.rawScore !== undefined ? dto.rawScore : Number(result.rawScore);

    const maxScore =
      dto.maxScore !== undefined ? dto.maxScore : Number(result.maxScore);

    if (maxScore <= 0) {
      throw new BadRequestException('maxScore must be greater than 0');
    }

    if (rawScore < 0) {
      throw new BadRequestException('rawScore cannot be negative');
    }

    if (rawScore > maxScore) {
      throw new BadRequestException('rawScore cannot exceed maxScore');
    }

    const grade = rawScoreToGrade(rawScore, maxScore);

    return this.prisma.mockResult.update({
      where: {
        id: resultId,
      },
      data: {
        rawScore,
        maxScore,
        grade,
      },
    });
  }

  private async buildRosterResponse(
    mockClassId: string,
    mockId: string,
    classId: string,
    subjectId: string,
  ) {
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
      orderBy: {
        firstName: 'asc',
      },
    });

    const existingResults = await this.prisma.mockResult.findMany({
      where: {
        mockId,
        classId,
        subjectId,
      },
    });

    const resultByStudentId = new Map(
      existingResults.map((result) => [result.studentId, result]),
    );

    const completion = await this.prisma.mockClassCompletion.findUnique({
      where: {
        mockClassId,
      },
    });

    return {
      mockId,
      classId,
      subjectId,
      finalized: completion !== null,

      students: students.map((student) => {
        const existing = resultByStudentId.get(student.id);

        return {
          studentId: student.id,
          studentCode: student.studentId,
          name: `${student.firstName} ${student.lastName}`,

          existingResult: existing
            ? {
                rawScore: existing.rawScore,
                maxScore: existing.maxScore,
                grade: existing.grade,
                teacherId: existing.teacherId,
                submittedAt: existing.submittedAt,
              }
            : null,
        };
      }),
    };
  }

  /**
   * Validates every step listed in the Phase 2 diagnosis's authorization
   * checklist (Mock/Class/Subject school ownership, TeachingAssignment,
   * MockClass participation, and required-subject-set membership), all
   * derived server-side — never trusted from the client.
   */
  private async assertTeacherCanAccess(
    teacherId: string,
    schoolId: string,
    mockId: string,
    classId: string,
    subjectId: string,
    options: { requireActiveMock?: boolean } = {},
  ) {
    const mock = await this.prisma.mock.findFirst({
      where: {
        id: mockId,
        schoolId,
      },
    });

    if (!mock) {
      throw new NotFoundException('Mock not found');
    }

    // Inactive Mocks are read-only for Teachers: the roster may still be
    // viewed (requireActiveMock left false), but no result may be written.
    // Admin correction is a separate path and is never subject to this.
    if (options.requireActiveMock && !mock.isActive) {
      throw new ForbiddenException(
        'This Mock is inactive and cannot accept Teacher result changes',
      );
    }

    const schoolClass = await this.prisma.class.findFirst({
      where: {
        id: classId,
        schoolId,
      },
    });

    if (!schoolClass) {
      throw new NotFoundException('Class not found');
    }

    const subject = await this.prisma.subject.findFirst({
      where: {
        id: subjectId,
        schoolId,
      },
    });

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    const teachingAssignment = await this.prisma.teachingAssignment.findFirst({
      where: {
        teacherId,
        classId,
        subjectId,
      },
    });

    if (!teachingAssignment) {
      throw new ForbiddenException(
        'You are not assigned to teach this class and subject',
      );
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

    const requiredSubject =
      await this.prisma.mockClassRequiredSubject.findUnique({
        where: {
          mockClassId_subjectId: {
            mockClassId: mockClass.id,
            subjectId,
          },
        },
      });

    if (!requiredSubject) {
      throw new ForbiddenException(
        "This subject is not part of the required subject set for this class's Mock participation",
      );
    }

    return mockClass;
  }

  /**
   * Completion is derived, never manually toggled: required pairs come
   * from the frozen MockClassRequiredSubject snapshot × the class's current
   * student roster (see the Phase 2 diagnosis for why this roster rule is
   * the safest MVP option given that class-transfer does not currently
   * exist anywhere in this application). MockResult rows are scoped by
   * their own snapshot `classId`, so this can never count a result for a
   * student/subject outside this MockClass. Runs only after the results
   * transaction has already committed successfully.
   */
  private async checkAndFinalizeCompletion(
    mockClassId: string,
    mockId: string,
    classId: string,
  ) {
    const existingCompletion = await this.prisma.mockClassCompletion.findUnique(
      {
        where: {
          mockClassId,
        },
      },
    );

    if (existingCompletion) {
      return;
    }

    const requiredSubjects =
      await this.prisma.mockClassRequiredSubject.findMany({
        where: {
          mockClassId,
        },
      });

    const requiredSubjectIds = requiredSubjects.map((entry) => entry.subjectId);

    const studentCount = await this.prisma.user.count({
      where: {
        classId,
        role: 'STUDENT',
      },
    });

    const requiredPairs = requiredSubjectIds.length * studentCount;

    if (requiredPairs === 0) {
      return;
    }

    const resultCount = await this.prisma.mockResult.count({
      where: {
        mockId,
        classId,
        subjectId: {
          in: requiredSubjectIds,
        },
      },
    });

    if (resultCount !== requiredPairs) {
      return;
    }

    try {
      await this.prisma.mockClassCompletion.create({
        data: {
          mockClassId,
        },
      });
    } catch (error: unknown) {
      // A concurrent request may have created it first — @@unique on
      // mockClassId makes that harmless, not a real error.
      if ((error as { code?: string } | null)?.code !== 'P2002') {
        throw error;
      }
    }
  }
}
