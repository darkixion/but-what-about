import { describe, expect, test } from 'vitest';
import { checkContent, type Content } from '../../src/lib/check-content.ts';
import type { Citation } from '../../src/lib/schema.ts';

const words = (count: number) => Array.from({ length: count }, () => 'word').join(' ');

const citation = (over: Partial<Citation> = {}): Citation => ({
  source: 'roughead-2000',
  for: 'Absorption adapts to iron stores.',
  citedBy: 'video',
  result: 'confirmed',
  read: 'abstract',
  checkedOn: '2026-12-29',
  ...over,
});

function valid(): Content {
  return {
    aspects: { iron: { name: 'Iron', group: 'nutrition', aka: ['ferritin'], summary: 'Iron from plants.' } },
    arguments: {
      'plant-iron': {
        claim: 'Plant iron is barely absorbed',
        aka: [],
        aspects: ['iron'],
        shortAnswer: 'It is absorbed less well, and the body adapts.',
        truePart: { kind: 'evidence', text: 'Heme iron is absorbed better.', citations: [citation()] },
        rebuttals: [
          {
            headline: 'The body adapts',
            body: 'Absorption changes with iron stores.',
            kind: 'evidence',
            videos: [{ id: '5Q8PtgBa9k8', start: 10 }],
            citations: [citation()],
          },
        ],
      },
    },
    sources: {
      'roughead-2000': {
        title: 'Adaptation in iron absorption',
        authors: 'Roughead ZK, Hunt JR',
        year: 2000,
        publisher: 'Am J Clin Nutr',
        type: 'trial',
        url: 'https://pubmed.ncbi.nlm.nih.gov/11010941/',
        retracted: false,
      },
    },
    videos: { '5Q8PtgBa9k8': { title: 'Iron', channel: 'Mic the Vegan', published: '2025-05-10' } },
  };
}

function problemsAfter(change: (content: Content) => void, options?: { allowUnused?: boolean }) {
  const content = valid();
  change(content);
  return checkContent(content, options);
}

const argument = (content: Content) => content.arguments['plant-iron']!;
const rebuttal = (content: Content) => argument(content).rebuttals[0]!;
const inArgument = (message: string) => [{ file: 'arguments/plant-iron.yaml', message }];

test('valid content has no problems', () => {
  expect(checkContent(valid())).toEqual([]);
});

describe('links between files', () => {
  test('unknown aspect', () => {
    expect(problemsAfter((c) => argument(c).aspects.push('zinc'))).toEqual(inArgument('unknown aspect "zinc"'));
  });
  test('a related claim that is missing, or the claim itself', () => {
    expect(problemsAfter((c) => (argument(c).related = ['missing', 'plant-iron']))).toEqual([
      ...inArgument('suggests "missing" next, which is not another argument'),
      ...inArgument('suggests "plant-iron" next, which is not another argument'),
    ]);
  });
  test('a leading argument that is not filed under the topic', () => {
    expect(problemsAfter((c) => (c.aspects['iron']!.first = ['plant-iron', 'missing']))).toEqual([
      { file: 'aspects/iron.yaml', message: 'puts "missing" first, but it is not one of its arguments' },
    ]);
  });
  test('unknown source in a rebuttal', () => {
    expect(problemsAfter((c) => rebuttal(c).citations.push(citation({ source: 'nobody-1999' })))).toEqual(
      inArgument('unknown source "nobody-1999"'),
    );
  });
  test('unknown source in the true part', () => {
    expect(problemsAfter((c) => argument(c).truePart.citations.push(citation({ source: 'nobody-1999' })))).toEqual(
      inArgument('unknown source "nobody-1999"'),
    );
  });
  test('unknown video', () => {
    expect(problemsAfter((c) => rebuttal(c).videos.push({ id: 'missing', start: 0 }))).toEqual(
      inArgument('unknown video "missing"'),
    );
  });
});

describe('length limits', () => {
  test.each([
    ['short answer', 40, (c: Content, text: string) => (argument(c).shortAnswer = text)],
    ['true part', 50, (c: Content, text: string) => (argument(c).truePart.text = text)],
    ['rebuttal "The body adapts"', 120, (c: Content, text: string) => (rebuttal(c).body = text)],
  ])('%s allows %i words and no more', (name, limit, set) => {
    expect(problemsAfter((c) => set(c, words(limit)))).toEqual([]);
    expect(problemsAfter((c) => set(c, words(limit + 1)))).toEqual(
      inArgument(`${name} is ${limit + 1} words, the limit is ${limit}`),
    );
  });
});

