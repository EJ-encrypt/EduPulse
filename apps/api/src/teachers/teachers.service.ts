import {
  ConflictException,
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { PrismaService } from '../prisma/prisma.service';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';

export interface TeacherClassGroup {
  id: string;
  level: string;
  subjects: {
    id: string;
    name: string;
  }[];
}


@Injectable()
export class TeachersService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getDashboardSummary(
  teacherId: string,
) {

  const assignments =
    await this.prisma.teachingAssignment.findMany({

      where: {
        teacherId,
      },

      include: {

        class: true,

        subject: true,

      },

    });


  const classes = await Promise.all(

    assignments.map(
      async (assignment) => {


        const studentCount =
          await this.prisma.user.count({

            where: {

              classId:
                assignment.classId,

              role:
                'STUDENT',

            },

          });


        const quizCount =
          await this.prisma.quiz.count({

            where: {

              teacherId,

              classId:
                assignment.classId,

              subjectId:
                assignment.subjectId,

            },

          });


        const attempts =
          await this.prisma.quizAttempt.findMany({

            where: {

              quiz: {

                teacherId,

                classId:
                  assignment.classId,

                subjectId:
                  assignment.subjectId,

              },

              submittedAt: {
                not: null,
              },

            },

            select: {

              score: true,

              totalMarks: true,

            },

          });


        let averagePerformance = 0;


        if (attempts.length > 0) {


          const totalPercentage =
            attempts.reduce(

              (sum, attempt) => {


                if (
                  attempt.score !== null &&
                  attempt.totalMarks > 0
                ) {

                  return (
                    sum +
                    (
                      attempt.score /
                      attempt.totalMarks
                    ) * 100
                  );

                }


                return sum;


              },

              0,

            );


          averagePerformance =
            Number(

              (
                totalPercentage /
                attempts.length
              ).toFixed(2)

            );

        }


        return {

          classId:
            assignment.classId,

          className:
            assignment.class.level,

          subjectId:
            assignment.subjectId,

          subjectName:
            assignment.subject.name,

          studentCount,

          quizCount,

          averagePerformance,

        };


      },

    ),

  );


  return {

    totalTeachingAssignments:
      assignments.length,

    classes,

  };

}

  async getMyClasses(teacherId: string) {

  const assignments =
    await this.prisma.teachingAssignment.findMany({
      where: {
        teacherId,
      },
      include: {
        class: true,
        subject: true,
      },
    });


  const grouped = assignments.reduce<TeacherClassGroup[]>(
    (result, item) => {

      const existingClass =
        result.find(
          (c) => c.id === item.class.id,
        );


      if (existingClass) {

        existingClass.subjects.push({
          id: item.subject.id,
          name: item.subject.name,
        });

      } else {

        result.push({
          id: item.class.id,
          level: item.class.level,
          subjects: [
            {
              id: item.subject.id,
              name: item.subject.name,
            },
          ],
        });

      }


      return result;

    },
    [],
  );


  return {
    classes: grouped,
  };

}

async getClassPerformance(
  teacherId: string,
  classId: string,
  subjectId: string,
) {

  const assignment =
    await this.prisma.teachingAssignment.findUnique({

      where: {

        teacherId_classId_subjectId: {

          teacherId,

          classId,

          subjectId,

        },

      },

      include: {

        class: true,

        subject: true,

      },

    });


  if (!assignment) {

    throw new ForbiddenException(
      'You are not assigned to teach this class and subject',
    );

  }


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

              classId,

              subjectId,

              teacherId,

            },

            submittedAt: {
              not: null,
            },

          },

          include: {

            quiz: true,

          },

          orderBy: {

            submittedAt: 'desc',

          },

        },

      },

    });


  const studentPerformance =
    students.map((student) => {


      let totalPercentage = 0;

      let quizCount = 0;


      const quizHistory =
        student.quizAttempts.map(
          (attempt) => {


            const percentage =
  attempt.score !== null &&
  attempt.totalMarks > 0
    ? Number(
        (
          (
            attempt.score /
            attempt.totalMarks
          ) * 100
        ).toFixed(2),
      )
    : 0;


            totalPercentage += percentage;

            quizCount++;


            return {

              quizId:
                attempt.quiz.id,

              quizTitle:
                attempt.quiz.title,

              score:
                `${attempt.score ?? 0}/${attempt.totalMarks ?? 0}`,

              percentage,

              submittedAt:
                attempt.submittedAt,

            };

          },
        );


      return {

        studentId:
          student.id,

        studentCode:
          student.studentId,

        name:
          `${student.firstName} ${student.lastName}`,

        averagePercentage:
          quizCount > 0
            ? Number(
                (
                  totalPercentage /
                  quizCount
                ).toFixed(2),
              )
            : 0,

        quizzesTaken:
          quizCount,

        quizHistory,

      };

    });


  return {

    classId:
      assignment.classId,

    className:
      assignment.class.level,

    subjectId:
      assignment.subjectId,

    subjectName:
      assignment.subject.name,

    students:
      studentPerformance,

  };

}

