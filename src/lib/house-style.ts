/** House style: British spelling, no em dashes, plain words. */
const usSpellings =
  /\b(?:\w*(?:color|flavor|favor|labor|behavior|neighbor|tumor|fiber|caliber)(?:s|ed|ing|ite|ites|al|ful)?|centers?|liters?|\w*(?:anemi[ac]|hemoglobin|leukemia|pediatric|celiac|diarrhea|edema)|estrogens?|aging|catalogs?|defense|gray|skeptic(?:s|al|ism)?|\w+yz(?:e|es|ed|ing)|\w{2,}(?:ize|izes|ized|izing|ization))\b/gi;
const sameInBritish = /^(?:maize|(?:over|under|full|mid)-?sized?|sized?|sizes|sizing|prizes?|prized|seized?|seizes|capsized?|downsized?|resized?|citizens?)$/i;
const overused =
  /\b(?:crucial(?:ly)?|robust(?:ly)?|delves?|leverag(?:e|es|ed|ing)|seamless(?:ly)?|testament|tapestry|landscape|moreover|furthermore|pivotal|nuanced?|underscores?|holistic|myriad|plethora)\b/gi;

/** Official names keep their own spelling. */
const names = /World Health Organization/g;

export function styleProblems(written: string): string[] {
  const text = written.replace(names, '');
  const problems = text.includes('\u2014') ? ['has an em dash'] : [];
  for (const [word] of text.matchAll(usSpellings)) {
    if (!sameInBritish.test(word)) problems.push(`US spelling: ${word}`);
  }
  for (const [word] of text.matchAll(overused)) problems.push(`overused word: ${word}`);
  return problems;
}