describe('completeness', () => {
  test('an argument needs a rebuttal', () => {
    expect(problemsAfter((c) => (argument(c).rebuttals = []), { allowUnused: true })).toEqual(
      inArgument('has no rebuttals'),
    );
  });
  test('a rebuttal needs a video', () => {
    expect(problemsAfter((c) => (rebuttal(c).videos = []), { allowUnused: true })).toEqual(
      inArgument('rebuttal "The body adapts" has no video'),
    );
  });
  test('an aspect needs an argument', () => {
    expect(
      problemsAfter((c) => (c.aspects['zinc'] = { name: 'Zinc', group: 'nutrition', aka: [], summary: 'Zinc.' })),
    ).toEqual([{ file: 'aspects/zinc.yaml', message: 'has no arguments' }]);
  });
  test.each(['arguments', 'sources', 'how-this-works', '404'])('an aspect cannot be named %s', (name) => {
    expect(
      problemsAfter((c) => {
        c.aspects[name] = { name, group: 'nutrition', aka: [], summary: 'x' };
        argument(c).aspects.push(name);
      }),
    ).toEqual([{ file: `aspects/${name}.yaml`, message: 'uses an address the site needs for another page' }]);
  });
});

describe('evidence', () => {
  test('an evidence rebuttal needs a citation', () => {
    expect(problemsAfter((c) => (rebuttal(c).citations = []))).toEqual(
      inArgument('rebuttal "The body adapts" is marked evidence but cites nothing'),
    );
  });
  test('a reasoning rebuttal does not', () => {
    expect(
      problemsAfter((c) => {
        rebuttal(c).kind = 'reasoning';
        rebuttal(c).citations = [];
      }),
    ).toEqual([]);
  });
  test('an evidence true part needs a citation', () => {
    expect(problemsAfter((c) => (argument(c).truePart.citations = []))).toEqual(
      inArgument('true part is marked evidence but cites nothing'),
    );
  });
  test('evidence cannot rest only on unconfirmed citations', () => {
    expect(
      problemsAfter(
        (c) => (rebuttal(c).citations = [citation({ result: 'not-confirmed', read: 'none', note: 'Not found.' })]),
      ),
    ).toEqual(inArgument('no evidence rebuttal has a confirmed or partly supporting citation'));
  });
  test.each(['partly', 'not-confirmed'] as const)('a %s citation needs a note', (result) => {
    const read = result === 'partly' ? 'abstract' : 'none';
    expect(problemsAfter((c) => rebuttal(c).citations.push(citation({ result, read })))).toEqual(
      inArgument(`citation of "roughead-2000" is ${result} but has no note`),
    );
  });
  test.each(['confirmed', 'partly'] as const)('a %s citation must have been read', (result) => {
    expect(problemsAfter((c) => rebuttal(c).citations.push(citation({ result, read: 'none', note: 'x' })))).toEqual(
      inArgument(`citation of "roughead-2000" is ${result} but nothing was read`),
    );
  });
  test('a retracted source cannot be cited', () => {
    expect(problemsAfter((c) => (c.sources['roughead-2000']!.retracted = true))).toEqual(
      inArgument('cites retracted source "roughead-2000"'),
    );
  });
});

describe('unused files', () => {
  const addUnused = (c: Content) => {
    c.sources['spare-2001'] = { ...c.sources['roughead-2000']! };
    c.videos['spareVideo1'] = { ...c.videos['5Q8PtgBa9k8']! };
  };
  test('are problems by default', () => {
    expect(problemsAfter(addUnused)).toEqual([
      { file: 'sources/spare-2001.yaml', message: 'is not used by any argument' },
      { file: 'videos/spareVideo1.yaml', message: 'is not used by any argument' },
    ]);
  });
  test('are allowed when asked', () => {
    expect(problemsAfter(addUnused, { allowUnused: true })).toEqual([]);
  });
});

test('text that breaks the house style is a problem, but search words are not', () => {
  expect(
    problemsAfter((c) => {
      argument(c).aka = ['anemia', 'fiber'];
      argument(c).shortAnswer = 'Eat more fiber.';
      rebuttal(c).citations[0]!.note = 'Hemoglobin rose.';
      c.aspects['iron']!.summary = 'A crucial mineral.';
    }),
  ).toEqual([
    { file: 'aspects/iron.yaml', message: 'overused word: crucial' },
    { file: 'arguments/plant-iron.yaml', message: 'US spelling: fiber' },
    { file: 'arguments/plant-iron.yaml', message: 'US spelling: Hemoglobin' },
  ]);
});
