import { expect, test } from 'vitest';
import { reportLink, href, inSentence, shortName, videoMoment } from '../../src/lib/links.ts';

test.each([
  ['/iron', '/', '/iron'],
  ['/iron', '/vegfacts', '/vegfacts/iron'],
  ['/iron', '/vegfacts/', '/vegfacts/iron'],
  ['/', '/', '/'],
  ['/', '/vegfacts', '/vegfacts/'],
  ['/arguments/a#b', '/vegfacts/', '/vegfacts/arguments/a#b'],
])('href(%s) at base %s is %s', (path, base, expected) => {
  expect(href(path, base)).toBe(expected);
});

test('links to the moment in a video', () => {
  expect(videoMoment('-truOzeWBR8', 95)).toBe('https://www.youtube.com/watch?v=-truOzeWBR8&t=95s');
});

test.each([
  ['Iron', 'iron'],
  ['Vitamin B12', 'vitamin B12'],
  ['Omega-3', 'omega-3'],
  ['B12', 'B12'],
  ['DHA and EPA', 'DHA and EPA'],
])('%s reads as "%s" inside a sentence', (name, expected) => {
  expect(inSentence(name)).toBe(expected);
});

test.each([
  ['Hurrell R, Egli I', 'Hurrell and Egli, 2010'],
  ['Martinez J', 'Martinez, 2010'],
  ['Tong TYN, Appleby PN, Armstrong MEG', 'Tong and others, 2010'],
  ['Wang C, Ding K, Xie X and 4 others', 'Wang and others, 2010'],
  ["SAC Consulting, Scotland's Rural College", 'SAC Consulting, 2010'],
  ['van der Berg J, Smith A', 'van der Berg and Smith, 2010'],
  ['Our World in Data', 'Our World in Data, 2010'],
  ['Coeliac UK', 'Coeliac UK, 2010'],
])('%s is shortened to %s', (authors, expected) => {
  expect(shortName({ authors, year: 2010 })).toBe(expected);
});

test('a report names the claim and its page', () => {
  const link = new URL(reportLink('Plant iron & “absorption”', 'https://example.org/arguments/x'));
  expect(link.origin + link.pathname).toBe('https://github.com/darkixion/but-what-about/issues/new');
  expect(link.searchParams.get('title')).toBe('Problem with: Plant iron & “absorption”');
  expect(link.searchParams.get('body')).toContain('Page: https://example.org/arguments/x');
});
