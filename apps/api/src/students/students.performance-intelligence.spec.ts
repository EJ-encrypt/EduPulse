import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';
import { fakeRequest } from '../auth/fake-request';

/**
 * Manual instantiation (not Test.createTestingModule) — same convention as
 * students.topic-performance.spec.ts, for the same reason: the existing
 * TestingModule scaffolds in this codebase omit required providers.
 */

describe('StudentsController.getPerformanceIntelligence', () => {
  function makeController(getPerformanceIntelligence: jest.Mock) {
    const studentsService = {
      getPerformanceIntelligence,
    } as unknown as StudentsService;
    return new StudentsController(studentsService);
  }

  const fakeResult = {
    overview: {
      assessedTopicCount: 1,
      strongCount: 1,
      proficientCount: 0,
      developingCount: 0,
      weakCount: 0,
      insufficientDataCount: 0,
    },
    subjects: [
      {
        subjectId: 'math',
        subjectName: 'Mathematics',
        performance: 90,
        classification: 'STRONG',
        evidenceStrength: 'HIGH',
        trend: 'IMPROVING',
        topics: [],
      },
    ],
    strongAreas: [],
    focusAreas: [],
  };

  it('derives the student identity from the authenticated request, never from a client parameter', async () => {
    const serviceMock = jest.fn().mockResolvedValue(fakeResult);
    const controller = makeController(serviceMock);

    const req = fakeRequest({ user: { id: 'student-1', role: 'STUDENT' } });

    const result = await controller.getPerformanceIntelligence(req);

    expect(serviceMock).toHaveBeenCalledWith('student-1');
    expect(result).toBe(fakeResult);
  });

  it('never receives a studentId from route params or query — only req.user.id', async () => {
    const serviceMock = jest.fn().mockResolvedValue(fakeResult);
    const controller = makeController(serviceMock);

    // A malicious/confused caller can't smuggle another student's id in —
    // the method signature accepts only @Req(), no @Param/@Query at all.
    expect(controller.getPerformanceIntelligence.length).toBe(1);

    await controller.getPerformanceIntelligence(
      fakeRequest({ user: { id: 'student-2', role: 'STUDENT' } }),
    );
    expect(serviceMock).toHaveBeenCalledWith('student-2');
  });
});
