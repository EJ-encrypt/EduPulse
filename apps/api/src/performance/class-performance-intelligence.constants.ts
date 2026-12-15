/**
 * Deterministic thresholds for the Teacher Class Performance Intelligence
 * dashboard's "Students Needing Attention" list.
 *
 * Class/subject/topic evidence-floor, classification, evidence-strength,
 * Strong Area, and Focus Area ordering are intentionally NOT redefined
 * here — this dashboard reuses the exact same rules as Student Performance
 * Intelligence (see student-performance-intelligence.constants.ts and the
 * exported helpers in student-performance-intelligence.util.ts) so a topic
 * can never be classified differently for a class than it would be for an
 * individual student.
 *
 * This is a deterministic, explainable tiering — not a risk score. A
 * student either meets a tier's explicit evidence thresholds or they
 * don't; nothing here is probabilistic.
 */
export const STUDENT_ATTENTION_TIER = {
  // 2+ topics that are both WEAK and backed by HIGH quiz/topic evidence.
  HIGH_MIN_HIGH_EVIDENCE_WEAK_TOPICS: 2,

  // 1 HIGH-evidence WEAK topic, plus at least one more WEAK or DEVELOPING
  // topic anywhere (evidence-backed, i.e. not INSUFFICIENT_DATA).
  MEDIUM_MIN_HIGH_EVIDENCE_WEAK_TOPICS: 1,
  MEDIUM_MIN_TOTAL_WEAK_OR_DEVELOPING_WITH_HIGH_EVIDENCE_WEAK: 2,

  // No HIGH-evidence WEAK topic at all, but several evidence-backed WEAK/
  // DEVELOPING topics regardless (i.e. a broader, if less severe, pattern).
  MEDIUM_MIN_TOTAL_WEAK_OR_DEVELOPING_WITHOUT_HIGH_EVIDENCE_WEAK: 3,
} as const;
