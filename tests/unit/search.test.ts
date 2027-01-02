import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import type { Content } from '../../src/lib/check-content.ts';
import { loadContent } from '../../src/lib/load-content.ts';
import { buildDocs, createSearch, type SearchDoc } from '../../src/lib/search.ts';

let search: (query: string) => SearchDoc[];
/** Searches everything that is published. */
let searchAll: (query: string) => SearchDoc[];

const b12: SearchDoc = {
  id: 'aspects/test-b12',
  kind: 'aspect',
  title: 'Vitamin B12',
  aka: ['cobalamin'],
  aspectNames: [],
  path: '/test-b12',
};

beforeAll(async () => {
  const { content } = await loadContent(join(import.meta.dirname, '../../src/content'));
  // Keep this suite steady as the catalogue grows.
  const keep = ['iron', 'oxalates'];
  const some: Pick<Content, 'aspects' | 'arguments'> = {
    aspects: Object.fromEntries(Object.entries(content.aspects).filter(([id]) => keep.includes(id))),
    arguments: Object.fromEntries(
      Object.entries(content.arguments).filter(([, { aspects }]) => aspects.some((id) => keep.includes(id))),
    ),
  };
  search = createSearch([...buildDocs(some), b12]);
  searchAll = createSearch(buildDocs(content));
});

const titles = (query: string) => search(query).map(({ title }) => title);

describe('building the list', () => {
  test('an argument carries its answer, its address and its aspect names', () => {
    const found = search('oxalates in spinach stop you absorbing iron')[0];
    expect(found).toMatchObject({
      kind: 'argument',
      path: '/arguments/oxalates-block-iron',
      aspectNames: ['Oxalates', 'Iron'],
    });
    expect(found?.shortAnswer).toMatch(/^That has been tested/);
  });
  test('an aspect links to its page', () => {
    expect(search('iron').find(({ kind }) => kind === 'aspect')).toMatchObject({ title: 'Iron', path: '/iron' });
  });
});

describe('finding things', () => {
  test('a short phrase shows an answer near the top', () => {
    const top = search('plant iron').slice(0, 3);
    expect(top.some(({ kind, shortAnswer }) => kind === 'argument' && shortAnswer)).toBe(true);
  });
  test('a full spoken sentence finds the right argument first', () => {
    const [first] = search("you can't absorb iron from plants").filter(({ kind }) => kind === 'argument');
    expect(first?.title).toBe('Plant iron is barely absorbed');
  });
  test.each(['But what about oxalates?', 'oxolates', 'OXALATE', 'what about oxalate'])('%s finds Oxalates', (query) => {
    expect(titles(query)[0]).toBe('Oxalates');
  });
  test.each(['anemia', 'anaemia', 'ferritin', 'heme', 'haem iron', 'iro'])('%s finds Iron', (query) => {
    expect(titles(query)).toContain('Iron');
  });
  test.each(['b12', 'b 12', 'B-12', 'vitamin b 12'])('%s finds B12', (query) => {
    expect(titles(query)[0]).toBe('Vitamin B12');
  });
});

describe('nothing to find', () => {
  test.each(['', '   ', '???', 'but what about', 'zzzz'])('%j gives no results', (query) => {
    expect(search(query)).toEqual([]);
  });
});

test('300 entries are searched well within 50 ms', () => {
  const words = 'iron zinc protein calcium water land cost taste nature farm soy fish bone brain heart'.split(' ');
  const pick = (seed: number) => words[seed % words.length]!;
  const docs = Array.from({ length: 300 }, (_, i): SearchDoc => {
    const title = `${pick(i)} ${pick(i * 7 + 3)} ${pick(i * 3 + 1)} claim ${i}`;
    return { id: `a/${i}`, kind: 'argument', title, aka: [pick(i + 5)], aspectNames: [pick(i + 2)], path: `/a/${i}` };
  });
  const find = createSearch(docs);
  const times = Array.from({ length: 100 }, (_, i) => {
    const start = performance.now();
    find(`${pick(i)} ${pick(i + 4)} ${pick(i + 9).slice(0, 3)}`);
    return performance.now() - start;
  });
  expect(Math.max(...times)).toBeLessThan(50);
});

