import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { Role } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { PerformanceService } from '../performance/performance.service';

import { randomInt } from 'crypto';

import { CreateStudentDto } from './dto/create-student.dto';
import { CreateStudentsDto } from './dto/create-students.dto';
import { nextStudentIds } from './student-id.util';

/** Student passwords are 5-digit numbers, easy for young students to type. */
export function generateStudentPassword(): string {
  return String(randomInt(10000, 100000));
}


@Injectable()
export class StudentsService {


  constructor(
    private readonly prisma: PrismaService,
    private readonly performanceService: PerformanceService,
  ) {}

  
  /** Adds one student to a class and returns their one-time credentials. */
  async createStudent(schoolId: string, dto: CreateStudentDto) {
    const [created] = await this.createStudents(schoolId, dto.classId, [
      { firstName: dto.firstName, lastName: dto.lastName },
    ]);
    return {
      message: 'Student created successfully',
      student: {
        id: created.id,
        studentId: created.studentId,
        firstName: created.firstName,
        lastName: created.lastName,
        classId: dto.classId,
      },
      credentials: { studentId: created.studentId, password: created.password },
    };
  }

  /**
   * Adds several students to a class at once. Each gets the next student ID
   * and a random 5-digit password, returned only this once.
   */
  async createStudentsInClass(schoolId: string, dto: CreateStudentsDto) {
    const students = await this.createStudents(schoolId, dto.classId, dto.students);
    return { students };
  }

  private async createStudents(
    schoolId: string,
    classId: string,
    people: Array<{ firstName: string; lastName: string }>,
  ) {
    const cleaned = people.map((p) => ({
      firstName: p.firstName.trim(),
      lastName: p.lastName.trim(),
    }));
    if (cleaned.some((p) => !p.firstName || !p.lastName)) {
      throw new BadRequestException('Every student needs a first name and a last name.');
    }

    const selectedClass = await this.prisma.class.findFirst({
      where: { id: classId, schoolId },
      select: { id: true },
    });
    if (!selectedClass) {
      throw new NotFoundException('Class not found');
    }

    // Hash outside the transaction; bcrypt is slow.
    const withPasswords = await Promise.all(
      cleaned.map(async (p) => {
        const password = generateStudentPassword();
        return { ...p, password, passwordHash: await bcrypt.hash(password, 12) };
      }),
    );

    return this.prisma.$transaction(async (tx) => {
      const ids = await nextStudentIds(tx, schoolId, withPasswords.length);
      const created: Array<{
        id: string;
        studentId: string;
        firstName: string;
        lastName: string;
        password: string;
      }> = [];
      for (const [i, p] of withPasswords.entries()) {
        const student = await tx.user.create({
          data: {
            studentId: ids[i],
            passwordHash: p.passwordHash,
            firstName: p.firstName,
            lastName: p.lastName,
            role: Role.STUDENT,
            isActive: true,
            emailVerified: false,
            schoolId,
            classId,
          },
        });
        created.push({
          id: student.id,
          studentId: ids[i],
          firstName: student.firstName,
          lastName: student.lastName,
          password: p.password,
        });
      }
      return created;
    });
  }

  /**
   * Gives a student a new random 5-digit password. Only the school admin can
   * change student passwords; students cannot change their own.
   */
  async resetStudentPassword(schoolId: string, id: string) {
    const student = await this.prisma.user.findFirst({
      where: { id, schoolId, role: Role.STUDENT },
      select: { id: true, studentId: true, firstName: true, lastName: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    const password = generateStudentPassword();
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash: await bcrypt.hash(password, 12) },
    });
    return {
      id: student.id,
      studentId: student.studentId,
      firstName: student.firstName,
      lastName: student.lastName,
      password,
    };
  }


