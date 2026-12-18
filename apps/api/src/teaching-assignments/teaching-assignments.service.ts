import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { SetAssignmentsDto } from './dto/set-assignments.dto';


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

  /**
   * Replaces everything a teacher is assigned to with the given
   * class-subject pairs: new pairs are added, missing ones removed. The
   * teacher's existing quizzes are kept either way.
   */
  async setTeacherAssignments(
    schoolId: string,
    teacherId: string,
    dto: SetAssignmentsDto,
  ) {
    const teacher = await this.prisma.user.findFirst({
      where: { id: teacherId, schoolId, role: 'TEACHER' },
      select: { id: true },
    });
    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }

    const wanted = new Map(
      dto.assignments.map((a) => [`${a.classId}::${a.subjectId}`, a]),
    );
    const classIds = [...new Set(dto.assignments.map((a) => a.classId))];
    const subjectIds = [...new Set(dto.assignments.map((a) => a.subjectId))];
    const [classCount, subjectCount] = await Promise.all([
      this.prisma.class.count({ where: { id: { in: classIds }, schoolId } }),
      this.prisma.subject.count({ where: { id: { in: subjectIds }, schoolId } }),
    ]);
    if (classCount !== classIds.length || subjectCount !== subjectIds.length) {
      throw new BadRequestException('Every class and subject must belong to your school.');
    }

    const current = await this.prisma.teachingAssignment.findMany({
      where: { teacherId },
      select: { id: true, classId: true, subjectId: true },
    });
    const currentKeys = new Set(current.map((a) => `${a.classId}::${a.subjectId}`));
    const toRemove = current.filter((a) => !wanted.has(`${a.classId}::${a.subjectId}`));
    const toAdd = [...wanted.entries()]
      .filter(([key]) => !currentKeys.has(key))
      .map(([, a]) => a);

    await this.prisma.$transaction([
      this.prisma.teachingAssignment.deleteMany({
        where: { id: { in: toRemove.map((a) => a.id) } },
      }),
      this.prisma.teachingAssignment.createMany({
        data: toAdd.map((a) => ({ teacherId, classId: a.classId, subjectId: a.subjectId })),
        skipDuplicates: true,
      }),
    ]);

    return { added: toAdd.length, removed: toRemove.length };
  }

}