test.each([
  ['plant iron', ['Iron']],
  ['lions eat meat', ['Nature and evolution']],
  ['vegan kids', ['Children and pregnancy']],
  ['meat', ['Red meat', 'Meat alternatives']],
  ['creatine', ['Creatine, carnosine and taurine']],
  ['protein', ['Protein']],
  ['athletes', ['Sport and fitness']],
  ['eating disorder', ['Mental health']],
  ['K2', ['Vitamin K2']],
  ['seed oils', ['Seed oils']],
  ['ibs', ['Gut health']],
  ['carnivore diet', ['The carnivore diet']],
  ['cyanide', ['Vitamin B12']],
  ['hunter', ['Hunting']],
  ['manure', ['Soil and fertiliser']],
  ['speciesism', ['Animal rights']],
  ['preachy', ['Vegan stereotypes']],
  ['lab-grown meat', ['Meat alternatives']],
  ['zoo', ['Zoos']],
  ['leather', ['Leather, wool and fur']],
  ['thyroid', ['Thyroid issues']],
  ['arsenic', ['Heavy metals']],
  ['vegan cat', ['Pets']],
  ['vaccines', ['Animal testing and medicines']],
  ['animal testing', ['Animal testing and medicines']],
  ['horse racing', ['Horse riding and racing']],
  ['racism', ['Vegan stereotypes']],
  ['gout', ['Gout']],
  ['meat substitutes', ['Meat alternatives']],
  ['eggs', ['Eggs and honey']],
  ['french paradox', ['Cholesterol and heart disease']],
  ['france', ['Cholesterol and heart disease']],
  ['india', ['Carbs and diabetes']],
  ['cream', ['Milk and dairy']],
  ['full-fat dairy', ['Milk and dairy']],
  ['bill gates', ['Vegan stereotypes']],
  ['conspiracy', ['Vegan stereotypes']],
  ['extremists', ['Vegan stereotypes']],
  ['council bans meat', ['Personal choice and morality']],
  ['kosher', ['Culture and religion']],
  ['goat milk', ['Milk and dairy']],
  ['feta', ['Milk and dairy']],
  ['buying a puppy', ['Pets']],
  ["adopt don't shop", ['Pets']],
  ['pugs', ['Pets']],
  ['ants', ['Animal rights']],
  ['insects', ['Animal rights', 'Meat alternatives']],
  ['crickets', ['Meat alternatives']],
  ['family', ['Friends and family']],
  ['pale', ['Overall health']],
  ['skinny', ['Overall health']],
  ['i love animals', ['Animal intelligence and pain']],
  ['antibiotics', ['Antibiotics, hormones and germs']],
  ['factory farming', ['Humane farming']],
  ['avocado', ['Almonds and avocados']],
  ['almonds', ['Almonds and avocados']],
  ['sperm count', ['Fertility and periods']],
  ['plant milk', ['Milk and dairy']],
  ['dementia', ['Mental health']],
  ['cutting down', ['Making a difference']],
  ['racist', ['Vegan stereotypes']],
  ['makeup', ['Animal testing and medicines']],
  ['planet', ['Climate']],
  ['quinoa', ['Other causes and extreme cases']],
  ['organic', ['Humane farming', 'Soil and fertiliser']],
  ['coq10', ['Overall health']],
  ['countryside', ['Grass-fed and regenerative farming']],
  ['gums', ['Overall health']],
  ['selenium', ['Selenium']],
  ["i don't care", []],
  ['facing', []],
  ['libido', ['Fertility and periods']],
  ['heartburn', ['Gut health']],
  ['legal', ['Personal choice and morality']],
  ['allergies', ['Other causes and extreme cases']],
  ['do animals feel pain', ['Animal intelligence and pain']],
  ['periods', ['Fertility and periods']],
  ['polyester', ['Leather, wool and fur']],
  ['cravings', ['Overall health']],
  ['fox hunting', ['Hunting']],
  ['homesteading', ['Humane farming']],
  ['GMO', ['Soya']],
  ['food miles', ['Climate']],
  ['agave', []],
  ['magnesium', ['Overall health']],
  ['nori', ['Vitamin B12']],
  ['octopus', ['Animal intelligence and pain']],
  ['hair loss', ['Creatine, carnosine and taurine']],
  ['lactose intolerance', ['Milk and dairy']],
  ['dating', ['Friends and family']],
  ['overweight', ['Overall health']],
  ['oil', ['Seed oils']],
])('on the full catalogue, "%s" suggests only topics that fit', (query, expected) => {
  const topics = searchAll(query).filter(({ kind }) => kind === 'aspect');
  expect(topics.map(({ title }) => title)).toEqual(expected);
});

