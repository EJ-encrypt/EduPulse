import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import { LeaderboardService } from './leaderboard.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

const user = (overrides: Partial<AuthenticatedUser>): AuthenticatedUser => ({
  id: 'user-1',
  schoolId: 'school-1',
  email: null,
  role: Role.STUDENT,
  firstName: 'Ama',
  lastName: 'Mensah',
  ...overrides,
});

describe('LeaderboardService', () => {
  let service: LeaderboardService;
  let prisma: {
    class: { findUnique: jest.Mock };
    user: { findUnique: jest.Mock; findMany: jest.Mock };
    teachingAssignment: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      class: { findUnique: jest.fn().mockResolvedValue({ schoolId: 'school-1' }) },
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 's1',
            firstName: 'Ama',
            lastName: 'Mensah',
            quizAttempts: [{ score: 8, totalMarks: 10 }],
          },
          {
            id: 's2',
            firstName: 'Kofi',
            lastName: 'Boateng',
            quizAttempts: [{ score: 9, totalMarks: 10 }],
          },
        ]),
      },
      teachingAssignment: { findFirst: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeaderboardService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(LeaderboardService);
  });

  it('ranks a student their own class', async () => {
    prisma.user.findUnique.mockResolvedValue({ classId: 'class-1' });

    const board = await service.getClassLeaderboard(user({}), 'class-1');

    expect(board.map((row) => [row.rank, row.studentId])).toEqual([
      [1, 's2'],
      [2, 's1'],
    ]);
  });

  it('refuses a student another class in their school', async () => {
    prisma.user.findUnique.mockResolvedValue({ classId: 'class-1' });

    await expect(
      service.getClassLeaderboard(user({}), 'class-2'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('refuses a class from another school', async () => {
    prisma.class.findUnique.mockResolvedValue({ schoolId: 'school-2' });

    await expect(
      service.getClassLeaderboard(
        user({ role: Role.TEACHER }),
        'class-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('refuses a class that does not exist', async () => {
    prisma.class.findUnique.mockResolvedValue(null);

    await expect(
      service.getClassLeaderboard(user({}), 'missing'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a teacher assigned to the class', async () => {
    prisma.teachingAssignment.findFirst.mockResolvedValue({ id: 'ta-1' });

    await expect(
      service.getClassLeaderboard(
        user({ role: Role.TEACHER }),
        'class-1',
      ),
    ).resolves.toHaveLength(2);
    expect(prisma.teachingAssignment.findFirst).toHaveBeenCalledWith({
      where: { teacherId: 'user-1', classId: 'class-1' },
      select: { id: true },
    });
  });

  it('refuses a teacher not assigned to the class', async () => {
    prisma.teachingAssignment.findFirst.mockResolvedValue(null);

    await expect(
      service.getClassLeaderboard(
        user({ role: Role.TEACHER }),
        'class-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });
});
