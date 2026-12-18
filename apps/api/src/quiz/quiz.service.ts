import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { QuestionKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

import { CreateQuizDto } from './dto/create-quiz.dto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { SubmitQuizDto } from './dto/submit-quiz.dto';
import { MarkAttemptDto } from './dto/mark-attempt.dto';

@Injectable()
export class QuizService {
  constructor(private readonly prisma: PrismaService) {}

  async createQuiz(teacherId: string, dto: CreateQuizDto) {
    const teachingAssignment = await this.prisma.teachingAssignment.findUnique({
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

        durationMinutes: dto.durationMinutes,

        totalMarks: 0,

        countsForLeaderboard: dto.countsForLeaderboard,

        teacherId,

        classId: dto.classId,

        subjectId: dto.subjectId,
      },
    });
  }

  async createQuestion(
    quizId: string,
    teacherId: string,
    dto: CreateQuestionDto,
  ) {
    const quiz = await this.prisma.quiz.findUnique({
      where: {
        id: quizId,
      },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    if (quiz.teacherId !== teacherId) {
      throw new ForbiddenException(
        'You are not allowed to add questions to this quiz',
      );
    }

    if (quiz.isPublished) {
      throw new ForbiddenException('Cannot add questions to a published quiz');
    }

    const topic = await this.prisma.topic.findUnique({
      where: {
        id: dto.topicId,
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    if (topic.subjectId !== quiz.subjectId) {
      throw new ForbiddenException(
        "The selected topic does not belong to this quiz's subject",
      );
    }

    if (!topic.isActive) {
      throw new ForbiddenException('The selected topic is not active');
    }

    const isTheory = dto.kind === QuestionKind.THEORY;

    return this.prisma.$transaction(async (tx) => {
      const question = await tx.question.create({
        data: {
          quizId,

          kind: isTheory ? QuestionKind.THEORY : QuestionKind.OBJECTIVE,

          question: dto.question,

          topicId: dto.topicId,

          // THEORY questions have no options; see the Question model.
          optionA: isTheory ? '' : dto.optionA,

          optionB: isTheory ? '' : dto.optionB,

          optionC: isTheory ? '' : dto.optionC,

          optionD: isTheory ? '' : dto.optionD,

          correctAnswer: isTheory ? 0 : dto.correctAnswer,

          markingGuide: dto.markingGuide?.trim() || null,

          marks: dto.marks,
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

  async publishQuiz(quizId: string, teacherId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: {
        id: quizId,
      },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    if (quiz.teacherId !== teacherId) {
      throw new ForbiddenException('You are not allowed to publish this quiz');
    }

    const questionCount = await this.prisma.question.count({
      where: {
        quizId,
      },
    });

    if (questionCount === 0) {
      throw new ForbiddenException('Cannot publish a quiz with no questions');
    }

    return this.prisma.quiz.update({
      where: {
        id: quizId,
      },

      data: {
        isPublished: true,
      },
    });
  }

  async getTeacherQuizzes(teacherId: string) {
    const quizzes = await this.prisma.quiz.findMany({
      where: {
        teacherId,
      },

      include: {
        questions: true,

        class: true,

        subject: true,
      },

      orderBy: {
        createdAt: 'desc',
      },
    });

    // How many students took each quiz, out of the class (active students,
    // plus anyone who took it before leaving). Each student counts once.
    const quizIds = quizzes.map((q) => q.id);
    const classIds = [...new Set(quizzes.map((q) => q.classId))];
    const [takers, students] = await Promise.all([
      this.prisma.quizAttempt.groupBy({
        by: ['quizId', 'studentId'],
        where: { quizId: { in: quizIds }, submittedAt: { not: null } },
      }),
      this.prisma.user.findMany({
        where: { classId: { in: classIds }, role: 'STUDENT', isActive: true },
        select: { id: true, classId: true },
      }),
    ]);

    return quizzes.map((quiz) => {
      const active = new Set(
        students.filter((st) => st.classId === quiz.classId).map((st) => st.id),
      );
      const took = takers.filter((t) => t.quizId === quiz.id);
      const left = took.filter((t) => !active.has(t.studentId)).length;
      return {
        ...quiz,
        participation: { took: took.length, classSize: active.size + left },
      };
    });
  }

  async getStudentQuizzes(studentId: string) {
    const student = await this.prisma.user.findUnique({
      where: {
        id: studentId,
      },

      select: {
        classId: true,
      },
    });

    if (!student || !student.classId) {
      throw new NotFoundException('Student class not found');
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

  async startQuiz(quizId: string, studentId: string) {
    const quiz = await this.prisma.quiz.findUnique({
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
      throw new NotFoundException('Quiz not found');
    }

    if (!quiz.isPublished) {
      throw new ForbiddenException('Quiz is not available');
    }

    const student = await this.prisma.user.findUnique({
      where: {
        id: studentId,
      },

      select: {
        classId: true,
      },
    });

    if (!student || student.classId !== quiz.classId) {
      throw new ForbiddenException('You cannot access this quiz');
    }

    if (quiz.type === 'TEST') {
      const existingAttempt = await this.prisma.quizAttempt.findFirst({
        where: {
          quizId,

          studentId,
        },
      });

      if (existingAttempt) {
        throw new ForbiddenException('You have already attempted this test');
      }
    }

    const startedAt = new Date();

    const expiresAt = quiz.durationMinutes
      ? new Date(startedAt.getTime() + quiz.durationMinutes * 60 * 1000)
      : null;

    const attempt = await this.prisma.quizAttempt.create({
      data: {
        quizId,

        studentId,

        totalMarks: quiz.totalMarks,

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

        durationMinutes: quiz.durationMinutes,

        totalMarks: quiz.totalMarks,

        className: quiz.class.level,

        subjectName: quiz.subject.name,

        questions: quiz.questions.map((question) => ({
          id: question.id,

          kind: question.kind,

          marks: question.marks,

          question: question.question,

          optionA: question.optionA,

          optionB: question.optionB,

          optionC: question.optionC,

          optionD: question.optionD,
        })),
      },
    };
  }

  async submitQuiz(attemptId: string, studentId: string, dto: SubmitQuizDto) {
    const attempt = await this.prisma.quizAttempt.findUnique({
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
      throw new NotFoundException('Quiz attempt not found');
    }

    // Small fixed tolerance for network/clock drift between the browser
    // timer reaching zero and this request arriving at the server.
    // This is NOT a bypass: expiresAt remains the authoritative deadline
    // regardless of the autoSubmit flag.
    const EXPIRY_GRACE_PERIOD_MS = 5000;

    const isExpired =
      attempt.expiresAt !== null &&
      Date.now() > attempt.expiresAt.getTime() + EXPIRY_GRACE_PERIOD_MS;

    if (attempt.studentId !== studentId) {
      throw new ForbiddenException('You cannot submit this quiz');
    }

    if (attempt.submittedAt) {
      throw new ForbiddenException('Quiz already submitted');
    }

    if (isExpired) {
      throw new ForbiddenException('Quiz time has expired');
    }

    let score = 0;
    let pendingMarking = false;

    const answered = new Set<string>();

    const answers: {
      attemptId: string;
      questionId: string;
      selectedAnswer: number;
      textAnswer?: string;
      awardedMarks?: number | null;
    }[] = dto.answers.map((answer) => {
      const question = attempt.quiz.questions.find(
        (q) => q.id === answer.questionId,
      );
      if (!question) {
        throw new NotFoundException('Question not found');
      }
      answered.add(question.id);

      if (question.kind === QuestionKind.THEORY) {
        const text = answer.textAnswer?.trim() ?? '';
        // A blank written answer gets 0 straight away; anything else waits
        // for the teacher.
        if (text) pendingMarking = true;
        return {
          attemptId,
          questionId: question.id,
          selectedAnswer: 0,
          textAnswer: text,
          awardedMarks: text ? null : 0,
        };
      }

      if (answer.selectedAnswer === undefined) {
        throw new BadRequestException(
          'Choose an option for every objective question you answer',
        );
      }
      if (question.correctAnswer === answer.selectedAnswer) {
        score += question.marks;
      }
      return {
        attemptId,
        questionId: question.id,
        selectedAnswer: answer.selectedAnswer,
      };
    });

    // Unanswered theory questions are recorded as blank with 0 marks, so the
    // teacher's marking list is complete.
    for (const question of attempt.quiz.questions) {
      if (question.kind === QuestionKind.THEORY && !answered.has(question.id)) {
        answers.push({
          attemptId,
          questionId: question.id,
          selectedAnswer: 0,
          textAnswer: '',
          awardedMarks: 0,
        });
      }
    }

    await this.prisma.studentAnswer.createMany({
      data: answers,
    });

    const updatedAttempt = await this.prisma.quizAttempt.update({
      where: {
        id: attemptId,
      },

      data: {
        score,

        pendingMarking,

        submittedAt: new Date(),
      },
    });

    return {
      message: dto.autoSubmit
        ? 'Quiz automatically submitted'
        : 'Quiz submitted successfully',

      score: updatedAttempt.score,

      pendingMarking,

      totalMarks: updatedAttempt.totalMarks,

      percentage: ((score / updatedAttempt.totalMarks) * 100).toFixed(2),
    };
  }

  async getStudentResults(studentId: string) {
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

  async getQuizReview(attemptId: string, studentId: string) {
    const attempt = await this.prisma.quizAttempt.findUnique({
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
      throw new NotFoundException('Quiz attempt not found');
    }

    if (attempt.studentId !== studentId) {
      throw new ForbiddenException('You cannot access this review');
    }

    if (!attempt.submittedAt) {
      throw new ForbiddenException('Quiz has not been submitted yet');
    }

    return {
      quizTitle: attempt.quiz.title,

      subject: attempt.quiz.subject.name,

      score: attempt.score,

      totalMarks: attempt.totalMarks,

      pendingMarking: attempt.pendingMarking,

      submittedAt: attempt.submittedAt,

      questions: attempt.quiz.questions.map((question, index) => {
        const studentAnswer = attempt.answers.find(
          (answer) => answer.questionId === question.id,
        );

        if (question.kind === QuestionKind.THEORY) {
          const marked =
            studentAnswer?.awardedMarks !== null &&
            studentAnswer?.awardedMarks !== undefined;
          return {
            number: index + 1,
            kind: question.kind,
            question: question.question,
            marks: question.marks,
            yourText: studentAnswer?.textAnswer ?? '',
            awardedMarks: marked ? studentAnswer.awardedMarks : null,
            feedback: marked ? studentAnswer.feedback : null,
            // The marking guide is shown only once the answer is marked.
            markingGuide: marked ? question.markingGuide : null,
          };
        }

        return {
          number: index + 1,

          kind: question.kind,

          question: question.question,

          options: {
            A: question.optionA,

            B: question.optionB,

            C: question.optionC,

            D: question.optionD,
          },

          yourAnswer: studentAnswer?.selectedAnswer ?? null,

          correctAnswer: question.correctAnswer,

          isCorrect: studentAnswer?.selectedAnswer === question.correctAnswer,
        };
      }),
    };
  }

  async getQuizResultsForTeacher(quizId: string, teacherId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: {
        id: quizId,
      },

      include: {
        questions: {
          where: { kind: QuestionKind.THEORY },
          select: { id: true },
        },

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
      throw new NotFoundException('Quiz not found');
    }

    if (quiz.teacherId !== teacherId) {
      throw new ForbiddenException('You cannot access this quiz results');
    }

    return {
      quiz: {
        title: quiz.title,

        theoryQuestions: quiz.questions.length,

        subject: quiz.subject.name,

        class: quiz.class.level,
      },

      // Practice quizzes can be retaken: show each student's latest
      // submission once, matching the "Took it" count.
      results: latestPerStudent(quiz.attempts).map((attempt) => ({
        attemptId: attempt.id,

        pendingMarking: attempt.pendingMarking,

        student: `${attempt.student.firstName} ${attempt.student.lastName}`,

        score: attempt.score,

        totalMarks: attempt.totalMarks,

        percentage:
          attempt.totalMarks > 0
            ? Math.round(((attempt.score ?? 0) / attempt.totalMarks) * 100)
            : 0,

        submittedAt: attempt.submittedAt,
      })),
    };
  }

  /** The theory answers in one submitted attempt, for the quiz's teacher. */
  async getAttemptForMarking(attemptId: string, teacherId: string) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        student: {
          select: { firstName: true, lastName: true, studentId: true },
        },
        quiz: {
          select: {
            id: true,
            title: true,
            teacherId: true,
            questions: {
              where: { kind: QuestionKind.THEORY },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
        answers: { where: { question: { kind: QuestionKind.THEORY } } },
      },
    });
    if (!attempt || !attempt.submittedAt)
      throw new NotFoundException('Submission not found');
    if (attempt.quiz.teacherId !== teacherId)
      throw new ForbiddenException('You cannot mark this quiz');

    return {
      attemptId: attempt.id,
      quizId: attempt.quiz.id,
      quizTitle: attempt.quiz.title,
      student: `${attempt.student.firstName} ${attempt.student.lastName}`,
      studentCode: attempt.student.studentId,
      score: attempt.score,
      totalMarks: attempt.totalMarks,
      pendingMarking: attempt.pendingMarking,
      questions: attempt.quiz.questions.map((q) => {
        const a = attempt.answers.find((x) => x.questionId === q.id);
        return {
          questionId: q.id,
          question: q.question,
          marks: q.marks,
          markingGuide: q.markingGuide,
          textAnswer: a?.textAnswer ?? '',
          awardedMarks: a?.awardedMarks ?? null,
          feedback: a?.feedback ?? null,
        };
      }),
    };
  }

  /**
   * Saves the teacher's marks for theory answers and recalculates the
   * attempt score (objective marks + theory marks). Marking can be saved in
   * parts; the attempt stops being pending once every theory answer has marks.
   */
  async markAttempt(attemptId: string, teacherId: string, dto: MarkAttemptDto) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: { select: { teacherId: true } },
        answers: {
          include: {
            question: {
              select: { kind: true, marks: true, correctAnswer: true },
            },
          },
        },
      },
    });
    if (!attempt || !attempt.submittedAt)
      throw new NotFoundException('Submission not found');
    if (attempt.quiz.teacherId !== teacherId)
      throw new ForbiddenException('You cannot mark this quiz');

    const byQuestion = new Map(attempt.answers.map((a) => [a.questionId, a]));
    for (const mark of dto.marks) {
      const answer = byQuestion.get(mark.questionId);
      if (!answer || answer.question.kind !== QuestionKind.THEORY) {
        throw new BadRequestException(
          'You can only mark theory answers in this submission',
        );
      }
      if (mark.awardedMarks > answer.question.marks) {
        throw new BadRequestException(
          `That question is worth at most ${answer.question.marks} marks`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      for (const mark of dto.marks) {
        const answer = byQuestion.get(mark.questionId)!;
        await tx.studentAnswer.update({
          where: { id: answer.id },
          data: {
            awardedMarks: mark.awardedMarks,
            feedback: mark.feedback?.trim() || null,
          },
        });
        answer.awardedMarks = mark.awardedMarks;
      }

      let score = 0;
      let pending = false;
      for (const a of attempt.answers) {
        if (a.question.kind === QuestionKind.THEORY) {
          if (a.awardedMarks === null) pending = true;
          else score += a.awardedMarks;
        } else if (a.selectedAnswer === a.question.correctAnswer) {
          score += a.question.marks;
        }
      }

      const updated = await tx.quizAttempt.update({
        where: { id: attemptId },
        data: { score, pendingMarking: pending },
      });
      return {
        score: updated.score,
        totalMarks: updated.totalMarks,
        pendingMarking: updated.pendingMarking,
      };
    });
  }
}

/**
 * Keeps each student's most recent submitted attempt, preserving the order
 * of the input (already sorted by score).
 */
function latestPerStudent<
  T extends { studentId: string; submittedAt: Date | null },
>(attempts: T[]): T[] {
  const latest = new Map<string, T>();
  for (const a of attempts) {
    const seen = latest.get(a.studentId);
    if (
      !seen ||
      (a.submittedAt?.getTime() ?? 0) > (seen.submittedAt?.getTime() ?? 0)
    ) {
      latest.set(a.studentId, a);
    }
  }
  const keep = new Set(latest.values());
  return attempts.filter((a) => keep.has(a));
}