async getQuizAnalytics(
  teacherId: string,
  quizId: string,
) {

  const quiz =
    await this.prisma.quiz.findUnique({

      where: {
        id: quizId,
      },

      include: {

        class: true,

        subject: true,

      },

    });


  if (!quiz) {

    throw new NotFoundException(
      'Quiz not found',
    );

  }


  if (quiz.teacherId !== teacherId) {

    throw new ForbiddenException(
      'You cannot view this quiz analytics',
    );

  }


  const attempts =
    await this.prisma.quizAttempt.findMany({

      where: {

        quizId,

        submittedAt: {
          not: null,
        },

      },

      select: {

        score: true,

        totalMarks: true,

      },

    });


  const totalStudents =
    await this.prisma.user.count({

      where: {

        classId: quiz.classId,

        role: 'STUDENT',

      },

    });


  let totalPercentage = 0;

  let highestScore = 0;

  let lowestScore =
    attempts.length > 0
      ? attempts[0].score ?? 0
      : 0;


  for (const attempt of attempts) {


    const score =
      attempt.score ?? 0;


    if (
      attempt.totalMarks > 0
    ) {

      totalPercentage +=
        (
          score /
          attempt.totalMarks
        ) * 100;

    }


    if (
      score > highestScore
    ) {

      highestScore = score;

    }


    if (
      score < lowestScore
    ) {

      lowestScore = score;

    }

  }


  const averagePercentage =
    attempts.length > 0
      ? Number(
          (
            totalPercentage /
            attempts.length
          ).toFixed(2),
        )
      : 0;


  const averageMarks =
    attempts.length > 0
      ? Number(
          (
            attempts.reduce(
              (sum, attempt) =>
                sum +
                (attempt.score ?? 0),
              0,
            )
            /
            attempts.length
          ).toFixed(2),
        )
      : 0;


  const passCount =
    attempts.filter(
      (attempt) =>
        (
          ((attempt.score ?? 0) /
          attempt.totalMarks) * 100
        ) >= 50,
    ).length;


  const passRate =
    attempts.length > 0
      ? Number(
          (
            (passCount /
            attempts.length) * 100
          ).toFixed(2),
        )
      : 0;


  return {

    quizTitle:
      quiz.title,

    className:
      quiz.class.level,

    subjectName:
      quiz.subject.name,


    totalStudents,

    attempted:
      attempts.length,


    averageScore: {

      marks:
        `${averageMarks}/${quiz.totalMarks}`,

      percentage:
        averagePercentage,

    },


    highestScore:
      `${highestScore}/${quiz.totalMarks}`,


    lowestScore:
      `${lowestScore}/${quiz.totalMarks}`,


    passRate,

  };

}

async getTeacherQuizzes(
  teacherId: string,
) {

  const quizzes =
    await this.prisma.quiz.findMany({

      where: {

        teacherId,

      },

      include: {

        class: true,

        subject: true,

        questions: {

          select: {
            id: true,
          },

        },

      },

      orderBy: {

        createdAt: 'desc',

      },

    });


  return quizzes.map(
    (quiz) => ({

      id:
        quiz.id,

      title:
        quiz.title,

      description:
        quiz.description,

      type:
        quiz.type,

      isPublished:
        quiz.isPublished,

      class: {

        id:
          quiz.class.id,

        name:
          quiz.class.level,

      },

      subject: {

        id:
          quiz.subject.id,

        name:
          quiz.subject.name,

      },

      questionCount:
        quiz.questions.length,

      totalMarks:
        quiz.totalMarks,

      durationMinutes:
        quiz.durationMinutes,

      createdAt:
        quiz.createdAt,

    }),
  );

}

