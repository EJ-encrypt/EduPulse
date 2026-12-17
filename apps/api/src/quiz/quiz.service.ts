import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

import { CreateQuizDto } from './dto/create-quiz.dto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { SubmitQuizDto } from './dto/submit-quiz.dto';


@Injectable()
export class QuizService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}


  async createQuiz(
    teacherId: string,
    dto: CreateQuizDto,
  ) {

    const teachingAssignment =
      await this.prisma.teachingAssignment.findUnique({

        where: {

          teacherId_classId_subjectId: {
            teacherId,
            classId: dto.classId,
            subjectId: dto.subjectId,
          },

        },

      });


    if (!teachingAssignment) {

      throw new ForbiddenException(
        'You are not assigned to teach this class and subject',
      );

    }


    return this.prisma.quiz.create({

      data: {

        title: dto.title,

        description: dto.description,

        type: dto.type,

        durationMinutes:
          dto.durationMinutes,

        totalMarks: 0,

        countsForLeaderboard:
          dto.countsForLeaderboard,


        teacherId,

        classId:
          dto.classId,

        subjectId:
          dto.subjectId,

      },

    });

  }



  async createQuestion(
    quizId: string,
    teacherId: string,
    dto: CreateQuestionDto,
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
        'You are not allowed to add questions to this quiz',
      );

    }


    if (quiz.isPublished) {

      throw new ForbiddenException(
        'Cannot add questions to a published quiz',
      );

    }


    const topic =
      await this.prisma.topic.findUnique({

        where: {
          id: dto.topicId,
        },

      });


    if (!topic) {

      throw new NotFoundException(
        'Topic not found',
      );

    }


    if (topic.subjectId !== quiz.subjectId) {

      throw new ForbiddenException(
        'The selected topic does not belong to this quiz\'s subject',
      );

    }


    if (!topic.isActive) {

      throw new ForbiddenException(
        'The selected topic is not active',
      );

    }


    return this.prisma.$transaction(async (tx) => {

      const question = await tx.question.create({

        data: {

          quizId,

          question:
            dto.question,

          topicId:
            dto.topicId,

          optionA:
            dto.optionA,

          optionB:
            dto.optionB,

          optionC:
            dto.optionC,

          optionD:
            dto.optionD,

          correctAnswer:
            dto.correctAnswer,

          marks:
            dto.marks,

        },

      });


      const aggregate = await tx.question.aggregate({

        where: {
          quizId,
        },

        _sum: {
          marks: true,
        },

      });


      await tx.quiz.update({

        where: {
          id: quizId,
        },

        data: {
          totalMarks: aggregate._sum.marks ?? 0,
        },

      });


      return question;

    });

  }




  async publishQuiz(
    quizId: string,
    teacherId: string,
  ) {


    const quiz =
      await this.prisma.quiz.findUnique({

        where:{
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
        'You are not allowed to publish this quiz',
      );

    }


    const questionCount =
      await this.prisma.question.count({

        where: {
          quizId,
        },

      });


    if (questionCount === 0) {

      throw new ForbiddenException(
        'Cannot publish a quiz with no questions',
      );

    }



    return this.prisma.quiz.update({

      where:{
        id: quizId,
      },


      data:{

        isPublished:true,

      },

    });

  }




  async getTeacherQuizzes(
    teacherId: string,
  ) {


    return this.prisma.quiz.findMany({

      where:{

        teacherId,

      },


      include:{

        questions:true,

        class:true,

        subject:true,

      },


      orderBy:{

        createdAt:'desc',

      },

    });

  }

  async getStudentQuizzes(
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


  return this.prisma.quiz.findMany({

    where: {

      classId: student.classId,

      isPublished: true,

    },

    include: {

      subject: true,

      teacher: {

        select: {

          firstName: true,
          lastName: true,

        },

      },

    },

    orderBy: {

      createdAt: 'desc',

    },

    });

  }

async startQuiz(
  quizId: string,
  studentId: string,
) {

  const quiz =
    await this.prisma.quiz.findUnique({

      where: {
        id: quizId,
      },

      include: {
        questions: true,
        class: true,
        subject: true,
      },

    });


  if (!quiz) {

    throw new NotFoundException(
      'Quiz not found',
    );

  }


  if (!quiz.isPublished) {

    throw new ForbiddenException(
      'Quiz is not available',
    );

  }


  const student =
    await this.prisma.user.findUnique({

      where: {
        id: studentId,
      },

      select: {
        classId: true,
      },

    });


  if (
    !student ||
    student.classId !== quiz.classId
  ) {

    throw new ForbiddenException(
      'You cannot access this quiz',
    );

  }


  if (quiz.type === 'TEST') {

    const existingAttempt =
      await this.prisma.quizAttempt.findFirst({

        where: {

          quizId,

          studentId,

        },

      });


    if (existingAttempt) {

      throw new ForbiddenException(
        'You have already attempted this test',
      );

    }

  }


  const startedAt = new Date();

const expiresAt = quiz.durationMinutes
  ? new Date(
      startedAt.getTime() +
      quiz.durationMinutes * 60 * 1000,
    )
  : null;


const attempt =
  await this.prisma.quizAttempt.create({

    data: {

      quizId,

      studentId,

      totalMarks:
        quiz.totalMarks,

      startedAt,

      expiresAt,

    },

  });


  return {

    attemptId: attempt.id,

    startedAt: attempt.startedAt,

    expiresAt: attempt.expiresAt,

    quiz: {

      id: quiz.id,

      title: quiz.title,

      description: quiz.description,

      type: quiz.type,

      durationMinutes:
        quiz.durationMinutes,

      totalMarks:
        quiz.totalMarks,

      className:
        quiz.class.level,

      subjectName:
        quiz.subject.name,

      questions:
        quiz.questions.map(
          question => ({

            id: question.id,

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

          }),
        ),

      },

    };

  }

async submitQuiz(
  attemptId: string,
  studentId: string,
  dto: SubmitQuizDto,
) {

  const attempt =
    await this.prisma.quizAttempt.findUnique({

      where: {
        id: attemptId,
      },

      include: {
        quiz: {
          include: {
            questions: true,
          },
        },
      },

    });


  if (!attempt) {

    throw new NotFoundException(
      'Quiz attempt not found',
    );

  }

  // Small fixed tolerance for network/clock drift between the browser
  // timer reaching zero and this request arriving at the server.
  // This is NOT a bypass: expiresAt remains the authoritative deadline
  // regardless of the autoSubmit flag.
  const EXPIRY_GRACE_PERIOD_MS = 5000;

  const isExpired =
  attempt.expiresAt !== null &&
  Date.now() >
    attempt.expiresAt.getTime() + EXPIRY_GRACE_PERIOD_MS;


  if (attempt.studentId !== studentId) {

    throw new ForbiddenException(
      'You cannot submit this quiz',
    );

  }


  if (attempt.submittedAt) {

    throw new ForbiddenException(
      'Quiz already submitted',
    );

  }

  if (isExpired) {

  throw new ForbiddenException(
    'Quiz time has expired',
  );

}

  let score = 0;


  const answers = dto.answers.map(
    (answer) => {

      const question =
        attempt.quiz.questions.find(
          (q) => q.id === answer.questionId,
        );


      if (!question) {

        throw new NotFoundException(
          'Question not found',
        );

      }


      if (
        question.correctAnswer ===
        answer.selectedAnswer
      ) {

        score += question.marks;

      }


      return {

        attemptId,

        questionId:
          answer.questionId,

        selectedAnswer:
          answer.selectedAnswer,

      };

    },
  );


  await this.prisma.studentAnswer.createMany({

    data: answers,

  });


  const updatedAttempt =
    await this.prisma.quizAttempt.update({

      where: {
        id: attemptId,
      },


      data: {

        score,

        submittedAt:
          new Date(),

      },

    });


  return {

    message:
  dto.autoSubmit
    ? 'Quiz automatically submitted'
    : 'Quiz submitted successfully',

    score:
      updatedAttempt.score,

    totalMarks:
      updatedAttempt.totalMarks,

    percentage:
      (
        (score /
        updatedAttempt.totalMarks)
        * 100
      ).toFixed(2),

    };

  }

async getStudentResults(
  studentId: string,
) {

  return this.prisma.quizAttempt.findMany({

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

          // Topics the quiz covers, so results can be filtered by topic.
          questions: {
            select: {
              topic: {
                select: { id: true, name: true },
              },
            },
          },

        },

      },

    },


    orderBy: {

      submittedAt: 'desc',

      },

    });

  }

