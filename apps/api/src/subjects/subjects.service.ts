import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubjectDto } from './dto/create-subject.dto';

@Injectable()
export class SubjectsService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createSubject(
    schoolId: string,
    dto: CreateSubjectDto,
  ) {
    const existingSubject = await this.prisma.subject.findFirst({
      where: {
        schoolId,
        name: dto.name,
      },
    });

    if (existingSubject) {
      throw new ConflictException(
        'A subject with this name already exists for this school',
      );
    }

    return this.prisma.subject.create({
      data: {
        name: dto.name,
        schoolId,
      },
    });
  }

  async getSubjects(
    schoolId: string,
  ) {
    return this.prisma.subject.findMany({
      where: {
        schoolId,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

}