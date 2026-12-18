import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

import {
  aggregateTopicPerformance,
  buildTopicEvidenceRows,
  SubjectTopicPerformance,
} from './topic-performance.util';

import {
  buildTimestampedTopicEvidenceRows,
  calculateStudentPerformanceIntelligence,
  type StudentPerformanceIntelligenceResult,
} from './student-performance-intelligence.util';

import {
  buildClassTimestampedTopicEvidenceRows,
  calculateClassPerformanceIntelligence,
} from './class-performance-intelligence.util';

const PERFORMANCE_ATTEMPT_SELECT = {
  id: true,
  submittedAt: true,
  quiz: {
    select: {
      subjectId: true,
      subject: { select: { name: true } },
    },
  },
  // Correctness-based analytics use objective questions only.
  answers: {
    where: { question: { kind: 'OBJECTIVE' as const } },
    select: {
      selectedAnswer: true,
      question: {
        select: {
          marks: true,
          correctAnswer: true,
          topicId: true,
          topic: { select: { id: true, name: true } },
        },
      },
    },
  },
} as const;

/**
 * Reusable Student Topic Performance aggregation.
 *
 * Authorization is the CALLER's responsibility: this service trusts
 * `studentId`/`subjectId` as given and does not itself verify that the
 * requester is allowed to see this student's data (e.g. "is this the
 * logged-in student" or "does this teacher teach this student's class").
 * No HTTP endpoint is exposed for this yet — a future controller must
 * perform that check before calling this method, the same way other
 * controllers in this codebase enforce authorization before calling their
 * services.
 */
@Injectable()
export class PerformanceService {
  constructor(private readonly prisma: PrismaService) {}

  async getStudentTopicPerformance(
    studentId: string,
    subjectId: string,
  ): Promise<SubjectTopicPerformance> {
    const subject = await this.prisma.subject.findUnique({
      where: {
        id: subjectId,
      },

      select: {
        id: true,
        name: true,
      },
    });

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        studentId,

        submittedAt: {
          not: null,
        },

        quiz: {
          subjectId,
        },
      },

      select: {
        quizId: true,

        answers: {
          where: { question: { kind: 'OBJECTIVE' as const } },

          select: {
            selectedAnswer: true,

            question: {
              select: {
                marks: true,
                correctAnswer: true,
                topicId: true,

                topic: {
                  select: {
                    id: true,
                    name: true,
                    isActive: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const evidenceRows = buildTopicEvidenceRows(attempts);

    return {
      subjectId: subject.id,
      subjectName: subject.name,
      topics: aggregateTopicPerformance(evidenceRows),
    };
  }

  /**
   * Self-scoped Student Performance Intelligence rollup: every subject and
   * topic the student has ANY submitted-quiz evidence for, grouped via the
   * real Question -> Topic -> Subject relations (never inferred from
   * names), plus deterministic Strong Areas / Focus Areas. One bulk query
   * across the student's entire submitted-attempt history; all grouping,
   * classification, and trend calculation happens in memory via the pure
   * calculateStudentPerformanceIntelligence utility — nothing is fetched
   * per-subject or per-topic.
   */
  async getStudentPerformanceIntelligence(
    studentId: string,
  ): Promise<StudentPerformanceIntelligenceResult> {
    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        studentId,
        submittedAt: { not: null },
      },
      select: PERFORMANCE_ATTEMPT_SELECT,
    });

    // submittedAt is guaranteed non-null by the where clause above.
    const rows = buildTimestampedTopicEvidenceRows(
      attempts as Array<(typeof attempts)[number] & { submittedAt: Date }>,
    );

    return calculateStudentPerformanceIntelligence(rows);
  }

  /**
   * Verifies the teacher has at least one TeachingAssignment for this
   * class and returns the subjects they are actually authorized for —
   * never every subject in the class, only the teacher's own assignments.
   * This is the single authorization gate shared by both teacher-facing
   * Performance Intelligence methods below.
   */
  private async assertTeacherClassAuthorization(
    teacherId: string,
    classId: string,
  ) {
    const assignments = await this.prisma.teachingAssignment.findMany({
      where: { teacherId, classId },
      include: { class: true, subject: true },
    });

    if (assignments.length === 0) {
      throw new ForbiddenException('You are not assigned to teach this class');
    }

    return {
      className: assignments[0].class.level,
      authorizedSubjectIds: assignments.map((a) => a.subjectId),
    };
  }

  /**
   * Shared class-level Performance Intelligence builder: given a class
   * already known (by the caller) to be in-scope, and the subjects the
   * caller is authorized to see within it, fetches the roster and every
   * submitted attempt in ONE bulk query each, then delegates all grouping/
   * classification to the pure calculateClassPerformanceIntelligence
   * utility. Used by both the Teacher (TeachingAssignment-restricted
   * subjects) and Admin (every subject in the class) call sites, so the
   * two can never calculate class intelligence differently.
   */
  private async buildClassPerformanceIntelligenceResponse(
    classId: string,
    className: string,
    authorizedSubjectIds: string[],
  ) {
    const roster = await this.prisma.user.findMany({
      where: { classId, role: 'STUDENT' },
      select: { id: true, studentId: true, firstName: true, lastName: true },
    });

    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        submittedAt: { not: null },
        quiz: { subjectId: { in: authorizedSubjectIds } },
        student: { classId, role: 'STUDENT' },
      },
      select: {
        ...PERFORMANCE_ATTEMPT_SELECT,
        studentId: true,
      },
    });

    const rows = buildClassTimestampedTopicEvidenceRows(
      attempts as Array<(typeof attempts)[number] & { submittedAt: Date }>,
    );

    const result = calculateClassPerformanceIntelligence(rows);

    const rosterById = new Map(roster.map((student) => [student.id, student]));

    return {
      class: { classId, className },
      overview: { totalStudents: roster.length, ...result.overview },
      subjects: result.subjects,
      strongAreas: result.strongAreas,
      focusAreas: result.focusAreas,
      studentsNeedingAttention: result.studentsNeedingAttention.map((entry) => {
        const student = rosterById.get(entry.studentId);
        return {
          studentId: entry.studentId,
          studentName: student
            ? `${student.firstName} ${student.lastName}`
            : 'Unknown student',
          studentCode: student?.studentId ?? null,
          weakTopicCount: entry.weakTopicCount,
          developingTopicCount: entry.developingTopicCount,
          highEvidenceWeakTopicCount: entry.highEvidenceWeakTopicCount,
          attentionTier: entry.attentionTier,
        };
      }),
    };
  }

