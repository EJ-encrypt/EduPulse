import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { bandForPercentage, TOPIC_MASTERY } from '../performance/topic-mastery';
import type { PracticeAnswer } from '../practice/practice.service';
import {
  AGGREGATE_BANDS,
  bandCounts,
  getClassMockStandings,
} from './mock-standings';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Fewer answered questions than this and a topic is not classified. */
export const MIN_TOPIC_ANSWERS = TOPIC_MASTERY.MIN_QUESTIONS;
/** Average below this (percent) marks a student as needing support. */
export const SUPPORT_THRESHOLD = 50;

type TopicStatus =
  'weak' | 'developing' | 'proficient' | 'strong' | 'not_enough_data';

function pct(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function avg(values: number[]) {
  return values.length
    ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
    : null;
}

function topicStatus(correct: number, answered: number): TopicStatus {
  if (answered < MIN_TOPIC_ANSWERS) return 'not_enough_data';
  // Unrounded, so 69.6% is not pushed over the 70% line.
  return bandForPercentage(
    (correct / answered) * 100,
  ).toLowerCase() as TopicStatus;
}

function attemptPercent(a: { score: number | null; totalMarks: number }) {
  return pct(a.score ?? 0, a.totalMarks);
}

@Injectable()
export class InsightsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Student ────────────────────────────────────────────────────────────

  /**
   * The student's class position in every finalized Mock, from Mock results
   * only. Other students' names and aggregates are never returned.
   */
  async getStudentStanding(studentId: string) {
    const student = await this.prisma.user.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        studentId: true,
        classId: true,
        class: { select: { level: true } },
        school: { select: { name: true } },
      },
    });
    if (!student) throw new NotFoundException('Student not found');

    const standings = student.classId
      ? await getClassMockStandings(this.prisma, student.classId)
      : [];

    const mocks = standings.map((m) => {
      const own = m.students.find((s) => s.studentId === studentId) ?? null;
      return {
        mockId: m.mockId,
        mockNumber: m.mockNumber,
        name: m.name,
        date: m.date,
        classSize: m.students.length,
        classAverage: m.classAverage,
        classBest: m.best,
        aggregate: own?.aggregate ?? null,
        position: own?.position ?? null,
        // The whole class ranking, so students can see who is above and
        // below them. Only names, positions and aggregates are shared.
        ranking: m.students.map((s) => ({
          position: s.position,
          name: s.name,
          aggregate: s.aggregate,
          isYou: s.studentId === studentId,
        })),
      };
    });

    const taken = mocks.filter((m) => m.aggregate !== null);
    const latest = taken.at(-1) ?? null;
    const previous = taken.length > 1 ? taken[taken.length - 2] : null;

    return {
      student: {
        name: `${student.firstName} ${student.lastName}`,
        studentId: student.studentId,
        className: student.class?.level ?? null,
        schoolName: student.school?.name ?? null,
      },
      latest,
      // Positive = moved up the class (a smaller position number).
      positionChange:
        latest && previous && latest.position && previous.position
          ? previous.position - latest.position
          : null,
      // Positive = improved (a smaller aggregate).
      aggregateChange:
        latest && previous ? previous.aggregate! - latest.aggregate! : null,
      mocks,
    };
  }

  /** Topic accuracy from quiz answers and practice answers, weakest first. */
  async getStudentWeakAreas(studentId: string) {
    const quizAnswers = await this.prisma.studentAnswer.findMany({
      // Topic accuracy uses objective questions; theory is marked separately.
      where: {
        attempt: { studentId, submittedAt: { not: null } },
        question: { kind: 'OBJECTIVE' },
      },
      select: {
        selectedAnswer: true,
        question: {
          select: {
            correctAnswer: true,
            topic: { select: { name: true } },
            quiz: { select: { subject: { select: { id: true, name: true } } } },
          },
        },
      },
    });

    const practice = await this.prisma.practiceAttempt.findMany({
      where: { studentId },
      select: { answers: true, subject: { select: { id: true, name: true } } },
    });
    const practiceAnswers = practice.flatMap((p) =>
      (p.answers as unknown as PracticeAnswer[]).map((a) => ({
        ...a,
        subject: p.subject,
      })),
    );
    const pastQuestions = await this.prisma.pastQuestion.findMany({
      where: {
        id: { in: [...new Set(practiceAnswers.map((a) => a.questionId))] },
      },
      select: { id: true, topic: true },
    });
    const topicOf = new Map(pastQuestions.map((q) => [q.id, q.topic]));

    type Bucket = {
      subjectId: string;
      subject: string;
      topic: string;
      quiz: { answered: number; correct: number };
      practice: { answered: number; correct: number };
    };
    const buckets = new Map<string, Bucket>();
    const bucket = (subject: { id: string; name: string }, topic: string) => {
      const key = `${subject.id}::${topic}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          subjectId: subject.id,
          subject: subject.name,
          topic,
          quiz: { answered: 0, correct: 0 },
          practice: { answered: 0, correct: 0 },
        };
        buckets.set(key, b);
      }
      return b;
    };

    for (const a of quizAnswers) {
      const topic = a.question.topic?.name;
      if (!topic) continue;
      const b = bucket(a.question.quiz.subject, topic);
      b.quiz.answered += 1;
      if (a.selectedAnswer === a.question.correctAnswer) b.quiz.correct += 1;
    }
    for (const a of practiceAnswers) {
      const topic = topicOf.get(a.questionId);
      if (!topic) continue;
      const b = bucket(a.subject, topic);
      b.practice.answered += 1;
      if (a.correct) b.practice.correct += 1;
    }

    const topics = [...buckets.values()].map((b) => {
      const answered = b.quiz.answered + b.practice.answered;
      const correct = b.quiz.correct + b.practice.correct;
      return {
        ...b,
        answered,
        accuracy: pct(correct, answered),
        quizAccuracy: b.quiz.answered
          ? pct(b.quiz.correct, b.quiz.answered)
          : null,
        practiceAccuracy: b.practice.answered
          ? pct(b.practice.correct, b.practice.answered)
          : null,
        status: topicStatus(correct, answered),
      };
    });

    const order: Record<TopicStatus, number> = {
      weak: 0,
      developing: 1,
      proficient: 2,
      strong: 3,
      not_enough_data: 4,
    };
    topics.sort(
      (a, b) => order[a.status] - order[b.status] || a.accuracy - b.accuracy,
    );

    return {
      minAnswers: MIN_TOPIC_ANSWERS,
      summary: {
        weak: topics.filter((t) => t.status === 'weak').length,
        developing: topics.filter((t) => t.status === 'developing').length,
        proficient: topics.filter((t) => t.status === 'proficient').length,
        strong: topics.filter((t) => t.status === 'strong').length,
      },
      topics,
    };
  }

  // ── Teacher ────────────────────────────────────────────────────────────

  private async assertTeaches(
    teacherId: string,
    classId: string,
    subjectId: string,
  ) {
    const assignment = await this.prisma.teachingAssignment.findUnique({
      where: { teacherId_classId_subjectId: { teacherId, classId, subjectId } },
      include: { class: true, subject: true },
    });
    if (!assignment) {
      throw new ForbiddenException(
        'You are not assigned to teach this class and subject',
      );
    }
    return assignment;
  }

  /** Real figures for one class + subject, for the teacher dashboard. */
  async getTeacherClassSubject(
    teacherId: string,
    classId: string,
    subjectId: string,
  ) {
    const assignment = await this.assertTeaches(teacherId, classId, subjectId);

    const students = await this.prisma.user.findMany({
      where: { classId, role: 'STUDENT', isActive: true },
      select: { id: true, studentId: true, firstName: true, lastName: true },
      orderBy: { firstName: 'asc' },
    });
    const studentIds = students.map((s) => s.id);

    const quizzes = await this.prisma.quiz.findMany({
      where: { classId, subjectId, isPublished: true },
      select: { id: true, title: true, createdAt: true, totalMarks: true },
      orderBy: { createdAt: 'desc' },
    });

    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        quizId: { in: quizzes.map((q) => q.id) },
        studentId: { in: studentIds },
        submittedAt: { not: null },
      },
      select: {
        id: true,
        quizId: true,
        studentId: true,
        score: true,
        totalMarks: true,
        submittedAt: true,
      },
    });

    // Per student
    const perStudent = students.map((s) => {
      const mine = attempts.filter((a) => a.studentId === s.id);
      return {
        studentId: s.id,
        studentCode: s.studentId,
        name: `${s.firstName} ${s.lastName}`,
        quizzesTaken: mine.length,
        average: avg(mine.map(attemptPercent)),
      };
    });
    const withScores = perStudent.filter((s) => s.average !== null);
    const ranked = [...withScores].sort((a, b) => b.average! - a.average!);

    // Topics, from answers to this class's quizzes
    const answers = await this.prisma.studentAnswer.findMany({
      where: {
        attemptId: { in: attempts.map((a) => a.id) },
        question: { kind: 'OBJECTIVE' },
      },
      select: {
        selectedAnswer: true,
        question: {
          select: { correctAnswer: true, topic: { select: { name: true } } },
        },
      },
    });
    const topicMap = new Map<string, { answered: number; correct: number }>();
    for (const a of answers) {
      const name = a.question.topic?.name ?? 'Untagged';
      const t = topicMap.get(name) ?? { answered: 0, correct: 0 };
      t.answered += 1;
      if (a.selectedAnswer === a.question.correctAnswer) t.correct += 1;
      topicMap.set(name, t);
    }
    const topics = [...topicMap.entries()]
      .map(([topic, t]) => ({
        topic,
        answered: t.answered,
        accuracy: pct(t.correct, t.answered),
        status: topicStatus(t.correct, t.answered),
      }))
      .sort((a, b) => a.accuracy - b.accuracy);

    // Recent quizzes
    const recentQuizzes = quizzes.slice(0, 5).map((q) => {
      const qa = attempts.filter((a) => a.quizId === q.id);
      return {
        quizId: q.id,
        title: q.title,
        createdAt: q.createdAt,
        submissions: qa.length,
        average: avg(qa.map(attemptPercent)),
      };
    });

    // Practice in this subject
    const since = new Date(Date.now() - 7 * DAY_MS);
    const practice = await this.prisma.practiceAttempt.findMany({
      where: {
        subjectId,
        studentId: { in: studentIds },
        submittedAt: { not: null },
      },
      select: {
        studentId: true,
        score: true,
        totalQuestions: true,
        submittedAt: true,
      },
    });

    // Latest finalized Mock: this subject's average grade + class aggregate
    const standings = await getClassMockStandings(this.prisma, classId);
    const latestMock = standings.at(-1) ?? null;
    let subjectGrade: number | null = null;
    if (latestMock) {
      const grades = await this.prisma.mockResult.findMany({
        where: {
          mockId: latestMock.mockId,
          classId,
          subjectId,
          grade: { not: null },
        },
        select: { grade: true },
      });
      const values = grades.map((g) => g.grade!);
      subjectGrade = values.length
        ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) /
          10
        : null;
    }

    const participants = new Set(attempts.map((a) => a.studentId)).size;

    return {
      classId,
      className: assignment.class.level,
      subjectId,
      subjectName: assignment.subject.name,
      studentCount: students.length,
      quizzesPublished: quizzes.length,
      submissions: attempts.length,
      averageScore: avg(attempts.map(attemptPercent)),
      participationRate: pct(participants, students.length),
      topStudents: ranked.slice(0, 3),
      needsSupport: [
        ...withScores
          .filter((s) => s.average! < SUPPORT_THRESHOLD)
          .sort((a, b) => a.average! - b.average!),
        ...perStudent.filter((s) => s.average === null),
      ].slice(0, 6),
      topics,
      recentQuizzes,
      practice: {
        sessions: practice.length,
        sessionsThisWeek: practice.filter((p) => p.submittedAt! >= since)
          .length,
        activeStudents: new Set(practice.map((p) => p.studentId)).size,
        average: avg(practice.map((p) => pct(p.score, p.totalQuestions))),
      },
      latestMock: latestMock && {
        name: latestMock.name,
        mockNumber: latestMock.mockNumber,
        classAverageAggregate: latestMock.classAverage,
        bestAggregate: latestMock.best,
        subjectAverageGrade: subjectGrade,
      },
    };
  }

  /** Per-student practice activity in one class + subject. */
  async getTeacherPractice(
    teacherId: string,
    classId: string,
    subjectId: string,
  ) {
    const assignment = await this.assertTeaches(teacherId, classId, subjectId);

    const students = await this.prisma.user.findMany({
      where: { classId, role: 'STUDENT', isActive: true },
      select: { id: true, studentId: true, firstName: true, lastName: true },
      orderBy: { firstName: 'asc' },
    });
    const attempts = await this.prisma.practiceAttempt.findMany({
      where: {
        subjectId,
        studentId: { in: students.map((s) => s.id) },
        submittedAt: { not: null },
      },
      select: {
        studentId: true,
        score: true,
        totalQuestions: true,
        answers: true,
        submittedAt: true,
      },
      orderBy: { submittedAt: 'desc' },
    });

    const allAnswers = attempts.flatMap(
      (a) => a.answers as unknown as PracticeAnswer[],
    );
    const questions = await this.prisma.pastQuestion.findMany({
      where: { id: { in: [...new Set(allAnswers.map((a) => a.questionId))] } },
      select: { id: true, topic: true },
    });
    const topicOf = new Map(questions.map((q) => [q.id, q.topic]));
    const topicMap = new Map<
      string,
      { answered: number; correct: number; students: Set<string> }
    >();
    for (const attempt of attempts) {
      for (const a of attempt.answers as unknown as PracticeAnswer[]) {
        const topic = topicOf.get(a.questionId);
        if (!topic) continue;
        const t = topicMap.get(topic) ?? {
          answered: 0,
          correct: 0,
          students: new Set<string>(),
        };
        t.answered += 1;
        if (a.correct) t.correct += 1;
        t.students.add(attempt.studentId);
        topicMap.set(topic, t);
      }
    }

    return {
      className: assignment.class.level,
      subjectName: assignment.subject.name,
      students: students.map((s) => {
        const mine = attempts.filter((a) => a.studentId === s.id);
        const answered = mine.reduce(
          (n, a) => n + (a.answers as unknown as PracticeAnswer[]).length,
          0,
        );
        return {
          studentId: s.id,
          studentCode: s.studentId,
          name: `${s.firstName} ${s.lastName}`,
          sessions: mine.length,
          questionsAnswered: answered,
          average: avg(mine.map((a) => pct(a.score, a.totalQuestions))),
          lastPractised: mine[0]?.submittedAt ?? null,
        };
      }),
      topics: [...topicMap.entries()]
        .map(([topic, t]) => ({
          topic,
          answered: t.answered,
          students: t.students.size,
          accuracy: pct(t.correct, t.answered),
          status: topicStatus(t.correct, t.answered),
        }))
        .sort((a, b) => a.accuracy - b.accuracy),
    };
  }

  // ── Admin ──────────────────────────────────────────────────────────────

  /**
   * Two dashboard cards for the admin, from each class's latest Mock:
   * the top student(s) in every class, and the students whose aggregate
   * worsened most since the previous Mock (or, with only one Mock, the
   * students with the weakest aggregates).
   */
  async getAdminHighlights(schoolId: string) {
    const classes = await this.prisma.class.findMany({
      where: { schoolId },
      select: { id: true, level: true },
      orderBy: { level: 'asc' },
    });

    const topStudents: Array<{
      name: string;
      className: string;
      aggregate: number;
      mockName: string;
      joint: boolean;
    }> = [];
    const dropped: Array<{
      name: string;
      className: string;
      aggregate: number;
      previousAggregate: number;
      change: number;
    }> = [];
    const weakest: Array<{
      name: string;
      className: string;
      aggregate: number;
    }> = [];

    for (const cls of classes) {
      const standings = await getClassMockStandings(this.prisma, cls.id);
      const latest = standings.at(-1);
      if (!latest) continue;
      const previous =
        standings.length > 1 ? standings[standings.length - 2] : null;

      const leaders = latest.students.filter((s) => s.position === 1);
      for (const s of leaders.slice(0, 3)) {
        topStudents.push({
          name: s.name,
          className: cls.level,
          aggregate: s.aggregate,
          mockName: latest.name,
          joint: leaders.length > 1,
        });
      }

      const before = new Map(
        previous?.students.map((s) => [s.studentId, s.aggregate]) ?? [],
      );
      for (const s of latest.students) {
        const prior = before.get(s.studentId);
        if (prior !== undefined && s.aggregate > prior) {
          dropped.push({
            name: s.name,
            className: cls.level,
            aggregate: s.aggregate,
            previousAggregate: prior,
            change: s.aggregate - prior,
          });
        }
        weakest.push({
          name: s.name,
          className: cls.level,
          aggregate: s.aggregate,
        });
      }
    }

    dropped.sort((a, b) => b.change - a.change || b.aggregate - a.aggregate);
    weakest.sort((a, b) => b.aggregate - a.aggregate);

    return {
      topStudents,
      needsAttention: dropped.length
        ? { basis: 'dropped' as const, students: dropped.slice(0, 5) }
        : { basis: 'weakest' as const, students: weakest.slice(0, 5) },
    };
  }

  /** Published quizzes per subject across the school, for the admin Reports page. */
  async getAdminQuizSubjects(schoolId: string) {
    const quizzes = await this.prisma.quiz.findMany({
      where: { isPublished: true, class: { schoolId } },
      select: { id: true, subject: { select: { id: true, name: true } } },
    });
    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        quizId: { in: quizzes.map((q) => q.id) },
        submittedAt: { not: null },
        student: { role: 'STUDENT' },
      },
      select: {
        quizId: true,
        score: true,
        totalMarks: true,
        pendingMarking: true,
      },
    });

    const subjectOfQuiz = new Map(quizzes.map((q) => [q.id, q.subject.id]));
    const bySubject = new Map<
      string,
      {
        subjectId: string;
        subjectName: string;
        quizzes: number;
        scores: number[];
        submissions: number;
      }
    >();
    for (const q of quizzes) {
      const entry = bySubject.get(q.subject.id) ?? {
        subjectId: q.subject.id,
        subjectName: q.subject.name,
        quizzes: 0,
        scores: [],
        submissions: 0,
      };
      entry.quizzes += 1;
      bySubject.set(q.subject.id, entry);
    }
    for (const a of attempts) {
      const entry = bySubject.get(subjectOfQuiz.get(a.quizId)!)!;
      entry.submissions += 1;
      // Theory answers still waiting for the teacher would drag the average down.
      if (!a.pendingMarking) entry.scores.push(attemptPercent(a));
    }

    return {
      totalPublished: quizzes.length,
      subjects: [...bySubject.values()]
        .map((s) => ({
          subjectId: s.subjectId,
          subjectName: s.subjectName,
          quizzesPublished: s.quizzes,
          submissions: s.submissions,
          averageScore: avg(s.scores),
        }))
        .sort((a, b) => a.subjectName.localeCompare(b.subjectName)),
    };
  }

  /**
   * Every published quiz in one subject, with who took it and their scores.
   * Students who did not take a quiz are listed last with no score.
   */
  async getAdminQuizSubjectDetail(schoolId: string, subjectId: string) {
    const subject = await this.prisma.subject.findFirst({
      where: { id: subjectId, schoolId },
      select: { id: true, name: true },
    });
    if (!subject) throw new NotFoundException('Subject not found');

    const quizzes = await this.prisma.quiz.findMany({
      where: { subjectId, isPublished: true, class: { schoolId } },
      select: {
        id: true,
        title: true,
        type: true,
        totalMarks: true,
        createdAt: true,
        classId: true,
        class: { select: { level: true } },
        teacher: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const classIds = [...new Set(quizzes.map((q) => q.classId))];
    const [students, attempts] = await Promise.all([
      this.prisma.user.findMany({
        where: { classId: { in: classIds }, role: 'STUDENT' },
        select: {
          id: true,
          studentId: true,
          firstName: true,
          lastName: true,
          classId: true,
          isActive: true,
        },
      }),
      this.prisma.quizAttempt.findMany({
        where: {
          quizId: { in: quizzes.map((q) => q.id) },
          submittedAt: { not: null },
          student: { role: 'STUDENT' },
        },
        select: {
          quizId: true,
          studentId: true,
          score: true,
          totalMarks: true,
          pendingMarking: true,
          submittedAt: true,
        },
        orderBy: { submittedAt: 'asc' },
      }),
    ]);

    // Latest submitted attempt per student per quiz.
    const attemptByKey = new Map<string, (typeof attempts)[number]>();
    for (const a of attempts)
      attemptByKey.set(`${a.quizId}::${a.studentId}`, a);

    const numberInClass = new Map<string, number>();
    const rows = quizzes.map((q) => {
      const number = (numberInClass.get(q.classId) ?? 0) + 1;
      numberInClass.set(q.classId, number);

      const list = students
        .filter((st) => st.classId === q.classId)
        .map((st) => {
          const a = attemptByKey.get(`${q.id}::${st.id}`);
          return {
            studentId: st.studentId,
            name: `${st.lastName} ${st.firstName}`,
            isActive: st.isActive,
            score: a ? (a.score ?? 0) : null,
            totalMarks: a ? a.totalMarks : q.totalMarks,
            percent: a ? attemptPercent(a) : null,
            pendingMarking: a ? a.pendingMarking : false,
          };
        })
        // Students who left the class only count if they took the quiz.
        .filter((st) => st.isActive || st.score !== null)
        .sort((a, b) => {
          if (a.percent === null || b.percent === null) {
            if (a.percent !== b.percent) return a.percent === null ? 1 : -1;
            return a.name.localeCompare(b.name);
          }
          return b.percent - a.percent || a.name.localeCompare(b.name);
        });

      const taken = list.filter((st) => st.percent !== null);
      return {
        quizId: q.id,
        number,
        title: q.title,
        type: q.type,
        className: q.class.level,
        teacherName: `${q.teacher.firstName} ${q.teacher.lastName}`,
        totalMarks: q.totalMarks,
        createdAt: q.createdAt,
        participated: taken.length,
        notParticipated: list.length - taken.length,
        averageScore: avg(
          taken.filter((st) => !st.pendingMarking).map((st) => st.percent!),
        ),
        students: list,
      };
    });

    return {
      subjectId: subject.id,
      subjectName: subject.name,
      // Newest first: the head teacher usually wants the latest quiz.
      quizzes: rows.reverse(),
    };
  }

  /** How each class is doing, for the admin Reports page. */
  async getAdminReports(schoolId: string) {
    const classes = await this.prisma.class.findMany({
      where: { schoolId },
      select: { id: true, level: true },
      orderBy: { level: 'asc' },
    });
    const since = new Date(Date.now() - 30 * DAY_MS);

    const rows: Array<Awaited<ReturnType<InsightsService['getClassReport']>>> =
      [];
    for (const cls of classes) {
      rows.push(await this.getClassReport(cls, since));
    }
    return this.summarise(rows);
  }

  private async getClassReport(
    cls: { id: string; level: string },
    since: Date,
  ) {
    {
      const students = await this.prisma.user.findMany({
        where: { classId: cls.id, role: 'STUDENT' },
        select: { id: true, isActive: true },
      });
      const ids = students.map((s) => s.id);

      const quizzes = await this.prisma.quiz.findMany({
        where: { classId: cls.id, isPublished: true },
        select: { id: true, subject: { select: { id: true, name: true } } },
      });
      const attempts = await this.prisma.quizAttempt.findMany({
        where: {
          quizId: { in: quizzes.map((q) => q.id) },
          studentId: { in: ids },
          submittedAt: { not: null },
        },
        select: {
          quizId: true,
          studentId: true,
          score: true,
          totalMarks: true,
        },
      });
      const subjectOfQuiz = new Map(quizzes.map((q) => [q.id, q.subject]));
      const bySubject = new Map<string, { name: string; values: number[] }>();
      for (const a of attempts) {
        const s = subjectOfQuiz.get(a.quizId)!;
        const entry = bySubject.get(s.id) ?? { name: s.name, values: [] };
        entry.values.push(attemptPercent(a));
        bySubject.set(s.id, entry);
      }
      const subjects = [...bySubject.values()]
        .map((s) => ({
          subject: s.name,
          average: avg(s.values)!,
          attempts: s.values.length,
        }))
        .sort((a, b) => a.average - b.average);

      const practice = await this.prisma.practiceAttempt.findMany({
        where: { studentId: { in: ids }, submittedAt: { gte: since } },
        select: { studentId: true, score: true, totalQuestions: true },
      });

      const standings = await getClassMockStandings(this.prisma, cls.id);
      const latest = standings.at(-1) ?? null;
      const previous =
        standings.length > 1 ? standings[standings.length - 2] : null;

      return {
        classId: cls.id,
        className: cls.level,
        students: students.length,
        activeStudents: students.filter((s) => s.isActive).length,
        quizzesPublished: quizzes.length,
        quizSubmissions: attempts.length,
        averageQuizScore: avg(attempts.map(attemptPercent)),
        quizParticipation: pct(
          new Set(attempts.map((a) => a.studentId)).size,
          students.length,
        ),
        practiceSessions30d: practice.length,
        practiceStudents30d: new Set(practice.map((p) => p.studentId)).size,
        averagePracticeScore: avg(
          practice.map((p) => pct(p.score, p.totalQuestions)),
        ),
        strongestSubject: subjects.at(-1) ?? null,
        weakestSubject: subjects.length > 1 ? subjects[0] : null,
        subjects,
        latestMock: latest && {
          name: latest.name,
          mockId: latest.mockId,
          mockNumber: latest.mockNumber,
          averageAggregate: latest.classAverage,
          bestAggregate: latest.best,
          worstAggregate: latest.worst,
          studentsGraded: latest.students.length,
          // Positive = the class average improved (a smaller aggregate).
          averageChange: previous
            ? Math.round((previous.classAverage - latest.classAverage) * 10) /
              10
            : null,
          bands: bandCounts(latest.students.map((s) => s.aggregate)),
        },
        mockHistory: standings.map((m) => ({
          name: m.name,
          mockNumber: m.mockNumber,
          averageAggregate: m.classAverage,
        })),
      };
    }
  }

  private summarise(
    rows: Array<Awaited<ReturnType<InsightsService['getClassReport']>>>,
  ) {
    const allAttemptsAvg = rows
      .map((r) => r.averageQuizScore)
      .filter((v): v is number => v !== null);
    return {
      generatedAt: new Date(),
      bands: AGGREGATE_BANDS.map(({ key, label }) => ({ key, label })),
      totals: {
        classes: rows.length,
        students: rows.reduce((n, r) => n + r.students, 0),
        quizzesPublished: rows.reduce((n, r) => n + r.quizzesPublished, 0),
        quizSubmissions: rows.reduce((n, r) => n + r.quizSubmissions, 0),
        practiceSessions30d: rows.reduce(
          (n, r) => n + r.practiceSessions30d,
          0,
        ),
        averageQuizScore: avg(allAttemptsAvg),
      },
      classes: rows,
    };
  }
}
