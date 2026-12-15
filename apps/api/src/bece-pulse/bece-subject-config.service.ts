import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { BeceSubjectCategory } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { SetBeceSubjectConfigDto } from './dto/set-bece-subject-config.dto';

@Injectable()
export class BeceSubjectConfigService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getClassConfig(
    schoolId: string,
    classId: string,
  ) {

    await this.assertClassInSchool(schoolId, classId);

    return this.buildClassConfigResponse(classId);

  }

  async setClassConfig(
    schoolId: string,
    classId: string,
    dto: SetBeceSubjectConfigDto,
  ) {

    await this.assertClassInSchool(schoolId, classId);

    const subjectIds = dto.subjects.map((entry) => entry.subjectId);

    const uniqueSubjectIds = new Set(subjectIds);

    if (uniqueSubjectIds.size !== subjectIds.length) {
      throw new BadRequestException(
        'Duplicate subject in configuration payload',
      );
    }

    for (const entry of dto.subjects) {

      const subject = await this.prisma.subject.findFirst({
        where: {
          id: entry.subjectId,
          schoolId,
        },
      });

      if (!subject) {
        throw new NotFoundException('Subject not found');
      }

      const classSubject = await this.prisma.classSubject.findUnique({
        where: {
          classId_subjectId: {
            classId,
            subjectId: entry.subjectId,
          },
        },
      });

      if (!classSubject) {
        throw new ForbiddenException(
          'This subject is not offered to the selected class',
        );
      }

    }

    await this.prisma.$transaction(async (tx) => {

      await tx.beceSubjectConfig.deleteMany({
        where: {
          classId,
          subjectId: {
            notIn: subjectIds,
          },
        },
      });

      for (const entry of dto.subjects) {

        await tx.beceSubjectConfig.upsert({

          where: {
            classId_subjectId: {
              classId,
              subjectId: entry.subjectId,
            },
          },

          create: {
            classId,
            subjectId: entry.subjectId,
            category: entry.category,
          },

          update: {
            category: entry.category,
          },

        });

      }

    });

    return this.buildClassConfigResponse(classId);

  }

  private async assertClassInSchool(
    schoolId: string,
    classId: string,
  ) {

    const classExists = await this.prisma.class.findFirst({
      where: {
        id: classId,
        schoolId,
      },
    });

    if (!classExists) {
      throw new NotFoundException('Class not found');
    }

  }

  /**
   * Every ClassSubject-linked subject for the class is included, whether or
   * not it has a BeceSubjectConfig row yet — `category: null` means "offered
   * to this class but not yet part of its BECE configuration," which the
   * future UI needs to render an unchecked/unconfigured subject.
   */
  private async buildClassConfigResponse(
    classId: string,
  ) {

    const classSubjects = await this.prisma.classSubject.findMany({
      where: {
        classId,
      },
      include: {
        subject: true,
      },
      orderBy: {
        subject: {
          name: 'asc',
        },
      },
    });

    const configs = await this.prisma.beceSubjectConfig.findMany({
      where: {
        classId,
      },
    });

    const categoryBySubjectId = new Map<string, BeceSubjectCategory>(
      configs.map((config) => [config.subjectId, config.category]),
    );

    return {

      classId,

      subjects: classSubjects.map((classSubject) => ({
        subjectId: classSubject.subject.id,
        subjectName: classSubject.subject.name,
        category: categoryBySubjectId.get(classSubject.subject.id) ?? null,
      })),

    };

  }

}
