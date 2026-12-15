import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateTopicDto } from './dto/create-topic.dto';
import { UpdateTopicDto } from './dto/update-topic.dto';

const TOPIC_SELECT = {
  id: true,
  name: true,
  isActive: true,
  subjectId: true,
};

@Injectable()
export class TopicsService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getSubjectTopicsForAdmin(
    schoolId: string,
    subjectId: string,
  ) {

    const subject = await this.prisma.subject.findFirst({
      where: {
        id: subjectId,
        schoolId,
      },
    });

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    return this.prisma.topic.findMany({
      where: {
        subjectId,
      },
      orderBy: {
        name: 'asc',
      },
      select: TOPIC_SELECT,
    });

  }

  async getSubjectTopicsForTeacher(
    teacherId: string,
    subjectId: string,
  ) {

    const assignment = await this.prisma.teachingAssignment.findFirst({
      where: {
        teacherId,
        subjectId,
      },
    });

    if (!assignment) {
      throw new ForbiddenException(
        'You are not assigned to teach this subject',
      );
    }

    return this.prisma.topic.findMany({
      where: {
        subjectId,
        isActive: true,
      },
      orderBy: {
        name: 'asc',
      },
      select: TOPIC_SELECT,
    });

  }

  async createTopic(
    schoolId: string,
    subjectId: string,
    dto: CreateTopicDto,
  ) {

    const subject = await this.prisma.subject.findFirst({
      where: {
        id: subjectId,
        schoolId,
      },
    });

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException(
        'Topic name cannot be empty',
      );
    }

    const existing = await this.prisma.topic.findFirst({
      where: {
        subjectId,
        name: {
          equals: name,
          mode: 'insensitive',
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        'A topic with this name already exists for this subject',
      );
    }

    return this.prisma.topic.create({
      data: {
        subjectId,
        name,
      },
      select: TOPIC_SELECT,
    });

  }

  async updateTopic(
    schoolId: string,
    topicId: string,
    dto: UpdateTopicDto,
  ) {

    const topic = await this.prisma.topic.findFirst({
      where: {
        id: topicId,
        subject: {
          schoolId,
        },
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    const data: { name?: string; isActive?: boolean } = {};

    if (dto.name !== undefined) {

      const name = dto.name.trim();

      if (!name) {
        throw new BadRequestException(
          'Topic name cannot be empty',
        );
      }

      const existing = await this.prisma.topic.findFirst({
        where: {
          subjectId: topic.subjectId,
          name: {
            equals: name,
            mode: 'insensitive',
          },
          NOT: {
            id: topicId,
          },
        },
      });

      if (existing) {
        throw new ConflictException(
          'A topic with this name already exists for this subject',
        );
      }

      data.name = name;

    }

    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    return this.prisma.topic.update({
      where: {
        id: topicId,
      },
      data,
      select: TOPIC_SELECT,
    });

  }

}
