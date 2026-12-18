import { TeachersController } from './teachers.controller';
import { TeachersService } from './teachers.service';
import { PerformanceService } from '../performance/performance.service';
import { fakeRequest } from '../auth/fake-request';

/**
 * Manual instantiation (not Test.createTestingModule) — same convention as
 * students.performance-intelligence.spec.ts, for the same reason: the
 * existing TestingModule scaffolds in this codebase omit required
 * providers.
 */

describe('TeachersController — Performance Intelligence routes', () => {
  function makeController(
    getClassPerformanceIntelligence: jest.Mock,
    getTeacherStudentPerformanceIntelligence: jest.Mock,
  ) {
    const teachersService = {} as unknown as TeachersService;
    const performanceService = {
      getClassPerformanceIntelligence,
      getTeacherStudentPerformanceIntelligence,
    } as unknown as PerformanceService;
    return new TeachersController(teachersService, performanceService);
  }

  it('getClassPerformanceIntelligence derives the teacher identity from the request, never a client parameter', async () => {
    const classServiceMock = jest.fn().mockResolvedValue({
      class: { classId: 'class-1', className: 'JHS 3A' },
    });
    const studentServiceMock = jest.fn();
    const controller = makeController(classServiceMock, studentServiceMock);

    const req = fakeRequest({ user: { id: 'teacher-1', role: 'TEACHER' } });

    const result = await controller.getClassPerformanceIntelligence(
      req,
      'class-1',
    );

    expect(classServiceMock).toHaveBeenCalledWith('teacher-1', 'class-1');
    expect(result).toEqual({
      class: { classId: 'class-1', className: 'JHS 3A' },
    });
  });

  it('getStudentPerformanceIntelligence passes through teacherId, classId, and studentId in that order', async () => {
    const classServiceMock = jest.fn();
    const studentServiceMock = jest
      .fn()
      .mockResolvedValue({ student: { studentId: 'student-1' } });
    const controller = makeController(classServiceMock, studentServiceMock);

    const req = fakeRequest({ user: { id: 'teacher-1', role: 'TEACHER' } });

    const result = await controller.getStudentPerformanceIntelligence(
      req,
      'class-1',
      'student-1',
    );

    expect(studentServiceMock).toHaveBeenCalledWith(
      'teacher-1',
      'class-1',
      'student-1',
    );
    expect(result).toEqual({ student: { studentId: 'student-1' } });
  });
});
