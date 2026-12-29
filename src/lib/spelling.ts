/** Words where the two spellings follow no pattern, or where the two countries use different words. */
const pairs: Record<string, string> = {
  haem: 'heme',
  nonhaem: 'nonheme',
  soya: 'soy',
  maize: 'corn',
  mum: 'mom',
  mums: 'moms',
  ageing: 'aging',
  grey: 'gray',
  yoghurt: 'yogurt',
  yoghurts: 'yogurts',
  aluminium: 'aluminum',
  programme: 'program',
  programmes: 'programs',
  sceptic: 'skeptic',
  sceptics: 'skeptics',
  sceptical: 'skeptical',
  scepticism: 'skepticism',
  plough: 'plow',
  ploughs: 'plows',
  ploughed: 'plowed',
  ploughing: 'plowing',
  mould: 'mold',
  mouldy: 'moldy',
  defence: 'defense',
  offence: 'offense',
  licence: 'license',
  judgement: 'judgment',
};

/** British pattern to US pattern. Each keeps enough of the word that ordinary words rarely collide. */
const patterns: [RegExp, string][] = [
  [/ae|oe/g, 'e'], // anaemia, oestrogen
  [/(?<=\w{2})our(?=(?:s|ed|ing|al|ful|less|ites?|able|ers?|ism|ists?|y)?$)/, 'or'], // colour, behaviour
  [/(?<=\w[iy])s(?=(?:e|es|ed|ers?|ing|able|ations?)$)/, 'z'], // iodised, analyse
  [/(?<=\w[bt])re(?=s?$)/, 'er'], // fibre, litres
  [/(?<=\w[aeiou])ll(?=(?:ed|ing|ers?)$)/, 'l'], // labelling
  [/(?<=\wog)ue(?=s?$)/, ''], // catalogue
  [/sulph/, 'sulf'],
];

/**
 * Gives US and British spellings of a word the same form, so that either finds the other.
 * The result is only for matching. It is never shown, and it need not be a real word.
 */
export function sameSpelling(word: string): string {
  return pairs[word] ?? patterns.reduce((form, [british, us]) => form.replace(british, us), word);
}
