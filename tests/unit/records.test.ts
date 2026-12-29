import { describe, expect, test } from 'vitest';
import { parseCrossref, parsePubMed, sourceId, sourceType } from '../../scripts/lib/records.ts';

const pubMed = (over: { types?: string[]; abstract?: string } = {}) => `<PubmedArticleSet><PubmedArticle><MedlineCitation>
<PMID Version="1">123</PMID><Article><Journal><JournalIssue><PubDate><Year>2004</Year></PubDate></JournalIssue>
<Title>Journal of Testing</Title><ISOAbbreviation>J Test</ISOAbbreviation></Journal>
<ArticleTitle>Iron &amp; <i>spinach</i>: a trial.</ArticleTitle>
<ELocationID EIdType="doi" ValidYN="Y">10.1/abc</ELocationID>${over.abstract ?? ''}
<AuthorList><Author><LastName>Ünal</LastName><Initials>A</Initials></Author><Author><LastName>Smith</LastName><Initials>BC</Initials></Author></AuthorList>
<PublicationTypeList>${(over.types ?? ['Journal Article']).map((type) => `<PublicationType UI="D1">${type}</PublicationType>`).join('')}</PublicationTypeList>
</Article></MedlineCitation><PubmedData><ArticleIdList><ArticleId IdType="doi">10.1/abc</ArticleId></ArticleIdList>
<ReferenceList><Reference><ArticleIdList><ArticleId IdType="doi">10.9/other</ArticleId></ArticleIdList></Reference></ReferenceList></PubmedData></PubmedArticle></PubmedArticleSet>`;

describe('PubMed', () => {
  test('reads the study details as plain text', () => {
    expect(parsePubMed(pubMed())).toEqual({
      title: 'Iron & spinach: a trial',
      authors: 'Ünal A, Smith BC',
      year: 2004,
      publisher: 'J Test',
      doi: '10.1/abc',
      pmid: '123',
      publicationTypes: ['Journal Article'],
      retracted: false,
    });
  });
  test('joins a labelled abstract', () => {
    const abstract =
      '<Abstract><AbstractText Label="METHODS">We <b>fed</b> people.</AbstractText><AbstractText Label="RESULTS">P &lt; 0.05.</AbstractText></Abstract>';
    expect(parsePubMed(pubMed({ abstract })).abstract).toBe('METHODS: We fed people.\nRESULTS: P < 0.05.');
  });
  test('has no abstract when the record has none', () => {
    expect(parsePubMed(pubMed()).abstract).toBeUndefined();
  });
  test('spots a retracted study', () => {
    expect(parsePubMed(pubMed({ types: ['Journal Article', 'Retracted Publication'] })).retracted).toBe(true);
  });
  test('rejects a reply with no study in it', () => {
    expect(() => parsePubMed('<PubmedArticleSet></PubmedArticleSet>')).toThrow('No study');
  });
});

describe('Crossref', () => {
  const message = {
    title: ['Food &amp; land'],
    author: [{ given: 'Joseph', family: 'Poore' }, { name: 'The Group' }],
    'container-title': ['Science'],
    issued: { 'date-parts': [[2018, 6, 1]] },
    DOI: '10.1/xyz',
    type: 'journal-article',
  };
  test('reads the study details and decodes the title', () => {
    expect(parseCrossref({ message })).toEqual({
      title: 'Food & land',
      authors: 'Poore J, The Group',
      year: 2018,
      publisher: 'Science',
      doi: '10.1/xyz',
      publicationTypes: ['journal-article'],
      retracted: false,
    });
  });
  test('spots a retraction notice', () => {
    expect(parseCrossref({ message: { ...message, 'updated-by': [{ type: 'retraction' }] } }).retracted).toBe(true);
  });
});

test.each([
  [['Journal Article', 'Randomized Controlled Trial'], 'trial'],
  [['Journal Article', 'Meta-Analysis'], 'review'],
  [['Systematic Review'], 'review'],
  [['Journal Article'], 'other-study'],
])('sorts %j as %s', (types, expected) => {
  expect(sourceType(types)).toBe(expected);
});

test('names a source file after the first author and year', () => {
  expect(sourceId({ authors: 'Ünal A, Smith BC', year: 2004 })).toBe('unal-2004');
  expect(sourceId({ authors: "O'Neil CE", year: 2012 })).toBe('oneil-2012');
  expect(sourceId({ authors: 'van der Berg J', year: 2012 })).toBe('van-der-berg-2012');
});
