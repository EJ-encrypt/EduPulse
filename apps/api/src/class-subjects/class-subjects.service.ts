import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { AssignSubjectDto } from './dto/assign-subject.dto';


@Injectable()
export class ClassSubjectsService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}


  async assignSubject(
    schoolId: string,
    dto: AssignSubjectDto,
  ) {

    const existingAssignment =
      await this.prisma.classSubject.findUnique({
        where: {
          classId_subjectId: {
            classId: dto.classId,
            subjectId: dto.subjectId,
          },
        },
      });


    if (existingAssignment) {
      throw new ConflictException(
        'Subject already assigned to this class',
      );
    }


    const classExists =
      await this.prisma.class.findFirst({
        where: {
          id: dto.classId,
          schoolId,
        },
      });


    if (!classExists) {
      throw new ConflictException(
        'Class does not belong to this school',
      );
    }


    const subjectExists =
      await this.prisma.subject.findFirst({
        where: {
          id: dto.subjectId,
          schoolId,
        },
      });


    if (!subjectExists) {
      throw new ConflictException(
        'Subject does not belong to this school',
      );
    }


    return this.prisma.classSubject.create({
      data: {
        classId: dto.classId,
        subjectId: dto.subjectId,
      },
    });
  }


  async getClassSubjects(
    schoolId: string,
    classId: string,
  ) {

    return this.prisma.classSubject.findMany({
      where: {
        classId,
        class: {
          schoolId,
        },
      },
      include: {
        subject: true,
      },
    });
  }

  /**
   * Stops a class offering a subject. Refused once quizzes or mock results
   * exist for it, so no class history is lost. The subject's teaching
   * assignments and BECE setting for the class are removed with it.
   */
  async removeSubject(
    schoolId: string,
    classId: string,
    subjectId: string,
  ) {
    const link = await this.prisma.classSubject.findFirst({
      where: { classId, subjectId, class: { schoolId } },
      select: { id: true },
    });
    if (!link) {
      throw new NotFoundException('This class does not offer that subject.');
    }

    const [quizzes, results] = await Promise.all([
      this.prisma.quiz.count({ where: { classId, subjectId } }),
      this.prisma.mockResult.count({ where: { classId, subjectId } }),
    ]);
    if (quizzes || results) {
      throw new ConflictException(
        'This subject already has quizzes or mock results in this class, so it cannot be removed.',
      );
    }

    await this.prisma.$transaction([
      this.prisma.teachingAssignment.deleteMany({ where: { classId, subjectId } }),
      this.prisma.beceSubjectConfig.deleteMany({ where: { classId, subjectId } }),
      this.prisma.classSubject.delete({ where: { id: link.id } }),
    ]);
    return { removed: true };
  }

}