  /**
   * Shared single-student Performance Intelligence builder. `subjectIds`
   * restricts the attempt query to those subjects when provided (the
   * Teacher call site, restricted to TeachingAssignment subjects);
   * omitting it returns every subject the student has evidence for (the
   * Admin and self-service Student call sites).
   */
  private async buildStudentPerformanceIntelligenceResponse(
    student: {
      id: string;
      studentId: string | null;
      firstName: string;
      lastName: string;
    },
    classId: string,
    className: string,
    subjectIds?: string[],
  ) {
    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        studentId: student.id,
        submittedAt: { not: null },
        ...(subjectIds ? { quiz: { subjectId: { in: subjectIds } } } : {}),
      },
      select: PERFORMANCE_ATTEMPT_SELECT,
    });

    const rows = buildTimestampedTopicEvidenceRows(
      attempts as Array<(typeof attempts)[number] & { submittedAt: Date }>,
    );

    const result = calculateStudentPerformanceIntelligence(rows);

    return {
      student: {
        studentId: student.id,
        name: `${student.firstName} ${student.lastName}`,
        studentCode: student.studentId,
      },
      classId,
      className,
      overview: result.overview,
      subjects: result.subjects,
      strongAreas: result.strongAreas,
      focusAreas: result.focusAreas,
    };
  }

  /**
   * Teacher-facing Class Performance Intelligence: class overview,
   * subject/topic rollup, Class Strong/Focus Areas, and Students Needing
   * Attention — restricted to the subjects this teacher actually holds a
   * TeachingAssignment for in this class (never every subject the class
   * offers).
   */
  async getClassPerformanceIntelligence(teacherId: string, classId: string) {
    const { className, authorizedSubjectIds } =
      await this.assertTeacherClassAuthorization(teacherId, classId);

    return this.buildClassPerformanceIntelligenceResponse(
      classId,
      className,
      authorizedSubjectIds,
    );
  }

  /**
   * Teacher-facing single-student Performance Intelligence, scoped to the
   * subjects the teacher is authorized for in this class. Reuses the exact
   * same pure calculateStudentPerformanceIntelligence the student's own
   * page uses — this is genuinely the same computation, only subject-
   * restricted by the query, so the two views can never disagree.
   */
  async getTeacherStudentPerformanceIntelligence(
    teacherId: string,
    classId: string,
    studentId: string,
  ) {
    const { className, authorizedSubjectIds } =
      await this.assertTeacherClassAuthorization(teacherId, classId);

    const student = await this.prisma.user.findFirst({
      where: { id: studentId, classId, role: 'STUDENT' },
      select: { id: true, studentId: true, firstName: true, lastName: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found in this class');
    }

    return this.buildStudentPerformanceIntelligenceResponse(
      student,
      classId,
      className,
      authorizedSubjectIds,
    );
  }

  /**
   * Admin-facing School Performance Intelligence: a school-wide overview,
   * pooled subject/topic rollup, School Strong/Focus Areas, Students
   * Needing Attention, AND a per-class comparison table — all derived from
   * exactly two bulk queries (the whole school's student roster, and every
   * submitted attempt by that roster) plus one lightweight class list.
   * School-wide numbers come from ONE call to calculateClassPerformanceIntelligence
   * over every row; the class-comparison table re-runs the same pure
   * function over each class's row subset IN MEMORY — no additional
   * database queries are issued per class. School scope is enforced
   * entirely through `schoolId`, which the controller derives from the
   * authenticated Admin's JWT — never a client-supplied parameter.
   */
  async getAdminSchoolPerformanceIntelligence(schoolId: string) {
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { id: true, name: true },
    });

    if (!school) {
      throw new NotFoundException('School not found');
    }

    const classes = await this.prisma.class.findMany({
      where: { schoolId },
      select: { id: true, level: true },
    });

    const roster = await this.prisma.user.findMany({
      where: { schoolId, role: 'STUDENT' },
      select: {
        id: true,
        studentId: true,
        firstName: true,
        lastName: true,
        classId: true,
      },
    });

    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        submittedAt: { not: null },
        student: { schoolId, role: 'STUDENT' },
      },
      select: {
        ...PERFORMANCE_ATTEMPT_SELECT,
        studentId: true,
      },
    });

    const rows = buildClassTimestampedTopicEvidenceRows(
      attempts as Array<(typeof attempts)[number] & { submittedAt: Date }>,
    );

    const schoolResult = calculateClassPerformanceIntelligence(rows);

    const rosterById = new Map(roster.map((student) => [student.id, student]));
    const classById = new Map(classes.map((c) => [c.id, c]));

    // Class comparison — the same pure function, re-run in memory on each
    // class's row subset. Zero additional database queries.
    const rosterByClassId = new Map<string, typeof roster>();
    for (const student of roster) {
      if (!student.classId) continue;
      const existing = rosterByClassId.get(student.classId) ?? [];
      existing.push(student);
      rosterByClassId.set(student.classId, existing);
    }

    const classComparison = classes.map((schoolClass) => {
      const classStudentIds = new Set(
        (rosterByClassId.get(schoolClass.id) ?? []).map((s) => s.id),
      );

      const classRows = rows.filter((row) =>
        classStudentIds.has(row.studentId),
      );
      const classResult = calculateClassPerformanceIntelligence(classRows);

      return {
        classId: schoolClass.id,
        className: schoolClass.level,
        totalStudents: classStudentIds.size,
        ...classResult.overview,
      };
    });

    return {
      school: { schoolId: school.id, schoolName: school.name },
      overview: {
        totalStudents: roster.length,
        totalClasses: classes.length,
        ...schoolResult.overview,
      },
      classes: classComparison,
      subjects: schoolResult.subjects,
      strongAreas: schoolResult.strongAreas,
      focusAreas: schoolResult.focusAreas,
      studentsNeedingAttention: schoolResult.studentsNeedingAttention.map(
        (entry) => {
          const student = rosterById.get(entry.studentId);
          const studentClass = student?.classId
            ? classById.get(student.classId)
            : undefined;
          return {
            studentId: entry.studentId,
            studentName: student
              ? `${student.firstName} ${student.lastName}`
              : 'Unknown student',
            studentCode: student?.studentId ?? null,
            classId: student?.classId ?? null,
            className: studentClass?.level ?? null,
            weakTopicCount: entry.weakTopicCount,
            developingTopicCount: entry.developingTopicCount,
            highEvidenceWeakTopicCount: entry.highEvidenceWeakTopicCount,
            attentionTier: entry.attentionTier,
          };
        },
      ),
    };
  }

  /**
   * Admin-facing Class Performance Intelligence: identical shape/logic to
   * the Teacher view, but authorized by school ownership (the class must
   * belong to the Admin's own school) rather than TeachingAssignment, and
   * covering every subject registered to the class (via ClassSubject)
   * rather than only the subjects one teacher is assigned to.
   */
  async getAdminClassPerformanceIntelligence(
    schoolId: string,
    classId: string,
  ) {
    const schoolClass = await this.prisma.class.findFirst({
      where: { id: classId, schoolId },
      select: { id: true, level: true },
    });

    if (!schoolClass) {
      throw new NotFoundException('Class not found');
    }

    const classSubjects = await this.prisma.classSubject.findMany({
      where: { classId },
      select: { subjectId: true },
    });

    return this.buildClassPerformanceIntelligenceResponse(
      classId,
      schoolClass.level,
      classSubjects.map((cs) => cs.subjectId),
    );
  }

  /**
   * Admin-facing single-student Performance Intelligence: authorized by
   * school ownership (the student must belong to the Admin's own school),
   * covering every subject the student has evidence for (Admin is not
   * restricted to any particular teacher's assignments).
   */
  async getAdminStudentPerformanceIntelligence(
    schoolId: string,
    studentId: string,
  ) {
    const student = await this.prisma.user.findFirst({
      where: { id: studentId, schoolId, role: 'STUDENT' },
      select: {
        id: true,
        studentId: true,
        firstName: true,
        lastName: true,
        classId: true,
        class: { select: { level: true } },
      },
    });

    if (!student || !student.classId || !student.class) {
      throw new NotFoundException('Student not found in this school');
    }

    return this.buildStudentPerformanceIntelligenceResponse(
      student,
      student.classId,
      student.class.level,
    );
  }
}
