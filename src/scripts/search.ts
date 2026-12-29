import { createSearch, type SearchDoc } from '../lib/search.ts';

const input = document.querySelector<HTMLInputElement>('#search')!;
const status = document.querySelector<HTMLElement>('#search-status')!;
const topics = document.querySelector<HTMLElement>('#topics')!;
const results = document.querySelector<HTMLElement>('#results')!;
const topicList = results.querySelector<HTMLUListElement>('[data-topics]')!;
const answerList = results.querySelector<HTMLUListElement>('[data-answers]')!;
const topicTemplate = document.querySelector<HTMLTemplateElement>('#topic-result')!;
const answerTemplate = document.querySelector<HTMLTemplateElement>('#answer-result')!;

const docs = JSON.parse(document.querySelector('#search-data')!.textContent) as SearchDoc[];
const search = createSearch(docs);
const count = (number: number, word: string) => `${number} ${word}${number === 1 ? '' : 's'}`;

function item(template: HTMLTemplateElement, doc: SearchDoc): Node {
  const copy = template.content.cloneNode(true) as DocumentFragment;
  const link = copy.querySelector('a')!;
  link.href = doc.path;
  link.textContent = doc.title;
  const answer = copy.querySelector('[data-answer]');
  if (answer) answer.textContent = doc.shortAnswer ?? '';
  return copy;
}

let announcement: ReturnType<typeof setTimeout> | undefined;

/** Waits for a pause in typing, so a screen reader is not interrupted by every letter. */
function announce(message: string) {
  clearTimeout(announcement);
  announcement = setTimeout(() => (status.textContent = message), message ? 300 : 0);
}

function show() {
  const query = input.value.trim();
  const found = query ? search(query) : [];
  const foundTopics = found.filter(({ kind }) => kind === 'aspect');
  const answers = found.filter(({ kind }) => kind === 'argument').slice(0, 20);

  topicList.replaceChildren(...foundTopics.map((doc) => item(topicTemplate, doc)));
  topicList.hidden = foundTopics.length === 0;
  answerList.replaceChildren(...answers.map((doc) => item(answerTemplate, doc)));
  results.hidden = found.length === 0;
  topics.hidden = found.length > 0;

  if (!query) announce('');
  else if (found.length === 0) announce(`Nothing found for “${query}”. Try another word, or pick a topic.`);
  else {
    const parts = [answers.length && count(answers.length, 'answer'), foundTopics.length && count(foundTopics.length, 'topic')];
    announce(`${parts.filter(Boolean).join(' and ')} found.`);
  }

  // Keeps the search in the address, so going back from an answer returns to the same results.
  const address = new URL(location.href);
  if (query) address.searchParams.set('q', query);
  else address.searchParams.delete('q');
  history.replaceState(history.state, '', address);
}

input.value ||= new URL(location.href).searchParams.get('q') ?? '';
input.addEventListener('input', show);
input.form!.addEventListener('submit', (event) => event.preventDefault());
if (input.value) show();
