import { Reflector } from '@nestjs/core';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { MockService } from './mock.service';
import { MockController } from './mock.controller';
import { RolesGuard } from '../auth/guards/roles.guard';

function makeService(
  overrides: {
    duplicateMock?: unknown;
    existingMockClasses?: any[];
    classById?: Record<string, unknown>;
    beceConfigCountByClass?: Record<string, number>;
    beceConfigsByClass?: Record<string, unknown[]>;
    resultCountByClass?: Record<string, number>;
    completionByMockClassId?: Record<string, unknown>;
    mockInSchool?: unknown;
    mocksList?: any[];
  } = {},
) {
  const txDeleteMany = jest.fn().mockResolvedValue(undefined);
  const txMockClassDelete = jest.fn().mockResolvedValue(undefined);
  const txMockClassCreate = jest.fn().mockImplementation(({ data }: any) => ({
    id: `mockclass-${data.classId}`,
    ...data,
  }));
  const txRequiredSubjectCreateMany = jest.fn().mockResolvedValue(undefined);
  const txBeceConfigFindMany = jest
    .fn()
    .mockImplementation(
      ({ where }: any) => overrides.beceConfigsByClass?.[where.classId] ?? [],
    );

  const prisma = {
    mock: {
      findFirst: jest.fn().mockImplementation(({ where }: any) => {
        if ('mockNumber' in where) {
          return overrides.duplicateMock !== undefined
            ? overrides.duplicateMock
            : null;
        }
        return overrides.mockInSchool !== undefined
          ? overrides.mockInSchool
          : {
              id: 'mock-1',
              schoolId: 'school-1',
              mockNumber: 1,
              name: 'Mock 1',
            };
      }),
      create: jest
        .fn()
        .mockImplementation(({ data }: any) => ({ id: 'mock-1', ...data })),
      findMany: jest.fn().mockImplementation(() => overrides.mocksList ?? []),
      update: jest.fn().mockImplementation(({ where, data }: any) => ({
        id: where.id,
        schoolId: 'school-1',
        mockNumber: 1,
        name: 'Mock 1',
        ...data,
      })),
    },

    class: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }: any) =>
          overrides.classById?.[where.id] !== undefined
            ? overrides.classById[where.id]
            : { id: where.id, schoolId: 'school-1', level: 'JHS 3A' },
        ),
    },

    beceSubjectConfig: {
      count: jest
        .fn()
        .mockImplementation(
          ({ where }: any) =>
            overrides.beceConfigCountByClass?.[where.classId] ?? 1,
        ),
      findMany: txBeceConfigFindMany,
    },

    mockClass: {
      findMany: jest.fn().mockImplementation(() =>
        (overrides.existingMockClasses ?? []).map((mockClass: any) => ({
          class: { level: 'JHS 3A' },
          completion: null,
          requiredSubjects: [],
          ...mockClass,
        })),
      ),
    },

    user: {
      groupBy: jest.fn().mockResolvedValue([]),
    },

    teachingAssignment: {
      findMany: jest.fn().mockResolvedValue([]),
    },

    mockResult: {
      groupBy: jest.fn().mockResolvedValue([]),
      count: jest
        .fn()
        .mockImplementation(
          ({ where }: any) =>
            overrides.resultCountByClass?.[where.classId] ?? 0,
        ),
    },

    mockClassCompletion: {
      findUnique: jest
        .fn()
        .mockImplementation(
          ({ where }: any) =>
            overrides.completionByMockClassId?.[where.mockClassId] ?? null,
        ),
    },

    $transaction: jest.fn().mockImplementation((callback: any) =>
      callback({
        mockClassRequiredSubject: {
          deleteMany: txDeleteMany,
          createMany: txRequiredSubjectCreateMany,
        },
        mockClass: {
          delete: txMockClassDelete,
          create: txMockClassCreate,
        },
        beceSubjectConfig: {
          findMany: txBeceConfigFindMany,
        },
      }),
    ),
  };

  const service = new MockService(prisma as any);

  return {
    service,
    prisma,
    txDeleteMany,
    txMockClassDelete,
    txMockClassCreate,
    txRequiredSubjectCreateMany,
  };
}

describe('MockService.createMock', () => {
  it('Test: admin create succeeds', async () => {
    const { service, prisma } = makeService();

    const result = await service.createMock('school-1', {
      mockNumber: 1,
      name: 'Mock 1',
    });

    expect(prisma.mock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          schoolId: 'school-1',
          mockNumber: 1,
          name: 'Mock 1',
        }),
      }),
    );

    expect(result).toBeDefined();
  });

  it('Test: duplicate mockNumber within a school is rejected', async () => {
    const { service, prisma } = makeService({
      duplicateMock: {
        id: 'existing-mock',
        schoolId: 'school-1',
        mockNumber: 1,
      },
    });

    await expect(
      service.createMock('school-1', { mockNumber: 1, name: 'Mock 1 (again)' }),
    ).rejects.toThrow(ConflictException);

    expect(prisma.mock.create).not.toHaveBeenCalled();
  });
});

