import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';
import { fakeRequest } from '../auth/fake-request';

/**
 * These tests instantiate the controller/service directly with hand-built
 * mocks rather than going through Nest's TestingModule DI container. The
 * existing `*.spec.ts` scaffolds in this codebase that DO use
 * `Test.createTestingModule({ controllers: [X] })` fail because they omit
 * required providers (a pre-existing, unrelated issue) — manual
 * instantiation avoids that entirely and keeps these tests focused on the
 * new topic-performance endpoint.
 */

describe('StudentsController.getSubjectTopicPerformance', () => {
  function makeController(getSubjectTopicPerformance: jest.Mock) {
    const studentsService = {
      getSubjectTopicPerformance,
    } as unknown as StudentsService;

    return new StudentsController(studentsService);
  }

  const fakeResult = {
    subjectId: 'subject-1',
    subjectName: 'Mathematics',
    topics: [
      {
        topicId: 'topic-1',
        topicName: 'Algebra',
        topicIsActive: true,
        percentage: 66.67,
        marksEarned: 10,
        marksAvailable: 15,
        questionsAnswered: 5,
        quizzesIncluded: 2,
        classification: 'DEVELOPING',
        confidence: 'MODERATE',
      },
    ],
  };

  it('Test 1: authorized student receives their own topic performance', async () => {
    const serviceMock = jest.fn().mockResolvedValue(fakeResult);
    const controller = makeController(serviceMock);

    const req = fakeRequest({ user: { id: 'student-1', role: 'STUDENT' } });

    const result = await controller.getSubjectTopicPerformance(
      req,
      'subject-1',
    );

    expect(result).toBe(fakeResult);
    expect(serviceMock).toHaveBeenCalledWith('student-1', 'subject-1');
  });

  it('Test 2: student identity always comes from req.user.id, never from a request parameter', async () => {
    const serviceMock = jest.fn().mockResolvedValue(fakeResult);
    const controller = makeController(serviceMock);

    // No @Body()/@Param() exists for student identity on this handler at
    // all — the only way studentId reaches the service is req.user.id.
    const req = fakeRequest({
      user: { id: 'student-1', role: 'STUDENT' },
      body: { studentId: 'someone-elses-id' },
      params: { studentId: 'also-not-used' },
    });

    await controller.getSubjectTopicPerformance(req, 'subject-1');

    expect(serviceMock).toHaveBeenCalledWith('student-1', 'subject-1');
    expect(serviceMock).not.toHaveBeenCalledWith(
      'someone-elses-id',
      expect.anything(),
    );
  });

  it('Test 3: a subject the student cannot access propagates the authorization error', async () => {
    const serviceMock = jest
      .fn()
      .mockRejectedValue(
        new ForbiddenException('You are not registered for this subject'),
      );
    const controller = makeController(serviceMock);

    const req = fakeRequest({ user: { id: 'student-1', role: 'STUDENT' } });

    await expect(
      controller.getSubjectTopicPerformance(req, 'subject-not-mine'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('Test 4: no eligible topic evidence returns an empty topics array unchanged', async () => {
    const emptyResult = {
      subjectId: 'subject-1',
      subjectName: 'Mathematics',
      topics: [],
    };

    const serviceMock = jest.fn().mockResolvedValue(emptyResult);
    const controller = makeController(serviceMock);

    const req = fakeRequest({ user: { id: 'student-1', role: 'STUDENT' } });

    const result = await controller.getSubjectTopicPerformance(
      req,
      'subject-1',
    );

    expect(result.topics).toEqual([]);
  });

  it('Test 5: the controller delegates to StudentsService with (studentId, subjectId) and does not recompute anything', async () => {
    const serviceMock = jest.fn().mockResolvedValue(fakeResult);
    const controller = makeController(serviceMock);

    const req = fakeRequest({ user: { id: 'student-42', role: 'STUDENT' } });

    const result = await controller.getSubjectTopicPerformance(
      req,
      'subject-99',
    );

    expect(serviceMock).toHaveBeenCalledTimes(1);
    expect(serviceMock).toHaveBeenCalledWith('student-42', 'subject-99');
    expect(result).toBe(fakeResult); // returned as-is, no transformation
  });
});

describe('StudentsService.getSubjectTopicPerformance authorization', () => {
  function makeService(opts: {
    student: { classId: string | null } | null;
    classSubject: unknown;
  }) {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(opts.student),
      },
      classSubject: {
        findFirst: jest.fn().mockResolvedValue(opts.classSubject),
      },
    };

    const performanceService = {
      getStudentTopicPerformance: jest.fn().mockResolvedValue({
        subjectId: 'subject-1',
        subjectName: 'Mathematics',
        topics: [],
      }),
    };

    const service = new StudentsService(
      prisma as any,
      performanceService as any,
    );

    return { service, prisma, performanceService };
  }

  it('throws NotFoundException when the student has no class, and never calls PerformanceService', async () => {
    const { service, performanceService } = makeService({
      student: null,
      classSubject: null,
    });

    await expect(
      service.getSubjectTopicPerformance('student-1', 'subject-1'),
    ).rejects.toThrow(NotFoundException);

    expect(
      performanceService.getStudentTopicPerformance,
    ).not.toHaveBeenCalled();
  });

  it("throws ForbiddenException when the subject is not assigned to the student's class, and never calls PerformanceService", async () => {
    const { service, performanceService } = makeService({
      student: { classId: 'class-1' },
      classSubject: null,
    });

    await expect(
      service.getSubjectTopicPerformance(
        'student-1',
        'subject-from-another-school',
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(
      performanceService.getStudentTopicPerformance,
    ).not.toHaveBeenCalled();
  });

  it('delegates to PerformanceService.getStudentTopicPerformance once authorized', async () => {
    const { service, performanceService } = makeService({
      student: { classId: 'class-1' },
      classSubject: { id: 'class-subject-1' },
    });

    const result = await service.getSubjectTopicPerformance(
      'student-1',
      'subject-1',
    );

    expect(performanceService.getStudentTopicPerformance).toHaveBeenCalledWith(
      'student-1',
      'subject-1',
    );

    expect(result.topics).toEqual([]);
  });
});
