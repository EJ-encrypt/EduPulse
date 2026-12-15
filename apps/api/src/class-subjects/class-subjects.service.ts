import {
  ConflictException,
  Injectable,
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

}