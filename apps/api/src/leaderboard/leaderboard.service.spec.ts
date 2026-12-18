import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';

import { LeaderboardService } from './leaderboard.service';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

const user = (
  overrides: Partial<AuthenticatedUser> = {},
): AuthenticatedUser => ({
  id: 's1',
  schoolId: 'school-1',
  email: null,
  role: Role.STUDENT,
  firstName: 'Ama',
  lastName: 'Mensah',
  ...overrides,
});

const attempt = (
  quizId: string,
  score: number,
  totalMarks = 10,
  minute = 0,
) => ({
  quizId,
  score,
  totalMarks,
  submittedAt: new Date(2026, 0, 1, 9, minute),
});

function makeService(students: unknown[]) {
  const prisma = {
    class: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ schoolId: 'school-1', level: 'JHS 3' }),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue({ classId: 'class-1' }),
      findMany: jest.fn().mockResolvedValue(students),
    },
    quiz: { count: jest.fn().mockResolvedValue(3) },
    teachingAssignment: { findFirst: jest.fn() },
  };
  return { service: new LeaderboardService(prisma as any), prisma };
}

const CLASS = [
  {
    id: 's1',
    studentId: 'SSA001',
    firstName: 'Ama',
    lastName: 'Mensah',
    quizAttempts: [attempt('q1', 8), attempt('q2', 6)],
  },
  {
    id: 's2',
    studentId: 'SSA002',
    firstName: 'Kofi',
    lastName: 'Boateng',
    quizAttempts: [attempt('q1', 9)],
  },
  {
    id: 's3',
    studentId: 'SSA003',
    firstName: 'Esi',
    lastName: 'Owusu',
    quizAttempts: [attempt('q1', 7)],
  },
  {
    id: 's4',
    studentId: 'SSA004',
    firstName: 'Yaw',
    lastName: 'Darko',
    quizAttempts: [],
  },
];

describe('LeaderboardService', () => {
  it('ranks by average quiz score, sharing positions on ties and listing non-takers last', async () => {
    const { service } = makeService(CLASS);

    const board = await service.getClassLeaderboard(user(), 'class-1');

    expect(board.className).toBe('JHS 3');
    expect(board.quizzesCounted).toBe(3);
    expect(
      board.entries.map((e) => [e.position, e.name, e.averagePercent]),
    ).toEqual([
      [1, 'Kofi Boateng', 90],
      [2, 'Ama Mensah', 70],
      [2, 'Esi Owusu', 70],
      [null, 'Yaw Darko', null],
    ]);
    expect(board.entries.find((e) => e.isYou)?.name).toBe('Ama Mensah');
  });

  it('counts only the latest submission of a quiz', async () => {
    const { service } = makeService([
      {
        id: 's1',
        studentId: 'SSA001',
        firstName: 'Ama',
        lastName: 'Mensah',
        quizAttempts: [attempt('q1', 2, 10, 0), attempt('q1', 10, 10, 5)],
      },
    ]);

    const board = await service.getClassLeaderboard(user(), 'class-1');

    expect(board.entries[0]).toEqual(
      expect.objectContaining({ averagePercent: 100, quizzesTaken: 1 }),
    );
  });

  it('only reads leaderboard quizzes that are published and fully marked', async () => {
    const { service, prisma } = makeService(CLASS);

    await service.getClassLeaderboard(user(), 'class-1');

    const where =
      prisma.user.findMany.mock.calls[0][0].select.quizAttempts.where;
    expect(where).toEqual(
      expect.objectContaining({
        pendingMarking: false,
        quiz: {
          classId: 'class-1',
          isPublished: true,
          countsForLeaderboard: true,
        },
      }),
    );
  });

  it("getMyLeaderboard uses the student's own class", async () => {
    const { service, prisma } = makeService(CLASS);

    await service.getMyLeaderboard(user());

    expect(prisma.class.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'class-1' } }),
    );
  });

  it('refuses a student another class in their school', async () => {
    const { service, prisma } = makeService(CLASS);

    await expect(
      service.getClassLeaderboard(user(), 'class-2'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('refuses a class from another school', async () => {
    const { service, prisma } = makeService(CLASS);
    prisma.class.findUnique.mockResolvedValue({
      schoolId: 'school-2',
      level: 'JHS 1',
    });

    await expect(
      service.getClassLeaderboard(user({ role: Role.SCHOOL_ADMIN }), 'class-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a class that does not exist', async () => {
    const { service, prisma } = makeService(CLASS);
    prisma.class.findUnique.mockResolvedValue(null);

    await expect(
      service.getClassLeaderboard(user(), 'missing'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a teacher assigned to the class and refuses one who is not', async () => {
    const { service, prisma } = makeService(CLASS);
    const teacher = user({ id: 't1', role: Role.TEACHER });

    prisma.teachingAssignment.findFirst.mockResolvedValueOnce({ id: 'ta-1' });
    await expect(
      service.getClassLeaderboard(teacher, 'class-1'),
    ).resolves.toBeDefined();

    prisma.teachingAssignment.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.getClassLeaderboard(teacher, 'class-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a school admin any class in their school', async () => {
    const { service } = makeService(CLASS);

    await expect(
      service.getClassLeaderboard(user({ role: Role.SCHOOL_ADMIN }), 'class-1'),
    ).resolves.toBeDefined();
  });
});