describe('MockService list/detail scoping', () => {
  it('Test: getMocks scopes by schoolId', async () => {
    const { service, prisma } = makeService();

    await service.getMocks('school-1');

    expect(prisma.mock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { schoolId: 'school-1' } }),
    );
  });

  it('Test: getMocks preserves mockNumber ascending ordering', async () => {
    const { service, prisma } = makeService();

    await service.getMocks('school-1');

    expect(prisma.mock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { mockNumber: 'asc' } }),
    );
  });

  it('Test: getMocks returns participatingClassCount derived from the Prisma _count relation', async () => {
    const { service } = makeService({
      mocksList: [
        {
          id: 'mock-1',
          mockNumber: 1,
          name: 'Mock 1',
          date: null,
          isActive: true,
          _count: { classes: 3 },
        },
        {
          id: 'mock-2',
          mockNumber: 2,
          name: 'Mock 2',
          date: null,
          isActive: false,
          _count: { classes: 1 },
        },
      ],
    });

    const result = await service.getMocks('school-1');

    expect(result).toEqual([
      {
        id: 'mock-1',
        mockNumber: 1,
        name: 'Mock 1',
        date: null,
        isActive: true,
        participatingClassCount: 3,
      },
      {
        id: 'mock-2',
        mockNumber: 2,
        name: 'Mock 2',
        date: null,
        isActive: false,
        participatingClassCount: 1,
      },
    ]);
  });

  it('Test: a Mock with zero participating classes returns participatingClassCount 0, not undefined', async () => {
    const { service } = makeService({
      mocksList: [
        {
          id: 'mock-1',
          mockNumber: 1,
          name: 'Mock 1',
          date: null,
          isActive: true,
          _count: { classes: 0 },
        },
      ],
    });

    const result = await service.getMocks('school-1');

    expect(result[0].participatingClassCount).toBe(0);
  });

  it('Test: the public response never leaks the Prisma _count field itself', async () => {
    const { service } = makeService({
      mocksList: [
        {
          id: 'mock-1',
          mockNumber: 1,
          name: 'Mock 1',
          date: null,
          isActive: true,
          _count: { classes: 2 },
        },
      ],
    });

    const result = await service.getMocks('school-1');

    expect(result[0]).not.toHaveProperty('_count');
    expect(Object.keys(result[0]).sort()).toEqual(
      [
        'date',
        'id',
        'isActive',
        'mockNumber',
        'name',
        'participatingClassCount',
      ].sort(),
    );
  });

  it('Test: multiple Mocks each get their own independent count, not a shared/summed value', async () => {
    const { service } = makeService({
      mocksList: [
        {
          id: 'mock-1',
          mockNumber: 1,
          name: 'Mock 1',
          date: null,
          isActive: true,
          _count: { classes: 5 },
        },
        {
          id: 'mock-2',
          mockNumber: 2,
          name: 'Mock 2',
          date: null,
          isActive: true,
          _count: { classes: 2 },
        },
        {
          id: 'mock-3',
          mockNumber: 3,
          name: 'Mock 3',
          date: null,
          isActive: true,
          _count: { classes: 0 },
        },
      ],
    });

    const result = await service.getMocks('school-1');

    expect(result.map((mock) => mock.participatingClassCount)).toEqual([
      5, 2, 0,
    ]);
  });

  it('Test: a Mock belonging to another school cannot be read', async () => {
    const { service } = makeService({ mockInSchool: null });

    await expect(
      service.getMockDetail('school-1', 'mock-from-another-school'),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('MockService.setMockClasses', () => {
  it('Test: valid participation succeeds and freezes the required-subject snapshot', async () => {
    const { service, txMockClassCreate, txRequiredSubjectCreateMany } =
      makeService({
        beceConfigsByClass: {
          'class-1': [
            { subjectId: 'subject-math', category: 'CORE' },
            { subjectId: 'subject-computing', category: 'ELIGIBLE' },
          ],
        },
      });

    await service.setMockClasses('school-1', 'mock-1', {
      classIds: ['class-1'],
    });

    expect(txMockClassCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { mockId: 'mock-1', classId: 'class-1' },
      }),
    );

    expect(txRequiredSubjectCreateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          {
            mockClassId: 'mockclass-class-1',
            subjectId: 'subject-math',
            category: 'CORE',
          },
          {
            mockClassId: 'mockclass-class-1',
            subjectId: 'subject-computing',
            category: 'ELIGIBLE',
          },
        ],
      }),
    );
  });

  it('Test: a class from another school is rejected', async () => {
    const { service, prisma } = makeService({
      classById: { 'class-from-another-school': null },
    });

    await expect(
      service.setMockClasses('school-1', 'mock-1', {
        classIds: ['class-from-another-school'],
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test: a class with no BECE subject configuration is rejected', async () => {
    const { service, prisma } = makeService({
      beceConfigCountByClass: { 'class-unconfigured': 0 },
    });

    await expect(
      service.setMockClasses('school-1', 'mock-1', {
        classIds: ['class-unconfigured'],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test: duplicate class in the participation payload is rejected', async () => {
    const { service, prisma } = makeService();

    await expect(
      service.setMockClasses('school-1', 'mock-1', {
        classIds: ['class-1', 'class-1'],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test: removing untouched participation (no results, no completion) works', async () => {
    const { service, txDeleteMany, txMockClassDelete } = makeService({
      existingMockClasses: [
        { id: 'mockclass-1', mockId: 'mock-1', classId: 'class-old' },
      ],
      resultCountByClass: { 'class-old': 0 },
    });

    await service.setMockClasses('school-1', 'mock-1', { classIds: [] });

    expect(txDeleteMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { mockClassId: 'mockclass-1' } }),
    );

    expect(txMockClassDelete).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'mockclass-1' } }),
    );
  });

  it('Test: removing a class with historical results is rejected', async () => {
    const { service, prisma } = makeService({
      existingMockClasses: [
        { id: 'mockclass-1', mockId: 'mock-1', classId: 'class-old' },
      ],
      resultCountByClass: { 'class-old': 5 },
    });

    await expect(
      service.setMockClasses('school-1', 'mock-1', { classIds: [] }),
    ).rejects.toThrow(ConflictException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test: removing a class with a finalized completion is rejected', async () => {
    const { service, prisma } = makeService({
      existingMockClasses: [
        { id: 'mockclass-1', mockId: 'mock-1', classId: 'class-old' },
      ],
      resultCountByClass: { 'class-old': 0 },
      completionByMockClassId: { 'mockclass-1': { id: 'completion-1' } },
    });

    await expect(
      service.setMockClasses('school-1', 'mock-1', { classIds: [] }),
    ).rejects.toThrow(ConflictException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test: re-submitting an already-participating class does not re-snapshot its required subjects', async () => {
    const { service, txRequiredSubjectCreateMany, txMockClassCreate } =
      makeService({
        existingMockClasses: [
          { id: 'mockclass-1', mockId: 'mock-1', classId: 'class-1' },
        ],
      });

    await service.setMockClasses('school-1', 'mock-1', {
      classIds: ['class-1'],
    });

    expect(txMockClassCreate).not.toHaveBeenCalled();
    expect(txRequiredSubjectCreateMany).not.toHaveBeenCalled();
  });
});

describe('MockService.setMockActive', () => {
  it('Test: admin can deactivate a Mock', async () => {
    const { service, prisma } = makeService();

    const result = await service.setMockActive('school-1', 'mock-1', {
      isActive: false,
    });

    expect(prisma.mock.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'mock-1' },
        data: { isActive: false },
      }),
    );

    expect(result.isActive).toBe(false);
  });

  it('Test: admin can reactivate a Mock', async () => {
    const { service, prisma } = makeService();

    await service.setMockActive('school-1', 'mock-1', { isActive: true });

    expect(prisma.mock.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'mock-1' },
        data: { isActive: true },
      }),
    );
  });

  it('Test: a Mock belonging to another school cannot have its status changed', async () => {
    const { service, prisma } = makeService({ mockInSchool: null });

    await expect(
      service.setMockActive('school-1', 'mock-from-another-school', {
        isActive: false,
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.mock.update).not.toHaveBeenCalled();
  });
});

