import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateMockDto } from './dto/create-mock.dto';
import { SetMockClassesDto } from './dto/set-mock-classes.dto';
import { UpdateMockStatusDto } from './dto/update-mock-status.dto';

@Injectable()
export class MockService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createMock(
    schoolId: string,
    dto: CreateMockDto,
  ) {

    const existing = await this.prisma.mock.findFirst({
      where: {
        schoolId,
        mockNumber: dto.mockNumber,
      },
    });

    if (existing) {
      throw new ConflictException(
        'A Mock with this number already exists for this school',
      );
    }

    return this.prisma.mock.create({
      data: {
        schoolId,
        mockNumber: dto.mockNumber,
        name: dto.name,
        date: dto.date ? new Date(dto.date) : null,
      },
    });

  }

  async getMocks(
    schoolId: string,
  ) {

    const mocks = await this.prisma.mock.findMany({
      where: {
        schoolId,
      },
      orderBy: {
        mockNumber: 'asc',
      },
      include: {
        _count: {
          select: {
            classes: true,
          },
        },
      },
    });

    return mocks.map((mock) => ({
      id: mock.id,
      mockNumber: mock.mockNumber,
      name: mock.name,
      date: mock.date,
      isActive: mock.isActive,
      participatingClassCount: mock._count.classes,
    }));

  }

  async getMockDetail(
    schoolId: string,
    mockId: string,
  ) {

    const mock = await this.assertMockInSchool(schoolId, mockId);

    const mockClasses = await this.prisma.mockClass.findMany({
      where: {
        mockId,
      },
      include: {
        class: true,
        completion: true,
        requiredSubjects: {
          include: {
            subject: true,
          },
        },
      },
    });

    // Score-entry progress for the head teacher: how many students have a
    // result in each required subject, and who teaches it. Counts only.
    const classIds = mockClasses.map((mockClass) => mockClass.classId);
    const studentCountByClass = new Map<string, number>();
    const enteredByKey = new Map<string, number>();
    const teachersByKey = new Map<string, string[]>();

    if (classIds.length > 0) {

      const [studentCounts, resultCounts, assignments] = await Promise.all([
        this.prisma.user.groupBy({
          by: ['classId'],
          where: { classId: { in: classIds }, role: 'STUDENT' },
          _count: { _all: true },
        }),
        this.prisma.mockResult.groupBy({
          by: ['classId', 'subjectId'],
          where: { mockId, classId: { in: classIds } },
          _count: { _all: true },
        }),
        this.prisma.teachingAssignment.findMany({
          where: { classId: { in: classIds } },
          select: {
            classId: true,
            subjectId: true,
            teacher: { select: { firstName: true, lastName: true } },
          },
        }),
      ]);

      for (const row of studentCounts) {
        if (row.classId) studentCountByClass.set(row.classId, row._count._all);
      }
      for (const row of resultCounts) {
        enteredByKey.set(`${row.classId}::${row.subjectId}`, row._count._all);
      }
      for (const row of assignments) {
        const key = `${row.classId}::${row.subjectId}`;
        const list = teachersByKey.get(key) ?? [];
        list.push(`${row.teacher.firstName} ${row.teacher.lastName}`);
        teachersByKey.set(key, list);
      }

    }

    return {

      id: mock.id,
      mockNumber: mock.mockNumber,
      name: mock.name,
      date: mock.date,
      isActive: mock.isActive,

      classes: mockClasses
        .map((mockClass) => {

          const totalStudents = studentCountByClass.get(mockClass.classId) ?? 0;

          return {

            classId: mockClass.classId,
            className: mockClass.class.level,
            finalized: mockClass.completion !== null,
            totalStudents,

            requiredSubjects: mockClass.requiredSubjects
              .map((entry) => {
                const key = `${mockClass.classId}::${entry.subjectId}`;
                return {
                  subjectId: entry.subjectId,
                  subjectName: entry.subject.name,
                  category: entry.category,
                  submittedCount: enteredByKey.get(key) ?? 0,
                  totalStudents,
                  teachers: teachersByKey.get(key) ?? [],
                };
              })
              .sort((a, b) =>
                a.category === b.category
                  ? a.subjectName.localeCompare(b.subjectName)
                  : a.category === 'CORE' ? -1 : 1,
              ),

          };

        })
        .sort((a, b) => a.className.localeCompare(b.className)),

    };

  }

  /**
   * Full-replace ("set") semantics, mirroring Phase 1's BeceSubjectConfig
   * endpoint: the submitted classIds become the Mock's entire participation
   * set. A newly-added class has its required-subject set frozen from the
   * class's current BeceSubjectConfig at this moment (see section 4 of the
   * Phase 2 diagnosis) — later BeceSubjectConfig changes never retroactively
   * alter an already-frozen MockClassRequiredSubject snapshot. A class with
   * existing MockResult rows or a MockClassCompletion can never be removed.
   */
  async setMockClasses(
    schoolId: string,
    mockId: string,
    dto: SetMockClassesDto,
  ) {

    await this.assertMockInSchool(schoolId, mockId);

    const classIds = dto.classIds;
    const uniqueClassIds = new Set(classIds);

    if (uniqueClassIds.size !== classIds.length) {
      throw new BadRequestException(
        'Duplicate class in participation payload',
      );
    }

    const existingMockClasses = await this.prisma.mockClass.findMany({
      where: {
        mockId,
      },
    });

    const existingClassIds = new Set(
      existingMockClasses.map((mockClass) => mockClass.classId),
    );

    const toAdd = classIds.filter(
      (classId) => !existingClassIds.has(classId),
    );

    const toRemove = existingMockClasses.filter(
      (mockClass) => !uniqueClassIds.has(mockClass.classId),
    );

    for (const classId of toAdd) {

      const schoolClass = await this.prisma.class.findFirst({
        where: {
          id: classId,
          schoolId,
        },
      });

      if (!schoolClass) {
        throw new NotFoundException('Class not found');
      }

      const configCount = await this.prisma.beceSubjectConfig.count({
        where: {
          classId,
        },
      });

      if (configCount === 0) {
        throw new BadRequestException(
          `Class "${schoolClass.level}" has no BECE subject configuration and cannot join a Mock`,
        );
      }

    }

    for (const mockClass of toRemove) {

      const resultCount = await this.prisma.mockResult.count({
        where: {
          mockId,
          classId: mockClass.classId,
        },
      });

      const completion = await this.prisma.mockClassCompletion.findUnique({
        where: {
          mockClassId: mockClass.id,
        },
      });

      if (resultCount > 0 || completion) {
        throw new ConflictException(
          'Cannot remove a class that already has Mock results or a finalized completion for this Mock',
        );
      }

    }

    await this.prisma.$transaction(async (tx) => {

      for (const mockClass of toRemove) {

        await tx.mockClassRequiredSubject.deleteMany({
          where: {
            mockClassId: mockClass.id,
          },
        });

        await tx.mockClass.delete({
          where: {
            id: mockClass.id,
          },
        });

      }

      for (const classId of toAdd) {

        const createdMockClass = await tx.mockClass.create({
          data: {
            mockId,
            classId,
          },
        });

        const configs = await tx.beceSubjectConfig.findMany({
          where: {
            classId,
          },
        });

        await tx.mockClassRequiredSubject.createMany({
          data: configs.map((config) => ({
            mockClassId: createdMockClass.id,
            subjectId: config.subjectId,
            category: config.category,
          })),
        });

      }

    });

    return this.getMockDetail(schoolId, mockId);

  }

  /**
   * Toggles Mock.isActive. This is a plain status flag, not a lifecycle
   * state machine — no restriction on when it may be flipped, and flipping
   * it does not touch MockClass/MockClassRequiredSubject/MockResult in any
   * way (an inactive Mock's historical data is left completely intact).
   */
  async setMockActive(
    schoolId: string,
    mockId: string,
    dto: UpdateMockStatusDto,
  ) {

    await this.assertMockInSchool(schoolId, mockId);

    return this.prisma.mock.update({
      where: {
        id: mockId,
      },
      data: {
        isActive: dto.isActive,
      },
    });

  }

  private async assertMockInSchool(
    schoolId: string,
    mockId: string,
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

    return mock;

  }

}
