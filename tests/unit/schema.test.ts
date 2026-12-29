import { expect, test } from 'vitest';
import { videoSchema } from '../../src/lib/schema.ts';

const video = { title: 'A title', channel: 'A channel' };

test('a date may arrive as text or, from Astro, as a Date', () => {
  expect(videoSchema.parse({ ...video, published: '2024-03-01' }).published).toBe('2024-03-01');
  expect(videoSchema.parse({ ...video, published: new Date('2024-03-01') }).published).toBe('2024-03-01');
});

test('anything else is refused', () => {
  expect(videoSchema.safeParse({ ...video, published: '1 March' }).success).toBe(false);
});
