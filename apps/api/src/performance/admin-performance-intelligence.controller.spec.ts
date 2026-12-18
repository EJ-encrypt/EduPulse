import { AdminPerformanceIntelligenceController } from './admin-performance-intelligence.controller';
import { PerformanceService } from './performance.service';
import { fakeRequest } from '../auth/fake-request';

/**
 * Manual instantiation (not Test.createTestingModule) — same convention as
 * the other Performance Intelligence controller specs in this codebase.
 */

describe('AdminPerformanceIntelligenceController', () => {
  function makeController(
    overrides: {
      getAdminSchoolPerformanceIntelligence?: jest.Mock;
      getAdminClassPerformanceIntelligence?: jest.Mock;
      getAdminStudentPerformanceIntelligence?: jest.Mock;
    } = {},
  ) {
    const performanceService = {
      getAdminSchoolPerformanceIntelligence:
        overrides.getAdminSchoolPerformanceIntelligence ?? jest.fn(),
      getAdminClassPerformanceIntelligence:
        overrides.getAdminClassPerformanceIntelligence ?? jest.fn(),
      getAdminStudentPerformanceIntelligence:
        overrides.getAdminStudentPerformanceIntelligence ?? jest.fn(),
    } as unknown as PerformanceService;
    return new AdminPerformanceIntelligenceController(performanceService);
  }

  it('getSchoolPerformanceIntelligence derives the school from req.user.schoolId, never a query/body parameter', async () => {
    const serviceMock = jest
      .fn()
      .mockResolvedValue({ school: { schoolId: 'school-1' } });
    const controller = makeController({
      getAdminSchoolPerformanceIntelligence: serviceMock,
    });

    // No schoolId parameter exists on the method signature at all — the
    // only thing it can possibly read is req.user.schoolId.
    const req = fakeRequest({
      user: { id: 'admin-1', role: 'SCHOOL_ADMIN', schoolId: 'school-1' },
    });

    const result = await controller.getSchoolPerformanceIntelligence(req);

    expect(serviceMock).toHaveBeenCalledWith('school-1');
    expect(result).toEqual({ school: { schoolId: 'school-1' } });
  });

  it('getClassPerformanceIntelligence passes schoolId (from JWT) and classId (from route) in that order', async () => {
    const serviceMock = jest
      .fn()
      .mockResolvedValue({ class: { classId: 'class-1' } });
    const controller = makeController({
      getAdminClassPerformanceIntelligence: serviceMock,
    });

    const req = fakeRequest({
      user: { id: 'admin-1', role: 'SCHOOL_ADMIN', schoolId: 'school-1' },
    });

    await controller.getClassPerformanceIntelligence(req, 'class-1');

    expect(serviceMock).toHaveBeenCalledWith('school-1', 'class-1');
  });

  it('getStudentPerformanceIntelligence passes schoolId (from JWT) and studentId (from route) in that order', async () => {
    const serviceMock = jest
      .fn()
      .mockResolvedValue({ student: { studentId: 'student-1' } });
    const controller = makeController({
      getAdminStudentPerformanceIntelligence: serviceMock,
    });

    const req = fakeRequest({
      user: { id: 'admin-1', role: 'SCHOOL_ADMIN', schoolId: 'school-1' },
    });

    await controller.getStudentPerformanceIntelligence(req, 'student-1');

    expect(serviceMock).toHaveBeenCalledWith('school-1', 'student-1');
  });
});