async getQuizDetails(
  teacherId: string,
  quizId: string,
) {

  const quiz =
    await this.prisma.quiz.findUnique({

      where: {
        id: quizId,
      },

      include: {

        class: true,

        subject: true,

        questions: true,

      },

    });


  if (!quiz) {

    throw new NotFoundException(
      'Quiz not found',
    );

  }


  if (quiz.teacherId !== teacherId) {

    throw new ForbiddenException(
      'You cannot access this quiz',
    );

  }


  return {

    id:
      quiz.id,

    title:
      quiz.title,

    description:
      quiz.description,

    type:
      quiz.type,

    durationMinutes:
      quiz.durationMinutes,

    totalMarks:
      quiz.totalMarks,

    isPublished:
      quiz.isPublished,


    class: {

      id:
        quiz.class.id,

      name:
        quiz.class.level,

    },


    subject: {

      id:
        quiz.subject.id,

      name:
        quiz.subject.name,

    },


    questions:

      quiz.questions.map(
        (question) => ({

          id:
            question.id,

          kind:
            question.kind,

          marks:
            question.marks,

          markingGuide:
            question.markingGuide,

          question:
            question.question,

          optionA:
            question.optionA,

          optionB:
            question.optionB,

          optionC:
            question.optionC,

          optionD:
            question.optionD,

          correctAnswer:
            question.correctAnswer,

        }),

      ),

  };

}

async updateQuiz(
  teacherId: string,
  quizId: string,
  dto: UpdateQuizDto,
) {

  const quiz =
    await this.prisma.quiz.findUnique({

      where: {
        id: quizId,
      },

    });


  if (!quiz) {

    throw new NotFoundException(
      'Quiz not found',
    );

  }


  if (quiz.teacherId !== teacherId) {

    throw new ForbiddenException(
      'You cannot edit this quiz',
    );

  }


  if (quiz.isPublished) {

    throw new ForbiddenException(
      'Published quizzes cannot be edited',
    );

  }


  return this.prisma.quiz.update({

    where: {

      id: quizId,

    },


    data: {

      title:
        dto.title,

      description:
        dto.description,

      durationMinutes:
        dto.durationMinutes,

    },

  });

}

async deleteQuiz(
  teacherId: string,
  quizId: string,
) {

  const quiz =
    await this.prisma.quiz.findUnique({

      where: {
        id: quizId,
      },

    });


  if (!quiz) {

    throw new NotFoundException(
      'Quiz not found',
    );

  }


  if (quiz.teacherId !== teacherId) {

    throw new ForbiddenException(
      'You cannot delete this quiz',
    );

  }


  if (quiz.isPublished) {

    throw new ForbiddenException(
      'Published quizzes cannot be deleted',
    );

  }


  await this.prisma.quiz.delete({

    where: {
      id: quizId,
    },

  });


  return {

    message:
      'Quiz deleted successfully',

  };

}

  async createTeacher(
    schoolId: string,
    dto: CreateTeacherDto,
  ) {

    const existingUser =
      await this.prisma.user.findUnique({
        where: {
          email: dto.email,
        },
      });


    if (existingUser) {
      throw new ConflictException(
        'A user with this email already exists',
      );
    }

    const temporaryPassword =
      Math.floor(
        10000 + Math.random() * 90000,
      ).toString();


    const saltRounds =
      Number(process.env.BCRYPT_SALT_ROUNDS ?? 12);


    const passwordHash =
      await bcrypt.hash(
        temporaryPassword,
        saltRounds,
      );


    const teacher =
      await this.prisma.user.create({
        data: {
          schoolId,
          email: dto.email,
          firstName: dto.firstName,
          lastName: dto.lastName,
          passwordHash,
          role: 'TEACHER',
          isActive: true,
          emailVerified: false,
        },
      });


    return {
      id: teacher.id,
      email: teacher.email,
      firstName: teacher.firstName,
      lastName: teacher.lastName,
      role: teacher.role,
      temporaryPassword,
    };

  }


  async updateTeacherStatus(
    schoolId: string,
    teacherId: string,
    isActive: boolean,
  ) {

    const teacher =
      await this.prisma.user.findFirst({
        where: {
          id: teacherId,
          schoolId,
          role: 'TEACHER',
        },
      });

    if (!teacher) {
      throw new NotFoundException(
        'Teacher not found',
      );
    }

    const updated =
      await this.prisma.user.update({
        where: {
          id: teacherId,
        },
        data: {
          isActive,
        },
      });

    return {
      id: updated.id,
      isActive: updated.isActive,
    };

  }

}