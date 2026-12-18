import { ForbiddenException, Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

export interface LeaderboardEntry {
  /** null when the student has not taken any leaderboard quiz yet. */
  position: number | null;
  name: string;
  studentCode: string | null;
  averagePercent: number | null;
  quizzesTaken: number;
  isYou: boolean;
}

/**
 * The class quiz leaderboard: each student's average score on the quizzes
 * their teachers marked "counts for leaderboard". BECE mock positions are a
 * separate ranking (see InsightsService.getStudentStanding).
 */
@Injectable()
export class LeaderboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Students see only their own class, teachers only classes they teach, and
   * admins any class in their school. "Missing" and "other school" give the
   * same error so class IDs from other schools cannot be discovered.
   */
  private async assertCanViewClass(user: AuthenticatedUser, classId: string) {
    const deny = () =>
      new ForbiddenException('You do not have access to this class');

    const cls = await this.prisma.class.findUnique({
      where: { id: classId },
      select: { schoolId: true, level: true },
    });
    if (!cls || !user.schoolId || cls.schoolId !== user.schoolId) throw deny();

    if (user.role === Role.SCHOOL_ADMIN) return cls;

    if (user.role === Role.STUDENT) {
      const student = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: { classId: true },
      });
      if (student?.classId !== classId) throw deny();
      return cls;
    }

    if (user.role === Role.TEACHER) {
      const assignment = await this.prisma.teachingAssignment.findFirst({
        where: { teacherId: user.id, classId },
        select: { id: true },
      });
      if (!assignment) throw deny();
      return cls;
    }

    throw deny();
  }

  /** The signed-in student's own class. */
  async getMyLeaderboard(user: AuthenticatedUser) {
    const student = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { classId: true },
    });
    if (!student?.classId) {
      throw new ForbiddenException('You are not in a class yet');
    }
    return this.getClassLeaderboard(user, student.classId);
  }

  async getClassLeaderboard(user: AuthenticatedUser, classId: string) {
    const cls = await this.assertCanViewClass(user, classId);

    const [quizzesCounted, students] = await Promise.all([
      this.prisma.quiz.count({
        where: { classId, isPublished: true, countsForLeaderboard: true },
      }),
      this.prisma.user.findMany({
        where: { classId, role: Role.STUDENT, isActive: true },
        select: {
          id: true,
          studentId: true,
          firstName: true,
          lastName: true,
          quizAttempts: {
            where: {
              submittedAt: { not: null },
              // Theory answers still waiting for the teacher would count
              // as zero, so those attempts join once marked.
              pendingMarking: false,
              quiz: { classId, isPublished: true, countsForLeaderboard: true },
            },
            select: {
              quizId: true,
              score: true,
              totalMarks: true,
              submittedAt: true,
            },
            orderBy: { submittedAt: 'asc' },
          },
        },
      }),
    ]);

    const rows = students.map((student) => {
      // One result per quiz: the latest submission.
      const byQuiz = new Map<string, number>();
      for (const a of student.quizAttempts) {
        if (a.totalMarks > 0)
          byQuiz.set(a.quizId, ((a.score ?? 0) / a.totalMarks) * 100);
      }
      const values = [...byQuiz.values()];
      return {
        name: `${student.firstName} ${student.lastName}`,
        studentCode: student.studentId,
        averagePercent: values.length
          ? Math.round(values.reduce((s, v) => s + v, 0) / values.length)
          : null,
        quizzesTaken: values.length,
        isYou: student.id === user.id,
      };
    });

    // Best average first; students with no quizzes go last, by name.
    rows.sort((a, b) => {
      if (a.averagePercent === null || b.averagePercent === null) {
        if (a.averagePercent !== b.averagePercent)
          return a.averagePercent === null ? 1 : -1;
        return a.name.localeCompare(b.name);
      }
      return (
        b.averagePercent - a.averagePercent || a.name.localeCompare(b.name)
      );
    });

    // Equal averages share a position: 1, 1, 3.
    const entries: LeaderboardEntry[] = rows.map((row) => {
      let position: number | null = null;
      if (row.averagePercent !== null) {
        const first = rows.findIndex(
          (r) => r.averagePercent === row.averagePercent,
        );
        position = first + 1;
      }
      return { position, ...row };
    });
    return {
      classId,
      className: cls.level,
      quizzesCounted,
      entries,
    };
  }
}
