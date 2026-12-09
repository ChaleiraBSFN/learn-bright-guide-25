/// <reference types="bun" />
import { describe, test, expect } from 'bun:test';
import { dueReviews, studyStreak } from './spacedReview';
const now = new Date(2026, 11, 10, 12);
const ago = (d: number) => new Date(2026, 11, 10 - d, 10).toISOString();
describe('dueReviews', () => {
  test('returns topics first studied 1, 3, 7 or 15 days ago', () => {
    const r = dueReviews([{topic:'A',created_at:ago(1)},{topic:'B',created_at:ago(2)},{topic:'C',created_at:ago(7)}], now);
    expect(r.map(x=>x.topic)).toEqual(['C','A']);
  });
  test('uses the first time a topic was studied', () => {
    expect(dueReviews([{topic:'A',created_at:ago(3)},{topic:'a',created_at:ago(1)}], now)).toEqual([{topic:'A',days:3}]);
  });
});
describe('studyStreak', () => {
  test('counts consecutive days up to yesterday when not studied today', () => {
    expect(studyStreak([{topic:'x',created_at:ago(1)},{topic:'x',created_at:ago(2)},{topic:'x',created_at:ago(4)}], now)).toBe(2);
  });
  test('includes today', () => {
    expect(studyStreak([{topic:'x',created_at:ago(0)},{topic:'x',created_at:ago(1)}], now)).toBe(2);
  });
});
