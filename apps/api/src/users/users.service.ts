import {
  ConflictException,
  Injectable,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { PrismaService } from '../prisma/prisma.service';

import { CreateUserDto } from './dto/create-user.dto';

import { Role } from '@prisma/client';


@Injectable()
export class UsersService {

  constructor(
    private readonly prisma: PrismaService,
  ) {}


  async createUser(
    schoolId: string,
    dto: CreateUserDto,
  ) {

    if (dto.email) {

      const existingUser =
        await this.prisma.user.findUnique({
          where: {
            email: dto.email,
          },
        });


      if (existingUser) {

        throw new ConflictException(
          'User with this email already exists',
        );

      }

    }


    // Prevent creating privileged accounts
    // through this endpoint

    if (
      dto.role === Role.SUPER_ADMIN ||
      dto.role === Role.SCHOOL_ADMIN
    ) {

      throw new ConflictException(
        'Cannot create this role',
      );

    }


    let password: string;

    let studentId:
      string | undefined;


    if (dto.role === Role.STUDENT) {

      if (!dto.classId) {

        throw new ConflictException(
          'Student must be assigned to a class',
        );

      }


      const studentClass =
        await this.prisma.class.findFirst({

          where: {
            id: dto.classId,
            schoolId,
          },

        });


      if (!studentClass) {

        throw new ConflictException(
          'Class does not exist in this school',
        );

      }


      studentId =
        await this.generateStudentId(
          schoolId,
        );


      password =
        this.generateStudentPassword();


    } else {

      if (!dto.password) {

        throw new ConflictException(
          'Password is required',
        );

      }


      password =
        dto.password;

    }


    const passwordHash =
      await bcrypt.hash(
        password,
        12,
      );


    const user =
      await this.prisma.user.create({

        data: {

          schoolId,

          email:
            dto.email,

          studentId,

          passwordHash,

          firstName:
            dto.firstName,

          lastName:
            dto.lastName,

          role:
            dto.role,

          classId:
            dto.classId ?? null,

          isActive:
            true,

          emailVerified:
            false,

        },

        include: {
          class: true,
        },

      });


    return dto.role === Role.STUDENT

      ? {

          name:
            `${user.firstName} ${user.lastName}`,

          class:
            user.class?.level,

          studentId:
            user.studentId,

          password,

        }

      : {

          id:
            user.id,

          email:
            user.email,

          firstName:
            user.firstName,

          lastName:
            user.lastName,

          role:
            user.role,

        };

  }


  private async generateStudentId(
    schoolId: string,
  ): Promise<string> {

    const students =
      await this.prisma.user.findMany({

        where: {
          schoolId,
          role: Role.STUDENT,
        },

        select: {
          studentId: true,
        },

      });


    let highestNumber = 0;


    for (const student of students) {

      if (!student.studentId) {
        continue;
      }


      const match =
        student.studentId.match(
          /^STU-(\d+)$/,
        );


      if (!match) {
        continue;
      }


      const number =
        Number(match[1]);


      if (number > highestNumber) {
        highestNumber = number;
      }

    }


    const nextNumber =
      highestNumber + 1;


    return `STU-${String(
      nextNumber,
    ).padStart(3, '0')}`;

  }


  private generateStudentPassword(): string {

    const blockedPasswords =
      new Set([
        '12345',
        '54321',
        '11111',
        '22222',
        '33333',
        '44444',
        '55555',
        '66666',
        '77777',
        '88888',
        '99999',
        '00000',
      ]);


    let password: string;


    do {

      password =
        Math.floor(
          10000 +
          Math.random() * 90000,
        ).toString();

    } while (
      blockedPasswords.has(password)
    );


    return password;

  }

}