test.each([
  ["there isn't much iron in vegan food", "There isn't much iron in vegan food"],
  ['is there enough iron in plants', "There isn't much iron in vegan food"],
  ['haem iron', 'You need haem (heme) iron from meat'],
  ["iron from plants isn't absorbed", 'Plant iron is barely absorbed'],
  ['low ferritin', 'Vegans end up anaemic'],
  ["I don't want to take supplements", "Supplements aren't as good as real food"],
  ["you don't need fiber", "You don't need fibre"],
  ['blood type o', "I'm blood type O, so I need meat"],
  ['acid reflux', 'A vegan diet gives you acid reflux'],
  ['is oat milk full of sugar', 'Plant milk is full of sugar and additives'],
  ['erectile dysfunction', 'A vegan diet kills your sex drive'],
  ['body odor', 'Vegans smell'],
  ['forward facing eyes', "Our eyes face forward because we're predators"],
  ["animals don't feel pain", "Farm animals don't feel pain like we do"],
  ["fish don't feel pain", "Fish don't feel pain"],
  ['plants feel pain', 'Plants feel pain too'],
  ['not everyone can be vegan', 'Not everyone can be vegan'],
  ['soy allergy', 'Not everyone can be vegan'],
  ['eating meat is legal', 'Eating meat is legal, and everyone does it'],
  ['people will always eat meat', 'Eating meat is legal, and everyone does it'],
  ["I just don't care", "I just don't care"],
  ['smart people eat meat', 'Plenty of clever people eat meat'],
  ['veganism is a cult', 'Vegans attack anyone who quits, like a cult'],
  ['ex vegan', "Most vegans quit, so the diet doesn't work"],
  ['ethical omnivore', 'I only buy high-welfare meat'],
  ['humane meat', 'I only buy high-welfare meat'],
  ['animals would eat me', "Lions eat meat, so why shouldn't I?"],
  ['bigger problems in the world', 'Human problems should come first'],
  ['food miles', 'Eating local is better than going vegan'],
  ['my body craves meat', 'I crave meat, so my body must need it'],
  ['vegan food is bland', 'Vegan food tastes bad'],
  ['lost my period', 'A vegan diet stops your periods'],
  ['amenorrhea', 'A vegan diet stops your periods'],
  ['vegan studies are biased', 'Vegan studies are paid for by fake meat companies'],
  ['soy and memory', 'Tofu is bad for your memory'],
  ['I raise my own meat', "I raise my own animals for meat, so it's humane"],
  ['no ethical consumption', 'Capitalism is the real problem'],
  ['privilege', 'Veganism is a privilege'],
  ["animals don't know any different", "Animals don't know they're being exploited"],
  ['polyester', 'Synthetic clothes are plastic, so wool is better'],
  ['the cow would die anyway', 'One person makes no difference'],
  ['God made them tasty', 'God gave us animals to eat'],
  ['fake meat spikes blood sugar', 'Fake meat is ultra-processed junk'],
  ['agave', 'Eating honey helps to save the bees'],
  ['vegans are overweight', 'A vegan diet makes you fat'],
  ['magnesium', "Vegans don't get enough magnesium"],
  ['does creatine cause hair loss', 'Vegan athletes are held back by low creatine'],
  ['going bald', 'Vegan athletes are held back by low creatine'],
  ['spirulina', "If veganism were healthy, you wouldn't need a B12 supplement"],
  ['chicken is healthy', "Chicken is healthy, it's only red meat that's bad"],
  ['coconut oil', 'Coconut oil is as bad as butter'],
  ['vegans look old', 'Vegans age faster'],
  ['lactose intolerance', 'Humans have always drunk milk'],
  ['where do you draw the line', "It's just where you draw the line"],
  ["it's easier to eat meat", "I agree with vegans, but I'm not going to change"],
  ['would a vegan date a meat eater', "Vegans won't date meat eaters"],
  ['octopus', "We're more intelligent than animals"],
  ['balance of nature', "Lions eat meat, so why shouldn't I?"],
  ['cramps', "Vegans don't get enough magnesium"],
  ['soil is depleted', 'Vegetables have lost their nutrients, so you need meat'],
  ['cow farts', 'Cow methane is just part of a natural cycle'],
  ['mummies', 'Grain made the ancient Egyptians fat and ill'],
  ['low energy', 'I tried being vegan and felt awful'],
  ['unrealistic', 'The world will never go vegan'],
  ['cycle of life', 'I just eat what feels right to me'],
  ['the animal is already dead', "I don't kill the animals myself"],
  ['hadza', 'Cavemen ate mostly meat'],
  ['food pyramid', 'The official dietary guidelines made us ill'],
  ['broccoli is man-made', "Vegetables are man-made, so we didn't evolve to eat them"],
  ['lean mass hyper-responder', "High cholesterol is harmless if you're lean and low-carb"],
  ['conflicting studies', 'Nutrition advice keeps changing'],
  ['satiety', 'I need meat to feel full'],
  ['food compass', 'Scientists say Lucky Charms are healthier than beef'],
  ['do vegans judge me', "Vegans think I'm a bad person"],
  ['ecofascism', 'Veganism is fascist'],
  ['honour the animal', 'I respect the animals I eat'],
  ['honor the animal', 'I respect the animals I eat'],
  ['yolo', "Life's too short not to eat what I like"],
  ['breast cancer survivors', 'Soya causes cancer'],
  ['gestational diabetes', 'A vegan pregnancy harms the baby'],
  ['twin study', 'Vegan studies are paid for by fake meat companies'],
  ['depression', 'Giving up meat makes you depressed'],
  ['bird flu', 'Farming has nothing to do with pandemics'],
  ['immune system', 'Vegans have weak immune systems'],
  ['cancer feeds on sugar', 'Sugar feeds cancer, so you should cut out carbs'],
  ['ketosis', "I don't need carbs, and my blood tests are great on meat"],
  ['720 eggs', 'Eggs are good for you'],
])('on the full catalogue, "%s" puts the right answer first', (query, expected) => {
  const answers = searchAll(query).filter(({ kind }) => kind === 'argument');
  expect(answers[0]?.title).toBe(expected);
});

