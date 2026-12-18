import { PrismaService } from '../prisma/prisma.service';
import {
  calculateMockAggregate,
  type MockAggregateSubjectInput,
} from '../bece-pulse/aggregate/mock-aggregate.util';

export interface StudentStanding {
  studentId: string;
  studentCode: string | null;
  name: string;
  aggregate: number;
  /** Competition ranking: equal aggregates share a position (1, 2, 2, 4). */
  position: number;
}

export interface MockStandings {
  mockId: string;
  mockNumber: number;
  name: string;
  date: Date | null;
  completedAt: Date;
  students: StudentStanding[];
  classAverage: number;
  best: number;
  worst: number;
}

/**
 * EduPulse's own aggregate bands for summaries. Not WAEC or CSSPS bands.
 * Lower aggregates are better (6 is the best possible, 54 the worst).
 */
export const AGGREGATE_BANDS = [
  { key: 'excellent', label: '6–15', min: 6, max: 15 },
  { key: 'good', label: '16–24', min: 16, max: 24 },
  { key: 'fair', label: '25–36', min: 25, max: 36 },
  { key: 'support', label: '37–54', min: 37, max: 54 },
] as const;

export function bandCounts(aggregates: number[]) {
  return AGGREGATE_BANDS.map((band) => ({
    key: band.key,
    label: band.label,
    count: aggregates.filter((a) => a >= band.min && a <= band.max).length,
  }));
}

export function rankByAggregate<T extends { aggregate: number; name: string }>(
  rows: T[],
) {
  const sorted = [...rows].sort(
    (a, b) => a.aggregate - b.aggregate || a.name.localeCompare(b.name),
  );
  let position = 0;
  let previous: number | null = null;
  return sorted.map((row, index) => {
    if (row.aggregate !== previous) {
      position = index + 1;
      previous = row.aggregate;
    }
    return { ...row, position };
  });
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

/**
 * Aggregates and class positions for every finalized Mock a class sat,
 * oldest first. Uses the frozen subject set of each Mock and the same
 * 4 core + best 2 elective calculation as the rest of BECE Pulse. Students
 * whose results are incomplete for a Mock are left out of that Mock.
 */
export async function getClassMockStandings(
  prisma: PrismaService,
  classId: string,
): Promise<MockStandings[]> {
  const mockClasses = await prisma.mockClass.findMany({
    where: { classId, completion: { isNot: null } },
    include: {
      mock: true,
      completion: true,
      requiredSubjects: {
        include: { subject: { select: { id: true, name: true } } },
      },
    },
  });
  if (!mockClasses.length) return [];

  const results = await prisma.mockResult.findMany({
    where: { classId, mockId: { in: mockClasses.map((mc) => mc.mockId) } },
    select: { mockId: true, studentId: true, subjectId: true, grade: true },
  });
  const studentIds = [...new Set(results.map((r) => r.studentId))];
  const students = await prisma.user.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, studentId: true, firstName: true, lastName: true },
  });
  const studentById = new Map(students.map((s) => [s.id, s]));

  const standings: MockStandings[] = [];

  for (const mc of mockClasses) {
    const rows = results.filter((r) => r.mockId === mc.mockId);
    const byStudent = new Map<string, Map<string, number | null>>();
    for (const r of rows) {
      const m = byStudent.get(r.studentId) ?? new Map<string, number | null>();
      m.set(r.subjectId, r.grade);
      byStudent.set(r.studentId, m);
    }

    const computed: Array<Omit<StudentStanding, 'position'>> = [];
    for (const [studentId, grades] of byStudent) {
      const subjects: MockAggregateSubjectInput[] = [];
      let complete = true;
      for (const required of mc.requiredSubjects) {
        const grade = grades.get(required.subjectId);
        if (
          grade == null ||
          !Number.isInteger(grade) ||
          grade < 1 ||
          grade > 9
        ) {
          complete = false;
          break;
        }
        subjects.push({
          subjectId: required.subjectId,
          subjectName: required.subject.name,
          category: required.category,
          grade,
        });
      }
      if (!complete) continue;
      try {
        const { aggregate } = calculateMockAggregate({
          mockId: mc.mockId,
          classId,
          studentId,
          subjects,
        });
        const student = studentById.get(studentId);
        computed.push({
          studentId,
          studentCode: student?.studentId ?? null,
          name: student
            ? `${student.firstName} ${student.lastName}`
            : 'Former student',
          aggregate,
        });
      } catch {
        // Misconfigured subject set (not 4 core + 2 elective): skip the Mock.
        complete = false;
      }
    }
    if (!computed.length) continue;

    const ranked = rankByAggregate(computed);
    const aggregates = ranked.map((r) => r.aggregate);
    standings.push({
      mockId: mc.mockId,
      mockNumber: mc.mock.mockNumber,
      name: mc.mock.name,
      date: mc.mock.date,
      completedAt: mc.completion!.completedAt,
      students: ranked,
      classAverage: round1(
        aggregates.reduce((a, b) => a + b, 0) / aggregates.length,
      ),
      best: Math.min(...aggregates),
      worst: Math.max(...aggregates),
    });
  }

  return standings.sort((a, b) => a.mockNumber - b.mockNumber);
}
