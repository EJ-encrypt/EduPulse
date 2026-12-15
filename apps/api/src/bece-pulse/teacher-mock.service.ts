import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TeacherMockService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Teacher-facing Mock discovery for one class: every Mock the class
   * participates in (active and inactive — inactive Mocks stay visible,
   * just read-only, per the established rule), which of the teacher's OWN
   * subjects are actually part of that Mock's frozen required-subject set
   * (never "every subject the teacher teaches" — TeachingAssignment alone
   * is not sufficient, it must intersect MockClassRequiredSubject), and
   * count-only completion progress for every required subject so a
   * teacher can see the rest of the class's Mock progressing without ever
   * seeing another teacher's raw scores or grades.
   */
  async getTeacherClassMocks(
    teacherId: string,
    schoolId: string,
    classId: string,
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

    const assignments = await this.prisma.teachingAssignment.findMany({
      where: {
        teacherId,
        classId,
      },
      select: {
        subjectId: true,
      },
    });

    if (assignments.length === 0) {
      throw new ForbiddenException(
        'You are not assigned to teach this class',
      );
    }

    const teacherSubjectIds = new Set(
      assignments.map((assignment) => assignment.subjectId),
    );

    const mockClasses = await this.prisma.mockClass.findMany({
      where: {
        classId,
        mock: {
          schoolId,
        },
      },
      include: {
        mock: true,
        completion: true,
        requiredSubjects: {
          include: {
            subject: true,
          },
        },
      },
    });

    if (mockClasses.length === 0) {
      return {
        classId,
        className: schoolClass.level,
        mocks: [],
      };
    }

    const mockIds = mockClasses.map((mockClass) => mockClass.mockId);

    const totalStudents = await this.prisma.user.count({
      where: {
        classId,
        role: 'STUDENT',
      },
    });

    const results = await this.prisma.mockResult.findMany({
      where: {
        mockId: {
          in: mockIds,
        },
        classId,
      },
      select: {
        mockId: true,
        subjectId: true,
      },
    });

    const submittedCountByKey = new Map<string, number>();

    for (const result of results) {
      const key = `${result.mockId}::${result.subjectId}`;
      submittedCountByKey.set(key, (submittedCountByKey.get(key) ?? 0) + 1);
    }

    const mocks = mockClasses.map((mockClass) => {

      const mySubjects = mockClass.requiredSubjects
        .filter((entry) => teacherSubjectIds.has(entry.subjectId))
        .map((entry) => ({
          subjectId: entry.subjectId,
          subjectName: entry.subject.name,
        }));

      const subjectCompletion = mockClass.requiredSubjects.map((entry) => ({
        subjectId: entry.subjectId,
        subjectName: entry.subject.name,
        category: entry.category,
        submittedCount:
          submittedCountByKey.get(`${mockClass.mockId}::${entry.subjectId}`) ?? 0,
        totalStudents,
      }));

      return {
        mockId: mockClass.mockId,
        mockNumber: mockClass.mock.mockNumber,
        name: mockClass.mock.name,
        date: mockClass.mock.date,
        isActive: mockClass.mock.isActive,
        finalized: mockClass.completion !== null,
        mySubjects,
        subjectCompletion,
      };

    });

    mocks.sort((a, b) => a.mockNumber - b.mockNumber);

    return {
      classId,
      className: schoolClass.level,
      mocks,
    };

  }

}