test('one word puts the whole topic above a single answer', () => {
  expect(searchAll('religion')[0]).toMatchObject({ kind: 'aspect', title: 'Culture and religion' });
});

test.each([
  ['cars', 'carbs'],
  ['carbon', 'carbs'],
  ['plane', 'plants'],
  ['planes', 'plants'],
  ['planet', 'plants'],
  ['flight', 'rights'],
  ['flights', 'rights'],
  ['agave', 'gave '],
  ['cramps', 'crops'],
])('on the full catalogue, "%s" is not taken for a misspelling of %s', (query, other) => {
  const titles = searchAll(query).map(({ title }) => title.toLowerCase());
  expect(titles.filter((title) => title.includes(other.slice(0, -1)) && !title.includes(query))).toEqual([]);
});

test.each(['racism', 'racist'])('on the full catalogue, "%s" is not taken for a misspelling of racing', (query) => {
  const found = searchAll(query).map(({ title }) => title);
  expect(found).toContain('Veganism is for white people');
  expect(found).not.toContain('Racehorses are treated like royalty');
});

test.each([
  ['protien', 'Protein'],
  ['protine', 'Protein'],
  ['zink', 'Zinc'],
  ['calcuim', 'Calcium and bones'],
  ['soybean', 'Soya'],
  ['colesterol', 'Cholesterol and heart disease'],
  ['omega 3', 'Omega-3'],
  ['oxolates', 'Oxalates'],
  ['iodene', 'Iodine'],
])('on the full catalogue, "%s" finds %s', (query, expected) => {
  expect(searchAll(query).find(({ kind }) => kind === 'aspect')?.title).toBe(expected);
});