async getQuizReview(
  attemptId: string,
  studentId: string,
) {

  const attempt =
    await this.prisma.quizAttempt.findUnique({

      where: {
        id: attemptId,
      },

      include: {

        quiz: {

          include: {

            questions: true,

            subject: true,

          },

        },

        answers: true,

      },

    });


  if (!attempt) {

    throw new NotFoundException(
      'Quiz attempt not found',
    );

  }


  if (attempt.studentId !== studentId) {

    throw new ForbiddenException(
      'You cannot access this review',
    );

  }


  if (!attempt.submittedAt) {

    throw new ForbiddenException(
      'Quiz has not been submitted yet',
    );

  }


  return {

    quizTitle:
      attempt.quiz.title,

    subject:
      attempt.quiz.subject.name,

    score:
      attempt.score,

    totalMarks:
      attempt.totalMarks,

    submittedAt:
      attempt.submittedAt,


    questions:

      attempt.quiz.questions.map(
        (question, index) => {

          const studentAnswer =
            attempt.answers.find(
              (answer) =>
                answer.questionId === question.id,
            );


          return {

            number:
              index + 1,

            question:
              question.question,


            options: {

              A:
                question.optionA,

              B:
                question.optionB,

              C:
                question.optionC,

              D:
                question.optionD,

            },


            yourAnswer:
              studentAnswer?.selectedAnswer
              ?? null,


            correctAnswer:
              question.correctAnswer,


            isCorrect:
              studentAnswer?.selectedAnswer ===
              question.correctAnswer,

          };

        }),

    };

  }

async getQuizResultsForTeacher(
  quizId: string,
  teacherId: string,
) {

  const quiz = await this.prisma.quiz.findUnique({

    where: {
      id: quizId,
    },

    include: {

      subject: true,

      class: true,

      attempts: {

        where: {

          submittedAt: {
            not: null,
          },

        },

        include: {

          student: {

            select: {

              firstName: true,
              lastName: true,

            },

          },

        },

        orderBy: {

          score: 'desc',

        },

      },

    },

  });


  if (!quiz) {

    throw new NotFoundException(
      'Quiz not found',
    );

  }


  if (quiz.teacherId !== teacherId) {

    throw new ForbiddenException(
      'You cannot access this quiz results',
    );

  }


  return {

    quiz: {

      title: quiz.title,

      subject: quiz.subject.name,

      class: quiz.class.level,

    },


    results: quiz.attempts.map(
      (attempt) => ({

        student:

          `${attempt.student.firstName} ${attempt.student.lastName}`,

        score:
          attempt.score,

        totalMarks:
          attempt.totalMarks,

        percentage:
          Math.round(
            ((attempt.score ?? 0) /
            (attempt.totalMarks ?? 0)) * 100,
          ),

        submittedAt:
          attempt.submittedAt,

      }),
    ),

    };

  }

}