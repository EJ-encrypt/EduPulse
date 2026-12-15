import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterSchoolDto } from './dto/register-school.dto';
import { Role } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import { FIXED_SUBJECT_CATALOG } from '../subjects/fixed-subject-catalog';

@Injectable()
export class SchoolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async registerSchool(dto: RegisterSchoolDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: {
        email: dto.adminEmail,
      },
    });

    if (existingUser) {
      throw new ConflictException(
        'An account with this email already exists',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const result = await this.prisma.$transaction(async (tx) => {
      const school = await tx.school.create({
        data: {
          name: dto.schoolName,
        },
      });

      const admin = await tx.user.create({
        data: {
          schoolId: school.id,
          email: dto.adminEmail,
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          role: Role.SCHOOL_ADMIN,
          isActive: true,
          emailVerified: false,
        },
      });

      await tx.subject.createMany({
        data: FIXED_SUBJECT_CATALOG.map((name) => ({
          name,
          schoolId: school.id,
        })),
      });

      return {
        school,
        admin,
      };
    });

    const token = await this.jwtService.signAsync({
      sub: result.admin.id,
      schoolId: result.school.id,
      email: result.admin.email,
      role: result.admin.role,
    });

    return {
      school: result.school,
      user: {
        id: result.admin.id,
        email: result.admin.email,
        role: result.admin.role,
      },
      accessToken: token,
    };
  }

  async getActiveSchools() {
    return this.prisma.school.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async getSchoolDashboard(
  schoolId: string,
) {


  const school =
    await this.prisma.school.findUnique({

      where: {
        id: schoolId,
      },

      select: {

        name: true,

      },

    });


  if (!school) {

    throw new NotFoundException(
      'School not found',
    );

  }



  const students =
    await this.prisma.user.count({

      where: {

        schoolId,

        role: Role.STUDENT,

      },

    });



  const teachers =
    await this.prisma.user.count({

      where: {

        schoolId,

        role: Role.TEACHER,

      },

    });



  const classes =
    await this.prisma.class.count({

      where: {

        schoolId,

      },

    });



  const subjects =
    await this.prisma.subject.count({

      where: {

        schoolId,

      },

    });



  const attempts =
    await this.prisma.quizAttempt.findMany({

      where: {

        quiz: {

          class: {
            schoolId,
          },

        },

        submittedAt: {

          not: null,

        },

      },

      select: {

        score: true,

        totalMarks: true,

      },

    });



  let totalPercentage = 0;


  for (const attempt of attempts) {

    totalPercentage +=
      (
        ((attempt.score ?? 0)
        /
        attempt.totalMarks)
        * 100
      );

  }



  const averagePercentage =
    attempts.length > 0

      ?

      Number(

        (
          totalPercentage /
          attempts.length

        ).toFixed(2)

      )

      :

      0;



  return {

    school: {

      name:
        school.name,

    },


    summary: {

      students,

      teachers,

      classes,

      subjects,

    },


    performance: {

      quizzesTaken:
        attempts.length,

      averagePercentage,

    },

  };


  }

  async getSchoolTeachers(
  schoolId: string,
) {

  const teachers =
    await this.prisma.user.findMany({

      where: {

        schoolId,

        role: Role.TEACHER,

      },


      select: {

        id: true,

        firstName: true,

        lastName: true,

        email: true,

        isActive: true,


        teachingAssignments: {

          include: {

            subject: {

              select: {

                name: true,

              },

            },

            class: {

              select: {

                level: true,

              },

            },

          },

        },

      },


      orderBy: {

        createdAt: 'desc',

      },

    });



  return teachers.map(
    (teacher) => ({

      id:
        teacher.id,

      name:
        `${teacher.firstName} ${teacher.lastName}`,

      email:
        teacher.email,

      isActive:
        teacher.isActive,


      teachingAssignments:

        teacher.teachingAssignments.map(
          (assignment) => ({
            classId: assignment.classId,
            className: assignment.class.level,
            subjectId: assignment.subjectId,
            subjectName: assignment.subject.name,
          }),
        ),

    }),
  );


  }

  async getSchoolStudents(
  schoolId: string,
) {


  const students =
    await this.prisma.user.findMany({

      where: {

        schoolId,

        role: Role.STUDENT,

      },


      select: {

        id: true,

        studentId: true,

        firstName: true,

        lastName: true,

        isActive: true,


        class: {

          select: {

            level: true,

          },

        },

      },


      orderBy: {

        createdAt: 'desc',

      },

    });



  return students.map(
    (student) => ({

      id:
        student.id,

      studentId:
        student.studentId,

      name:
        `${student.firstName}
        ${student.lastName}`,

      class:
        student.class?.level ?? null,

      isActive:
        student.isActive,

    }),
  );


  }

}