test.each([
  ['beef heart health', 'Beef is good for your heart'],
  ['beef bloodwork', 'Beef is good for your heart'],
  ['why not just be vegetarian', 'Being vegetarian is enough'],
  ['cutting down on meat', 'Eating less meat is enough'],
  ['bacon', 'Meat tastes too good to give up'],
  ['100 companies', 'Just 100 companies cause 71% of emissions'],
  ['child labor', "Vegans' B12 tablets use cobalt mined by children"],
  ["alzheimer's", 'Meat protects you from dementia'],
  ['oat milk', 'Swapping to plant milk leaves you short of nutrients'],
  ['hormones in meat', 'Meat is natural, but vegan food is full of chemicals'],
  ['why do vegans want food that tastes like meat', "If vegans don't want meat, why do they eat fake meat?"],
  ['just eat meat', "If vegans don't want meat, why do they eat fake meat?"],
  ['why not just eat real meat', "If vegans don't want meat, why do they eat fake meat?"],
  ['meat substitutes', "If vegans don't want meat, why do they eat fake meat?"],
  ['mock meat', "If vegans don't want meat, why do they eat fake meat?"],
  ['why call it a burger', "If vegans don't want meat, why do they eat fake meat?"],
  ['are eggs healthy', 'Eggs are good for you'],
  ['backyard eggs', "There's nothing wrong with eggs from backyard hens"],
  ['cheese is good for your heart', 'Full-fat dairy is good for your heart'],
  ['dairy and dementia', 'Full-fat dairy protects your brain'],
  ['low cholesterol', "Vegans' cholesterol is too low"],
  ['red wine', 'The French eat butter and cheese and have less heart disease'],
  ['french paradox', 'The French eat butter and cheese and have less heart disease'],
  ['indians are vegetarian', 'India is mostly vegetarian and full of diabetes'],
  ['diabetes', 'Vegan diets are too high in carbs and cause diabetes'],
  ['veganism is extreme', 'Veganism is extreme'],
  ['make meat illegal', 'Vegans want to ban meat'],
  ['bill gates', 'Veganism is a plot by the elites'],
  ['is veganism a cult', 'Vegans attack anyone who quits, like a cult'],
  ['eat bugs', 'We should eat insects instead'],
  ['halal', 'Halal and kosher slaughter is painless'],
  ['humane slaughter', 'I only buy high-welfare meat'],
  ["goat's cheese", "Goat's milk is kinder than cow's milk"],
  ['pugs', "There's nothing wrong with buying from a good breeder"],
  ['vegan dog food', 'Feeding a cat or dog a vegan diet is abuse'],
  ['do vegans kill bugs', 'Vegans kill bugs too'],
  ['edible insects', 'We should eat insects instead'],
  ['crickets', 'We should eat insects instead'],
  ["my parents won't let me be vegan", 'Going vegan will upset your family'],
  ['always tired', 'Vegans look pale and ill'],
  ['would you eat a dog', 'I love animals, I just eat meat'],
  ['animal lover', 'I love animals, I just eat meat'],
  ['farm subsidies', 'Being vegan is too expensive'],
  ['gout', 'Beans and soya give you gout'],
  ['plants are alive', 'Plants feel pain too'],
  ['vegans are preachy', 'Vegans force their beliefs on everyone'],
  ['stop forcing your opinions on me', 'Vegans force their beliefs on everyone'],
  ['militant vegans', 'Vegans force their beliefs on everyone'],
  ['animals kill each other', "Lions eat meat, so why shouldn't I?"],
  ["it's just the food chain", "We're at the top of the food chain"],
  ['piers morgan bees', "Almonds and avocados aren't vegan, because bees die for them"],
  ['avocado food miles', 'Avocados are worse for the planet than meat'],
  ['eating meat is natural', "Lions eat meat, so why shouldn't I?"],
  ['natural to eat meat', "Lions eat meat, so why shouldn't I?"],
  ['cavemen', 'Cavemen ate mostly meat'],
  ['caveman diet', 'Cavemen ate mostly meat'],
  ['paleo diet', 'Cavemen ate mostly meat'],
  ['hunter gatherers', 'Cavemen ate mostly meat'],
  ['our ancestors ate meat', 'Cavemen ate mostly meat'],
  ['is veganism dying', 'Veganism is a dying fad'],
  ['veganism is a fad', 'Veganism is a dying fad'],
  ['how many vegans are there', 'Veganism is a dying fad'],
  ['vegan restaurants closing', 'Veganism is a dying fad'],
  ['children need milk', "Children need cow's milk to grow"],
  ['milk makes you taller', "Children need cow's milk to grow"],
  ['cow milk for toddlers', "Children need cow's milk to grow"],
  ['oat milk for kids', "Children need cow's milk to grow"],
  ['children need meat', 'Raising a child vegan is dangerous'],
  ['vegan kids', 'Raising a child vegan is dangerous'],
  ['vegan children', 'Raising a child vegan is dangerous'],
  ['pescatarian', 'Fish eaters are healthier than vegans'],
  ['is fish healthier than vegan', 'Fish eaters are healthier than vegans'],
  ['do fish feel pain', "Fish don't feel pain"],
  ['vegans hate farmers', 'Vegans hate farmers'],
  ['no farmers no food', 'Vegans hate farmers'],
  ['what about the farmers', 'Farmers would lose their jobs'],
  ['everything in moderation', 'Everything in moderation'],
  ['meat in moderation', 'Everything in moderation'],
  ['meat is a luxury', 'Meat is a luxury, like music'],
  ['unnecessary', 'Meat is a luxury, like music'],
  ['inuit', "The Inuit and Maasai live on meat and they're healthy"],
  ['maasai diet', "The Inuit and Maasai live on meat and they're healthy"],
  ['masai', "The Inuit and Maasai live on meat and they're healthy"],
  ['eskimos eat meat', "The Inuit and Maasai live on meat and they're healthy"],
  ['indigenous people', 'Veganism ignores indigenous people'],
  ['teeth', 'A vegan diet ruins your teeth'],
  ['cavities', 'A vegan diet ruins your teeth'],
  ['gum disease', 'A vegan diet ruins your teeth'],
  ['canine teeth', "We have canine teeth, so we're meant to eat meat"],
  ['feed the world', "There wouldn't be enough food if everyone went vegan"],
  ['what if everyone went vegan', "There wouldn't be enough food if everyone went vegan"],
  ['world hunger', "There wouldn't be enough food if everyone went vegan"],
  ['eat beef not chicken', 'Eat beef instead of chicken, and fewer animals die'],
  ['beef vs chicken', 'Eat beef instead of chicken, and fewer animals die'],
  ['vegans shouldnt have pets', "Vegans shouldn't have pets"],
  ['can vegans have pets', "Vegans shouldn't have pets"],
  ['buying a puppy', "There's nothing wrong with buying from a good breeder"],
  ['symbiotic relationship with animals', 'Farm animals get a good deal from us'],
  ['mutual benefit', 'Farm animals get a good deal from us'],
  ['veganism is a religion', 'Veganism is a religion'],
  ['is veganism a religion', 'Veganism is a religion'],
  ['flying is worse than meat', 'Flying and having children are worse for the planet than meat'],
  ['having kids', 'Flying and having children are worse for the planet than meat'],
  ['flights', 'Flying and having children are worse for the planet than meat'],
  ['countryside needs grazing', 'The countryside needs grazing animals'],
  ['hill farming', 'The countryside needs grazing animals'],
  ['sheep on the hills', 'The countryside needs grazing animals'],
  ['being vegan is too hard', 'Being vegan is too hard'],
  ['its inconvenient', 'Being vegan is too hard'],
  ['convenience', 'Being vegan is too hard'],
  ['eating out', 'Being vegan is too hard'],
  ['i dont have time to cook', 'Being vegan is too hard'],
  ['vegan at a restaurant', 'Being vegan is too hard'],
  ['oats', 'Oats are bad for you'],
  ['oatmeal', 'Oats are bad for you'],
  ['porridge', 'Oats are bad for you'],
  ['lettuce', 'Lettuce is worse for the climate than meat'],
  ['salad is worse than bacon', 'Lettuce is worse for the climate than meat'],
  ['quinoa', 'Quinoa for vegans starves farmers in Peru'],
  ['bolivia', 'Quinoa for vegans starves farmers in Peru'],
  ['coq10', "Vegans don't get CoQ10"],
  ['ubiquinol', "Vegans don't get CoQ10"],
  ['coenzyme q10', "Vegans don't get CoQ10"],
  ['call it milk', "You can't call it milk if it's from a plant"],
  ['almonds dont have nipples', "You can't call it milk if it's from a plant"],
  ['oatly', "You can't call it milk if it's from a plant"],
  ['organic meat', 'I only eat organic meat'],
  ['organic chicken', 'I only eat organic meat'],
  ['organic', 'I only eat organic meat'],
  ['free range is fine', 'I only buy high-welfare meat'],
  ['brain fog', 'Vegans look pale and ill'],
  ['cashews', 'Vegans ignore exploited farm workers'],
])('"%s" finds "%s" first', (query, expected) => {
  const [first] = searchAll(query).filter(({ kind }) => kind === 'argument');
  expect(first?.title).toBe(expected);
});

