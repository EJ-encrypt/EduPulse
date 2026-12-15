import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LeaderboardService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}


  async getClassLeaderboard(
    classId: string,
  ) {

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