describe('Role authorization on Mock endpoints', () => {
  function canActivateAs(
    role: Role,
    handlerName:
      | 'createMock'
      | 'getMocks'
      | 'getMockDetail'
      | 'setMockClasses'
      | 'setMockActive',
  ) {
    const guard = new RolesGuard(new Reflector());

    const controllerPrototype = MockController.prototype as unknown as Record<
      string,
      () => void
    >;

    const handler = controllerPrototype[handlerName];

    const context: any = {
      getHandler: () => handler,
      getClass: () => MockController,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    };

    return guard.canActivate(context);
  }

  it('a TEACHER cannot create a Mock', () => {
    expect(canActivateAs(Role.TEACHER, 'createMock')).toBe(false);
  });

  it('a STUDENT cannot set Mock class participation', () => {
    expect(canActivateAs(Role.STUDENT, 'setMockClasses')).toBe(false);
  });

  it("a TEACHER cannot change a Mock's active status", () => {
    expect(canActivateAs(Role.TEACHER, 'setMockActive')).toBe(false);
  });

  it('a SCHOOL_ADMIN is allowed on every Mock route', () => {
    expect(canActivateAs(Role.SCHOOL_ADMIN, 'createMock')).toBe(true);
    expect(canActivateAs(Role.SCHOOL_ADMIN, 'getMocks')).toBe(true);
    expect(canActivateAs(Role.SCHOOL_ADMIN, 'getMockDetail')).toBe(true);
    expect(canActivateAs(Role.SCHOOL_ADMIN, 'setMockClasses')).toBe(true);
    expect(canActivateAs(Role.SCHOOL_ADMIN, 'setMockActive')).toBe(true);
  });
});