  async updateStudentStatus(
    schoolId: string,
    studentId: string,
    isActive: boolean,
  ) {

    const student =
      await this.prisma.user.findFirst({
        where: {
          id: studentId,
          schoolId,
          role: Role.STUDENT,
        },
      });

    if (!student) {
      throw new NotFoundException(
        'Student not found',
      );
    }

    const updated =
      await this.prisma.user.update({
        where: {
          id: studentId,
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

  
  async getSubjectQuizzes(
  studentId: string,
  subjectId: string,
) {


  const student =
    await this.prisma.user.findUnique({

      where: {
        id: studentId,
      },

      select: {

        classId: true,

      },

    });


  if (!student || !student.classId) {

    throw new NotFoundException(
      'Student class not found',
    );

  }


  const classSubject =
    await this.prisma.classSubject.findFirst({

      where: {

        classId:
          student.classId,

        subjectId,

      },

    });


  if (!classSubject) {

    throw new ForbiddenException(
      'You are not registered for this subject',
    );

  }


  const quizzes =
    await this.prisma.quiz.findMany({

      where: {

        classId:
          student.classId,

        subjectId,

        isPublished:
          true,

      },


      include: {

        teacher: {

          select: {

            firstName: true,

            lastName: true,

          },

        },

        attempts: {

          where: {

            studentId,

          },

          orderBy: {

            startedAt: 'desc',

          },

        },

      },


      orderBy: {

        createdAt:
          'desc',

      },

    });



  const availableQuizzes: any[] = [];

  const inProgressQuizzes: any[] = [];

  const completedQuizzes: any[] = [];


  for (const quiz of quizzes) {


    const completedAttempt =
      quiz.attempts.find(
        (attempt) => attempt.submittedAt !== null,
      );


    if (completedAttempt) {


      completedQuizzes.push({

        id:
          quiz.id,

        title:
          quiz.title,

        score:
          `${completedAttempt.score ?? 0}/${quiz.totalMarks}`,

        percentage:
          Number(

            (
              ((completedAttempt.score ?? 0)
              /
              quiz.totalMarks)
              * 100

            ).toFixed(2),

          ),

        submittedAt:
          completedAttempt.submittedAt,

      });


      continue;

    }


    // Most recent attempt for this quiz, if any. Since no completed
    // attempt was found above, an attempt here is necessarily
    // unsubmitted (submittedAt IS NULL) — i.e. in progress.
    const inProgressAttempt =
      quiz.attempts[0];


    if (inProgressAttempt) {


      inProgressQuizzes.push({

        quizId:
          quiz.id,

        attemptId:
          inProgressAttempt.id,

        title:
          quiz.title,

        type:
          quiz.type,

        durationMinutes:
          quiz.durationMinutes,

        totalMarks:
          quiz.totalMarks,

        startedAt:
          inProgressAttempt.startedAt,

        expiresAt:
          inProgressAttempt.expiresAt,

      });


      continue;

    }


    availableQuizzes.push({

      id:
        quiz.id,

      title:
        quiz.title,

      description:
        quiz.description,

      durationMinutes:
        quiz.durationMinutes,

      totalMarks:
        quiz.totalMarks,

      type:
        quiz.type,

      teacher:

        `${quiz.teacher.firstName}
        ${quiz.teacher.lastName}`,

    });


  }



  const averagePercentage =
    completedQuizzes.length > 0
      ? Number(
          (
            completedQuizzes.reduce(
              (sum, quiz) => sum + quiz.percentage,
              0,
            ) / completedQuizzes.length
          ).toFixed(2),
        )
      : 0;


  const recentResults =
    [...completedQuizzes]
      .sort(
        (a, b) =>
          new Date(b.submittedAt).getTime() -
          new Date(a.submittedAt).getTime(),
      )
      .slice(0, 5);


  // Heuristic only: these are the student's lowest-scoring completed
  // quizzes in this subject, not real topic/skill diagnostics. There is
  // no Question.topic/category field in the current data model.
  const AREAS_TO_IMPROVE_THRESHOLD = 70;
  const AREAS_TO_IMPROVE_LIMIT = 3;

  const areasToImprove =
    [...completedQuizzes]
      .filter(
        (quiz) => quiz.percentage < AREAS_TO_IMPROVE_THRESHOLD,
      )
      .sort(
        (a, b) => a.percentage - b.percentage,
      )
      .slice(0, AREAS_TO_IMPROVE_LIMIT)
      .map((quiz) => ({
        quizId: quiz.id,
        quizTitle: quiz.title,
        percentage: quiz.percentage,
      }));


  // Only suggest practice when there is an identified area of concern,
  // and only from PRACTICE-type quizzes already available in this same
  // subject. This is a "same subject" relationship that genuinely exists
  // in the data model, not a fabricated topic match.
  const recommendedPractice =
    areasToImprove.length > 0
      ? availableQuizzes.filter(
          (quiz) => quiz.type === 'PRACTICE',
        )
      : [];


  return {

    subjectId,

    availableQuizzes,

    inProgressQuizzes,

    completedQuizzes,

    averagePercentage,

    recentResults,

    areasToImprove,

    recommendedPractice,

  };


}

  async getSubjectTopicPerformance(
  studentId: string,
  subjectId: string,
) {


  const student =
    await this.prisma.user.findUnique({

      where: {
        id: studentId,
      },

      select: {

        classId: true,

      },

    });


  if (!student || !student.classId) {

    throw new NotFoundException(
      'Student class not found',
    );

  }


  const classSubject =
    await this.prisma.classSubject.findFirst({

      where: {

        classId:
          student.classId,

        subjectId,

      },

    });


  if (!classSubject) {

    throw new ForbiddenException(
      'You are not registered for this subject',
    );

  }


  return this.performanceService.getStudentTopicPerformance(
    studentId,
    subjectId,
  );

}

  /**
   * Self-scoped Performance Intelligence rollup across every subject/topic
   * the student has real quiz evidence for. No class/subject membership
   * check is needed here (unlike the single-subject variant above) — the
   * underlying query is already scoped entirely to this studentId's own
   * submitted attempts, so there is nothing else to authorize.
   */
  async getPerformanceIntelligence(
    studentId: string,
  ) {

    return this.performanceService.getStudentPerformanceIntelligence(
      studentId,
    );

  }


  async getStudentProfile(
  studentId: string,
) {


  const student =
    await this.prisma.user.findUnique({

      where: {
        id: studentId,
      },

      select: {

        firstName: true,

        lastName: true,

        class: {

          select: {

            level: true,

          },

        },

      },

    });


  if (!student) {

    throw new NotFoundException(
      'Student not found',
    );

  }



  const attempts =
    await this.prisma.quizAttempt.findMany({

      where: {

        studentId,

        submittedAt: {

          not: null,

        },

      },


      include: {

        quiz: {

          include: {

            subject: true,

          },

        },

      },


      orderBy: {

        submittedAt:
          'desc',

      },

    });

    type StudentAttempt = (typeof attempts)[number];

  const quizzesTaken =
    attempts.length;



  let totalPercentage = 0;


  let highestAttempt: StudentAttempt | null = null;

  let lowestAttempt: StudentAttempt | null = null;



  for (const attempt of attempts) {


    const percentage =
      (
        ((attempt.score ?? 0)
        /
        attempt.totalMarks)
        * 100
      );


    totalPercentage += percentage;



    if (
  !highestAttempt ||
  (attempt.score ?? 0)
  >
  (highestAttempt.score ?? 0)
) {

  highestAttempt = attempt;

}



if (
  !lowestAttempt ||
  (attempt.score ?? 0)
  <
  (lowestAttempt.score ?? 0)
) {

  lowestAttempt = attempt;

    }


  }



  const averagePercentage =
    quizzesTaken > 0
      ?
      Number(
        (
          totalPercentage
          /
          quizzesTaken
        ).toFixed(2),
      )
      :
      0;



  return {

    student: {

      name:
        `${student.firstName}
        ${student.lastName}`,

      class:
        student.class?.level,

    },


    statistics: {

      quizzesTaken,

      averagePercentage,

      highestScore:

  highestAttempt
    ? {

        score:
          `${highestAttempt.score ?? 0}/${highestAttempt.totalMarks}`,

        quiz:
          highestAttempt.quiz.title,

        subject:
          highestAttempt.quiz.subject.name,

      }
    :
      null,


lowestScore:

  lowestAttempt
    ? {

        score:
          `${lowestAttempt.score ?? 0}/${lowestAttempt.totalMarks}`,

        quiz:
          lowestAttempt.quiz.title,

        subject:
          lowestAttempt.quiz.subject.name,

      }
    :
      null,

    },


    recentResults:

      attempts
        .slice(0,5)
        .map(
          (attempt) => ({

            quiz:
              attempt.quiz.title,

            subject:
              attempt.quiz.subject.name,

            score:
              `${attempt.score ?? 0}/${attempt.totalMarks}`,

            percentage:
              Number(

                (
                  ((attempt.score ?? 0)
                  /
                  attempt.totalMarks)
                  *100

                ).toFixed(2),

              ),

          }),
        ),

  };


}  


  async getStudentSubjects(
    studentId: string,
  ) {


    const student =
      await this.prisma.user.findUnique({

        where: {
          id: studentId,
        },

        select: {

          classId: true,

        },

      });


    if (!student || !student.classId) {

      throw new NotFoundException(
        'Student class not found',
      );

    }


    const classSubjects =
      await this.prisma.classSubject.findMany({

        where: {

          classId:
            student.classId,

        },

        include: {

          subject: true,

        },

      });


    return classSubjects.map(
      (item) => ({

        subjectId:
          item.subject.id,

        subjectName:
          item.subject.name,

      }),
    );

  }


  async getStudentDashboard(
  studentId: string,
) {


  const student =
    await this.prisma.user.findUnique({

      where: {
        id: studentId,
      },

      select: {

        firstName: true,

        lastName: true,

        studentId: true,

        classId: true,

        class: {

          select: {

            level: true,

          },

        },

        school: {

          select: {

            name: true,

          },

        },

      },

    });



  if (!student || !student.classId) {

    throw new NotFoundException(
      'Student not found',
    );

  }



  const subjects =
    await this.prisma.classSubject.count({

      where: {

        classId:
          student.classId,

      },

    });



  const attempts =
    await this.prisma.quizAttempt.findMany({

      where: {

        studentId,

        submittedAt: {

          not: null,

        },

      },


      include: {

        quiz: {

          include: {

            subject: true,

          },

        },

      },


      orderBy: {

        submittedAt:
          'desc',

      },

    });



  let totalPercentage = 0;


  for (const attempt of attempts) {

    totalPercentage +=
      (
        ((attempt.score ?? 0)
        /
        attempt.totalMarks)
        * 100
      );

  }



  const averagePercentage =
    attempts.length > 0

      ?

      Number(

        (
          totalPercentage /
          attempts.length

        ).toFixed(2)

      )

      :

      0;



  const quizzes =
    await this.prisma.quiz.findMany({

      where: {

        classId:
          student.classId,

        isPublished:
          true,

      },


      include: {

        subject: true,

        attempts: {

          where: {

            studentId,

          },

        },

      },


      orderBy: {

        createdAt:
          'desc',

      },

    });



  const availableQuizzes =
    quizzes

      .filter(
        (quiz) =>
          quiz.attempts.length === 0,
      )

      .slice(0,5)

      .map(
        (quiz) => ({

          id:
            quiz.id,

          title:
            quiz.title,

          subject:
            quiz.subject.name,

          durationMinutes:
            quiz.durationMinutes,

          totalMarks:
            quiz.totalMarks,

        }),
      );



  const recentResults =
    attempts

      .slice(0,5)

      .map(
        (attempt) => ({

          quiz:
            attempt.quiz.title,

          subject:
            attempt.quiz.subject.name,

          score:
            `${attempt.score ?? 0}/${attempt.totalMarks}`,

          percentage:
            Number(

              (
                ((attempt.score ?? 0)
                /
                attempt.totalMarks)
                * 100

              ).toFixed(2),

            ),

        }),
      );



  return {

    student: {

      name:
        `${student.firstName} ${student.lastName}`,

      studentId:
        student.studentId,

      class:
        student.class?.level ?? null,

      schoolName:
        student.school?.name ?? null,

    },


    summary: {

      subjectsCount:
        subjects,

      quizzesTaken:
        attempts.length,

      averagePercentage,

    },


    availableQuizzes,

    recentResults,

  };


    }


}