describe('US and British spelling', () => {
  // Each pair must find the other, whichever one the catalogue happens to use.
  test.each([
    ['heme', 'haem'],
    ['non-heme', 'non-haem'],
    ['nonheme', 'nonhaem'],
    ['anemia', 'anaemia'],
    ['anemic', 'anaemic'],
    ['hemoglobin', 'haemoglobin'],
    ['hemorrhagic', 'haemorrhagic'],
    ['estrogen', 'oestrogen'],
    ['diarrhea', 'diarrhoea'],
    ['fetus', 'foetus'],
    ['pediatric', 'paediatric'],
    ['gynecomastia', 'gynaecomastia'],
    ['celiac', 'coeliac'],
    ['soy', 'soya'],
    ['fiber', 'fibre'],
    ['goiter', 'goitre'],
    ['liters', 'litres'],
    ['color', 'colour'],
    ['flavored', 'flavoured'],
    ['behavior', 'behaviour'],
    ['tumors', 'tumours'],
    ['iodized', 'iodised'],
    ['pasteurized', 'pasteurised'],
    ['fertilizer', 'fertiliser'],
    ['analyze', 'analyse'],
    ['organization', 'organisation'],
    ['labeling', 'labelling'],
    ['modeled', 'modelled'],
    ['catalog', 'catalogue'],
    ['sulfur', 'sulphur'],
    ['aging', 'ageing'],
    ['skeptic', 'sceptic'],
    ['defense', 'defence'],
    ['gray', 'grey'],
    ['plowing', 'ploughing'],
    ['yogurt', 'yoghurt'],
    ['corn', 'maize'],
    ['mom', 'mum'],
    ['fulfill', 'fulfil'],
    ['grams', 'grammes'],
    ['defenses', 'defences'],
    ['meager', 'meagre'],
  ])('%s and %s are the same word', (us, british) => {
    const entry = (id: string, word: string): SearchDoc => ({
      id,
      kind: 'argument',
      title: `Something about ${word}`,
      aka: [],
      aspectNames: [],
      path: `/${id}`,
    });
    const find = createSearch([entry('us', us), entry('british', british), entry('neither', 'spinach')]);
    expect(find(us).map(({ id }) => id).sort()).toEqual(['british', 'us']);
    // The same order too. Typo tolerance alone would rank the spelling that was typed first.
    expect(find(british)).toEqual(find(us));
  });

  test.each([
    ['heme iron', 'haem iron', 'You need haem (heme) iron from meat'],
    ['non-heme iron', 'non-haem iron', undefined],
    ['anemia', 'anaemia', 'Vegans end up anaemic'],
    ['soy estrogen', 'soya oestrogen', 'Soya feminises men'],
    ['iodized salt', 'iodised salt', undefined],
    ['hemorrhagic stroke', 'haemorrhagic stroke', undefined],
  ])('on the full catalogue, "%s" and "%s" give the same results', (us, british, first) => {
    const found = searchAll(us).map(({ title }) => title);
    expect(found).not.toEqual([]);
    expect(searchAll(british).map(({ title }) => title)).toEqual(found);
    if (first) expect(searchAll(us).find(({ kind }) => kind === 'argument')?.title).toBe(first);
  });
});

describe('spelling rules leave ordinary words alone', () => {
  test.each([
    ['killed', 'Vegans kill animals too, because of crop deaths'],
    ['killer', 'Vegans kill animals too, because of crop deaths'],
    ['potatoes', "Your body can't turn carrots into vitamin A"],
    ['algal', "You can't get proper omega-3 without eating fish"],
    ['algae', "You can't get proper omega-3 without eating fish"],
    ['eating disorder', 'Veganism is just an eating disorder'],
  ])('"%s" finds the right argument', (query, expected) => {
    const found = searchAll(query).filter(({ kind }) => kind === 'argument');
    expect(found.map(({ title }) => title)).toContain(expected);
  });
  test.each(['home', 'theme', 'hemp'])('"%s" is not mistaken for heme', (query) => {
    expect(searchAll(query).map(({ title }) => title)).not.toContain('Iron');
  });
  test.each(['constructor', 'toString', '__proto__'])('"%s" does not break the search', (query) => {
    expect(() => search(query)).not.toThrow();
  });
});
