import { Reflector } from '@nestjs/core';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { BeceSubjectConfigService } from './bece-subject-config.service';
import { BeceSubjectConfigController } from './bece-subject-config.controller';
import { RolesGuard } from '../auth/guards/roles.guard';

/**
 * Manual instantiation with hand-built mocks, matching the pattern already
 * established for the topic-performance and student topic-performance
 * suites in this repo — this project's `Test.createTestingModule({...})`
 * scaffolds fail when required providers are omitted (a pre-existing,
 * unrelated issue), so these tests avoid that pipeline entirely.
 */

function makeService(
  overrides: {
    classExists?: unknown;
    subjectExists?: unknown;
    classSubjectExists?: unknown;
    configs?: unknown[];
    classSubjects?: unknown[];
  } = {},
) {
  const txUpsert = jest.fn().mockResolvedValue(undefined);
  const txDeleteMany = jest.fn().mockResolvedValue(undefined);

  const prisma = {
    class: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          overrides.classExists !== undefined
            ? overrides.classExists
            : { id: 'class-1', schoolId: 'school-1' },
        ),
    },

    subject: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          overrides.subjectExists !== undefined
            ? overrides.subjectExists
            : { id: 'subject-1', schoolId: 'school-1', name: 'Mathematics' },
        ),
    },

    classSubject: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          overrides.classSubjectExists !== undefined
            ? overrides.classSubjectExists
            : { classId: 'class-1', subjectId: 'subject-1' },
        ),
      findMany: jest.fn().mockResolvedValue(overrides.classSubjects ?? []),
    },

    beceSubjectConfig: {
      findMany: jest.fn().mockResolvedValue(overrides.configs ?? []),
    },

    $transaction: jest.fn().mockImplementation(async (callback: any) =>
      callback({
        beceSubjectConfig: {
          deleteMany: txDeleteMany,
          upsert: txUpsert,
        },
      }),
    ),
  };

  const service = new BeceSubjectConfigService(prisma as any);

  return { service, prisma, txUpsert, txDeleteMany };
}

describe('BeceSubjectConfigService.setClassConfig', () => {
  it('Test 1: admin creates valid configuration for a class-subject pair', async () => {
    const { service, prisma, txUpsert } = makeService();

    await service.setClassConfig('school-1', 'class-1', {
      subjects: [{ subjectId: 'subject-1', category: 'CORE' }],
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(txUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          classId_subjectId: { classId: 'class-1', subjectId: 'subject-1' },
        },
        create: {
          classId: 'class-1',
          subjectId: 'subject-1',
          category: 'CORE',
        },
        update: { category: 'CORE' },
      }),
    );
  });

  it('Test 2: duplicate subjectId within one payload is rejected', async () => {
    const { service, prisma } = makeService();

    await expect(
      service.setClassConfig('school-1', 'class-1', {
        subjects: [
          { subjectId: 'subject-1', category: 'CORE' as any },
          { subjectId: 'subject-1', category: 'ELIGIBLE' as any },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test 3: a subject from another school is rejected', async () => {
    const { service, prisma } = makeService({ subjectExists: null });

    await expect(
      service.setClassConfig('school-1', 'class-1', {
        subjects: [
          { subjectId: 'subject-from-another-school', category: 'CORE' as any },
        ],
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test 4: a subject not assigned to the class via ClassSubject is rejected', async () => {
    const { service, prisma } = makeService({ classSubjectExists: null });

    await expect(
      service.setClassConfig('school-1', 'class-1', {
        subjects: [{ subjectId: 'subject-1', category: 'CORE' as any }],
      }),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('Test 6: admin cannot configure a class belonging to another school', async () => {
    const { service } = makeService({ classExists: null });

    await expect(
      service.setClassConfig('school-1', 'class-from-another-school', {
        subjects: [{ subjectId: 'subject-1', category: 'CORE' as any }],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('Test 7: CORE configuration is stored correctly', async () => {
    const { service, txUpsert } = makeService();

    await service.setClassConfig('school-1', 'class-1', {
      subjects: [{ subjectId: 'subject-1', category: 'CORE' }],
    });

    expect(txUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ category: 'CORE' }),
        update: { category: 'CORE' },
      }),
    );
  });

  it('Test 8: ELIGIBLE configuration is stored correctly', async () => {
    const { service, txUpsert } = makeService();

    await service.setClassConfig('school-1', 'class-1', {
      subjects: [{ subjectId: 'subject-1', category: 'ELIGIBLE' }],
    });

    expect(txUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ category: 'ELIGIBLE' }),
        update: { category: 'ELIGIBLE' },
      }),
    );
  });
});

describe('BeceSubjectConfigService.getClassConfig', () => {
  it('Test 9: class configuration can be retrieved, merging configured and unconfigured subjects', async () => {
    const { service } = makeService({
      classSubjects: [
        { subject: { id: 'subject-1', name: 'Mathematics' } },
        { subject: { id: 'subject-2', name: 'Computing' } },
      ],
      configs: [{ subjectId: 'subject-1', category: 'CORE' }],
    });

    const result = await service.getClassConfig('school-1', 'class-1');

    expect(result).toEqual({
      classId: 'class-1',
      subjects: [
        {
          subjectId: 'subject-1',
          subjectName: 'Mathematics',
          category: 'CORE',
        },
        { subjectId: 'subject-2', subjectName: 'Computing', category: null },
      ],
    });
  });

  it('a class belonging to another school cannot be read', async () => {
    const { service } = makeService({ classExists: null });

    await expect(
      service.getClassConfig('school-1', 'class-from-another-school'),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('Test 5: non-admin cannot create/update BECE subject configuration', () => {
  function canActivateAs(
    role: Role,
    handlerName: 'getClassConfig' | 'setClassConfig',
  ) {
    const guard = new RolesGuard(new Reflector());

    const controllerPrototype =
      BeceSubjectConfigController.prototype as unknown as Record<
        string,
        () => void
      >;

    const handler = controllerPrototype[handlerName];

    const context: any = {
      getHandler: () => handler,
      getClass: () => BeceSubjectConfigController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { role } }),
      }),
    };

    return guard.canActivate(context);
  }

  it('a TEACHER is denied on GET config', () => {
    expect(canActivateAs(Role.TEACHER, 'getClassConfig')).toBe(false);
  });

  it('a STUDENT is denied on PUT config', () => {
    expect(canActivateAs(Role.STUDENT, 'setClassConfig')).toBe(false);
  });

  it('a SCHOOL_ADMIN is allowed on both routes', () => {
    expect(canActivateAs(Role.SCHOOL_ADMIN, 'getClassConfig')).toBe(true);
    expect(canActivateAs(Role.SCHOOL_ADMIN, 'setClassConfig')).toBe(true);
  });
});
