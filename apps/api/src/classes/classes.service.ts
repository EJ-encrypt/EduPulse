import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClassDto } from './dto/create-class.dto';

/** Register order: surname, then first name, A to Z. */
const REGISTER_ORDER = [{ lastName: 'asc' as const }, { firstName: 'asc' as const }];

@Injectable()
export class ClassesService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createClass(
    schoolId: string,
    dto: CreateClassDto,
  ) {
    return this.prisma.class.create({
      data: {
        level: dto.level,
        schoolId,
      },
    });
  }

  /**
   * The school's classes, each with its number on roll and the first name
   * on its register (surname first, alphabetical, like a school register).
   */
  async getClasses(
    schoolId: string,
  ) {
    const classes = await this.prisma.class.findMany({
      where: { schoolId },
      orderBy: { level: 'asc' },
      include: {
        students: {
          where: { role: 'STUDENT', isActive: true },
          select: { firstName: true, lastName: true },
          orderBy: REGISTER_ORDER,
        },
        _count: { select: { subjects: true } },
      },
    });

    return classes.map(({ students, _count, ...cls }) => ({
      ...cls,
      studentCount: students.length,
      subjectCount: _count.subjects,
      firstStudent: students[0] ? `${students[0].lastName} ${students[0].firstName}` : null,
    }));
  }

  async getClassDetails(
  schoolId: string,
  classId: string,
) {

  const classDetails =
    await this.prisma.class.findFirst({
      where: {
        id: classId,
        schoolId,
      },

      include: {
        students: {
          where: { role: 'STUDENT' },
          select: {
            id: true,
            studentId: true,
            firstName: true,
            lastName: true,
            isActive: true,
          },
          orderBy: REGISTER_ORDER,
        },

        subjects: {
          include: {
            subject: true,
          },
        },

        teachingAssignments: {
          include: {
            teacher: {
              select: {
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });


  if (!classDetails) {
    throw new NotFoundException(
      'Class not found',
    );
  }


  return {
    id: classDetails.id,
    level: classDetails.level,

    students: classDetails.students,

    subjects:
      classDetails.subjects.map(
        (classSubject) => {

          const teachingAssignment =
            classDetails.teachingAssignments.find(
              (assignment) =>
                assignment.subjectId ===
                classSubject.subjectId,
            );

          return {
            id: classSubject.subject.id,

            name: classSubject.subject.name,

            teacher:
              teachingAssignment?.teacher ?? null,
          };

        },
      ),
  };

}

async getSubjectPerformance(
  schoolId: string,
  classId: string,
  subjectId: string,
) {

  const classSubject =
    await this.prisma.classSubject.findFirst({
      where: {
        classId,
        subjectId,
        class: {
          schoolId,
        },
      },
      include: {
        class: true,
        subject: true,
      },
    });

  if (!classSubject) {
    throw new NotFoundException(
      'This class does not offer the selected subject',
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
                      (attempt.score /
                        attempt.totalMarks) *
                      100
                    ).toFixed(2),
                  )
                : 0;

            totalPercentage += percentage;
            quizCount++;

            return {
              quizId: attempt.quiz.id,
              quizTitle: attempt.quiz.title,
              score: `${attempt.score ?? 0}/${attempt.totalMarks ?? 0}`,
              percentage,
              submittedAt: attempt.submittedAt,
            };

          },
        );

      return {
        studentId: student.id,
        studentCode: student.studentId,
        name: `${student.firstName} ${student.lastName}`,
        averagePercentage:
          quizCount > 0
            ? Number(
                (totalPercentage / quizCount).toFixed(2),
              )
            : 0,
        quizzesTaken: quizCount,
        quizHistory,
      };

    });

  return {
    classId: classSubject.class.id,
    className: classSubject.class.level,
    subjectId: classSubject.subject.id,
    subjectName: classSubject.subject.name,
    students: studentPerformance,
  };

}

}