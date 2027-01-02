import type { Source } from './schema.ts';

/** Every internal link goes through here, so the site works at a domain root or under a path. */
export function href(path: string, base: string = import.meta.env.BASE_URL): string {
  return `${base.replace(/\/$/, '')}${path}`;
}

export const videoMoment = (id: string, start: number) => `https://www.youtube.com/watch?v=${id}&t=${start}s`;

/** "Vitamin B12" becomes "vitamin B12" mid-sentence. Abbreviations such as "DHA" stay as they are. */
export function inSentence(name: string): string {
  return /^\p{Lu}\p{Ll}/u.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name;
}

/** "Hurrell and Egli, 2010" for people, or the organisation's name. */
export function shortName({ authors, year }: Pick<Source, 'authors' | 'year'>): string {
  const names = authors.split(', ');
  // Capitals at the end are someone's initials, except in the name of a charity such as Coeliac UK.
  const people = names.map((name) => /^(.+?) (?!UK$)\p{Lu}{1,4}(?: and \d+ others)?$/u.exec(name)?.[1]);
  const [first, second] = people;
  if (!first) return `${names[0]}, ${year}`;
  if (people.length === 1) return `${first}, ${year}`;
  return people.length === 2 && second ? `${first} and ${second}, ${year}` : `${first} and others, ${year}`;
}

/** Full nutrient tables for plant foods, by the same author. */
export const veganNutrients = 'https://darkixion.github.io/plant_based_info/';

const repository = 'https://github.com/darkixion/but-what-about';

/** Opens a new issue on GitHub that already says which page it's about. */
export function reportLink(about: string, address: string): string {
  const body = `Page: ${address}\n\nWhat is wrong or missing?\n\n\nIf you have a source, add a link to it here:\n`;
  return `${repository}/issues/new?${new URLSearchParams({ title: `Problem with: ${about}`, body })}`;
}
