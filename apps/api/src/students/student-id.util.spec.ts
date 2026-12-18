import {
  formatStudentId,
  prefixCandidates,
  schoolInitials,
  studentNumber,
} from './student-id.util';

describe('student IDs', () => {
  it('uses the school initials', () => {
    expect(schoolInitials('Signovic Science Academy')).toBe('SSA');
    expect(schoolInitials('St. Mary’s School of Science')).toBe('SMSS');
    expect(schoolInitials('Achimota')).toBe('ACH');
    expect(schoolInitials('123')).toBe('SCH');
  });

  it('formats IDs with no hyphen', () => {
    expect(formatStudentId('SSA', 1)).toBe('SSA001');
    expect(formatStudentId('SSA', 1234)).toBe('SSA1234');
  });

  it('offers letter-only fallbacks when initials are taken', () => {
    const candidates = prefixCandidates('Signovic Science Academy');
    expect(candidates[0]).toBe('SSA');
    expect(candidates.slice(1).every((c) => /^SSA[A-Z]+$/.test(c))).toBe(true);
  });

  it('reads the number back only for this prefix', () => {
    expect(studentNumber('SSA012', 'SSA')).toBe(12);
    expect(studentNumber('SSAC012', 'SSA')).toBeNull();
    expect(studentNumber('STU-001', 'SSA')).toBeNull();
  });
});
