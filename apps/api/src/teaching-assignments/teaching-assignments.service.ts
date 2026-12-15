import {
  ConflictException,
  Injectable,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';


@Injectable()
export class TeachingAssignmentsService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}


  async createAssignment(
    schoolId: string,
    dto: CreateAssignmentDto,
  ) {

    const teacher =
      await this.prisma.user.findFirst({
        where: {
          id: dto.teacherId,
          schoolId,
          role: 'TEACHER',
        },
      });


    if (!teacher) {
      throw new ConflictException(
        'Teacher does not belong to this school',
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


    const existingAssignment =
      await this.prisma.teachingAssignment.findUnique({
        where: {
          teacherId_classId_subjectId: {
            teacherId: dto.teacherId,
            classId: dto.classId,
            subjectId: dto.subjectId,
          },
        },
      });


    if (existingAssignment) {
      throw new ConflictException(
        'This teaching assignment already exists',
      );
    }


    return this.prisma.teachingAssignment.create({
      data: {
        teacherId: dto.teacherId,
        classId: dto.classId,
        subjectId: dto.subjectId,
      },
      include: {
        teacher: true,
        class: true,
        subject: true,
      },
    });

  }

}