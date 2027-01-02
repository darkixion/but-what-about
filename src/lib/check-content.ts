import { styleProblems } from './house-style.ts';
import type { Argument, Aspect, Citation, Source, Video } from './schema.ts';

export interface Content {
  aspects: Record<string, Aspect>;
  arguments: Record<string, Argument>;
  sources: Record<string, Source>;
  videos: Record<string, Video>;
}

export interface Problem {
  file: string;
  message: string;
}

/** Aspect pages live at the top of the site, so they must not take these addresses. */
const reservedAddresses = new Set(['arguments', 'sources', 'how-this-works', '404', 'index']);

const wordCount = (text: string) => text.trim().split(/\s+/).length;

function checkArgument(argument: Argument, content: Content): string[] {
  const messages: string[] = [];
  const { truePart, rebuttals } = argument;

  const limitWords = (name: string, text: string, limit: number) => {
    const count = wordCount(text);
    if (count > limit) messages.push(`${name} is ${count} words, the limit is ${limit}`);
  };
  limitWords('short answer', argument.shortAnswer, 40);
  limitWords('true part', truePart.text, 50);

  for (const aspect of argument.aspects) {
    if (!Object.hasOwn(content.aspects, aspect)) messages.push(`unknown aspect "${aspect}"`);
  }

  if (truePart.kind === 'evidence' && truePart.citations.length === 0) {
    messages.push('true part is marked evidence but cites nothing');
  }

  if (rebuttals.length === 0) messages.push('has no rebuttals');
  for (const rebuttal of rebuttals) {
    const name = `rebuttal "${rebuttal.headline}"`;
    limitWords(name, rebuttal.body, 120);
    if (rebuttal.videos.length === 0) messages.push(`${name} has no video`);
    for (const { id } of rebuttal.videos) {
      if (!Object.hasOwn(content.videos, id)) messages.push(`unknown video "${id}"`);
    }
    if (rebuttal.kind === 'evidence' && rebuttal.citations.length === 0) {
      messages.push(`${name} is marked evidence but cites nothing`);
    }
  }

  const evidence = rebuttals.filter((rebuttal) => rebuttal.kind === 'evidence' && rebuttal.citations.length > 0);
  const supported = evidence.some((rebuttal) => rebuttal.citations.some(({ result }) => result !== 'not-confirmed'));
  if (evidence.length > 0 && !supported) {
    messages.push('no evidence rebuttal has a confirmed or partly supporting citation');
  }

  const retracted = new Set<string>();
  for (const citation of [...truePart.citations, ...rebuttals.flatMap((rebuttal) => rebuttal.citations)]) {
    const name = `citation of "${citation.source}"`;
    const source = Object.hasOwn(content.sources, citation.source) ? content.sources[citation.source] : undefined;
    if (!source) messages.push(`unknown source "${citation.source}"`);
    else if (source.retracted) retracted.add(citation.source);
    if (citation.result !== 'confirmed' && !citation.note) {
      messages.push(`${name} is ${citation.result} but has no note`);
    }
    if (citation.result !== 'not-confirmed' && citation.read === 'none') {
      messages.push(`${name} is ${citation.result} but nothing was read`);
    }
  }
  for (const source of retracted) messages.push(`cites retracted source "${source}"`);

  return messages;
}

/** Everything a visitor reads in an argument. Search words are left out, since people search in US spelling too. */
function textOf({ claim, shortAnswer, truePart, rebuttals }: Argument): string {
  const citations = (part: { citations: Citation[] }) => part.citations.flatMap((item) => [item.for, item.note ?? '']);
  return [
    claim,
    shortAnswer,
    truePart.text,
    ...citations(truePart),
    ...rebuttals.flatMap((rebuttal) => [rebuttal.headline, rebuttal.body, ...citations(rebuttal)]),
  ].join('\n');
}

/** Checks everything a single file cannot show on its own. Returns an empty list when all is well. */
export function checkContent(content: Content, options: { allowUnused?: boolean } = {}): Problem[] {
  const problems: Problem[] = [];
  const allArguments = Object.values(content.arguments);

  for (const [id, { name, summary, first = [] }] of Object.entries(content.aspects)) {
    const file = `aspects/${id}.yaml`;
    for (const message of styleProblems(`${name}\n${summary}`)) problems.push({ file, message });
    for (const lead of first) {
      if (!Object.hasOwn(content.arguments, lead) || !content.arguments[lead]!.aspects.includes(id)) {
        problems.push({ file, message: `puts "${lead}" first, but it is not one of its arguments` });
      }
    }
    if (reservedAddresses.has(id)) {
      problems.push({ file, message: 'uses an address the site needs for another page' });
    }
    if (!allArguments.some((argument) => argument.aspects.includes(id))) {
      problems.push({ file, message: 'has no arguments' });
    }
  }

  for (const [id, argument] of Object.entries(content.arguments)) {
    for (const message of [...checkArgument(argument, content), ...styleProblems(textOf(argument))]) {
      problems.push({ file: `arguments/${id}.yaml`, message });
    }
    for (const next of argument.related ?? []) {
      if (next === id || !Object.hasOwn(content.arguments, next)) {
        problems.push({ file: `arguments/${id}.yaml`, message: `suggests "${next}" next, which is not another argument` });
      }
    }
  }

  if (!options.allowUnused) {
    const usedSources = new Set(
      allArguments.flatMap(({ truePart, rebuttals }) =>
        [truePart, ...rebuttals].flatMap((part) => part.citations.map((citation) => citation.source)),
      ),
    );
    const usedVideos = new Set(
      allArguments.flatMap(({ rebuttals }) => rebuttals.flatMap(({ videos }) => videos.map(({ id }) => id))),
    );
    const message = 'is not used by any argument';
    for (const id of Object.keys(content.sources)) {
      if (!usedSources.has(id)) problems.push({ file: `sources/${id}.yaml`, message });
    }
    for (const id of Object.keys(content.videos)) {
      if (!usedVideos.has(id)) problems.push({ file: `videos/${id}.yaml`, message });
    }
  }

  return problems;
}
