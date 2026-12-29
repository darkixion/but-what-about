import { expect, test } from 'vitest';
import { captionsToText } from '../../scripts/lib/captions.ts';

const event = (seconds: number, ...words: string[]) => ({
  tStartMs: seconds * 1000,
  segs: words.map((utf8) => ({ utf8 })),
});

test('groups captions into lines of about 30 seconds, each with its start time', () => {
  const events = [event(0, 'one ', 'two'), event(12, 'three'), event(31, 'four'), event(75, 'five')];
  expect(captionsToText({ events })).toBe('[0:00] one two three\n[0:31] four\n[1:15] five');
});

test('skips events with no words and tidies line breaks', () => {
  const events = [{ tStartMs: 0 }, event(1, '\n'), event(2, 'spinach\nand', ' kale')];
  expect(captionsToText({ events })).toBe('[0:02] spinach and kale');
});

test('uses hours past the first hour', () => {
  expect(captionsToText({ events: [event(3725, 'late')] })).toBe('[1:02:05] late');
});

test('gives empty text for a video with no captions', () => {
  expect(captionsToText({})).toBe('');
});
