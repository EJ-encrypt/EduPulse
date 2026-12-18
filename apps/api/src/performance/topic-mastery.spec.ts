import { bandForPercentage, TOPIC_MASTERY } from './topic-mastery';
import { classifyPercentage } from './topic-performance.util';

describe('topic mastery bands', () => {
  it.each([
    [0, 'WEAK'],
    [49.9, 'WEAK'],
    [50, 'DEVELOPING'],
    [69.9, 'DEVELOPING'],
    [70, 'PROFICIENT'],
    [84.9, 'PROFICIENT'],
    [85, 'STRONG'],
    [100, 'STRONG'],
  ])('%s%% is %s', (pct, band) => {
    expect(bandForPercentage(pct)).toBe(band);
  });

  it('is the same rule the quiz Performance engine uses', () => {
    for (const pct of [10, 55, 75, 90]) {
      expect(classifyPercentage(pct)).toBe(bandForPercentage(pct));
    }
  });

  it('needs five answers before labelling a topic', () => {
    expect(TOPIC_MASTERY.MIN_QUESTIONS).toBe(5);
  });
});
