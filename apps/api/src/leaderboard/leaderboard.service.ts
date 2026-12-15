import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

@Injectable()
export class LeaderboardService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}


  /**
   * A student may only see their own class's leaderboard, and a teacher only
   * the leaderboard of a class they are assigned to teach. Both must belong to
   * the same school as the class.
   */
  private async assertCanViewClass(
    user: AuthenticatedUser,
    classId: string,
  ) {
    const deny = () =>
      new ForbiddenException(
        'You do not have access to this class',
      );

    const cls = await this.prisma.class.findUnique({
      where: { id: classId },
      select: { schoolId: true },
    });

    // Same error for "missing" and "other school" so class IDs from other
    // schools cannot be discovered.
    if (!cls || !user.schoolId || cls.schoolId !== user.schoolId) {
      throw deny();
    }

    if (user.role === Role.STUDENT) {
      const student = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: { classId: true },
      });

      if (student?.classId !== classId) {
        throw deny();
      }

      return;
    }

    if (user.role === Role.TEACHER) {
      const assignment =
        await this.prisma.teachingAssignment.findFirst({
          where: { teacherId: user.id, classId },
          select: { id: true },
        });

      if (!assignment) {
        throw deny();
      }

      return;
    }

    throw deny();
  }


  async getClassLeaderboard(
    user: AuthenticatedUser,
    classId: string,
  ) {

    await this.assertCanViewClass(user, classId);

    const students =
      await this.prisma.user.findMany({

        where: {

          classId,

          role: 'STUDENT',

        },

        include: {

          quizAttempts: {

            where: {

              quiz: {

                countsForLeaderboard: true,

              },

              submittedAt: {
                not: null,
              },

            },

            include: {

              quiz: true,

            },

          },

        },

      });


    if (!students.length) {

      throw new NotFoundException(
        'No students found in this class',
      );

    }


    const leaderboard =
      students.map((student) => {


        let totalPercentage = 0;

        let quizzesTaken = 0;


        student.quizAttempts.forEach(
          (attempt) => {


            if (
              attempt.totalMarks > 0 &&
              attempt.score !== null
            ) {

              totalPercentage +=
                (
                  attempt.score /
                  attempt.totalMarks
                ) * 100;


              quizzesTaken++;

            }

          },
        );


        const averagePercentage =
          quizzesTaken > 0
            ? totalPercentage / quizzesTaken
            : 0;


        return {

          studentId:
            student.id,

          student:
            `${student.firstName} ${student.lastName}`,

          averagePercentage:
            Number(
              averagePercentage.toFixed(2),
            ),

        };


      });


    leaderboard.sort(
      (a, b) =>
        b.averagePercentage -
        a.averagePercentage,
    );


    return leaderboard.map(
      (student, index) => ({

        rank:
          index + 1,

        ...student,

      }),
    );

  }

}