// Picks the best everyday plant sources of each nutrient and saves them in src/data/nutrient-foods.json.
// The figures come from VeganNutrients, at the version named below. To update them, change the version and run:
//   node scripts/nutrient-foods.ts
import { writeFileSync } from 'node:fs';
import { nutrients, type NutrientFood, type NutrientId } from '../src/lib/nutrients.ts';

const version = 'd1bc4fde8cfcc2bc1406f88fc10788130439d4a1';
const address = `https://raw.githubusercontent.com/darkixion/plant_based_info/${version}/src/data/nutrients.json`;
const shown = 8;
/** Beans and lentils would fill most of the lists, so each list keeps only the best three. */
const mostPulses = 3;
const isPulse = ({ serving }: NutrientFood) => serving === 'half a tin' || serving === '4 tablespoons';

interface Table {
  nutrients: { id: string; unit: string }[];
  /** `v` holds one value per 100 g for each nutrient, in the same order. */
  foods: { name: string; state: string; v: (number | null)[] }[];
}

/**
 * Everyday foods and a realistic serving of each. Sorting by 100 g would put ground turmeric at the top for iron.
 * Left out: herbs and spices, protein powders, foods whose figure depends on what the maker added, and foods that are
 * hard to find in British shops.
 */
const servings: [food: string, name: string, serving: string, grams: number][] = [
  ['Lentils|cooked', 'Lentils', 'half a tin', 120],
  ['Chickpeas|cooked', 'Chickpeas', 'half a tin', 120],
  ['Black beans|cooked', 'Black beans', 'half a tin', 120],
  ['Kidney beans|cooked', 'Kidney beans', 'half a tin', 120],
  ['Pinto beans|cooked', 'Pinto beans', 'half a tin', 120],
  ['Cannellini beans|cooked', 'Cannellini beans', 'half a tin', 120],
  ['Butter beans|cooked', 'Butter beans', 'half a tin', 120],
  ['Haricot beans|cooked', 'Haricot beans', 'half a tin', 120],
  ['Split peas|cooked', 'Split peas, cooked', '4 tablespoons', 120],
  ['Broad beans|cooked', 'Broad beans', '3 tablespoons', 80],
  ['Green peas|cooked', 'Peas', '3 tablespoons', 80],
  ['Edamame|cooked', 'Edamame beans', '3 tablespoons', 80],
  ['Tofu|firm', 'Firm tofu', 'a third of a block', 100],
  ['Tempeh|', 'Tempeh', 'half a pack', 100],
  ['TVP|dry', 'Soya mince, dried', 'a handful', 25],
  ['Oats|rolled, dry', 'Porridge oats', 'a small bowl', 40],
  ['Quinoa|cooked', 'Quinoa, cooked', 'a side portion', 150],
  ['Brown rice|cooked', 'Brown rice, cooked', 'a side portion', 150],
  ['Buckwheat|cooked', 'Buckwheat, cooked', 'a side portion', 150],
  ['Bulgur wheat|cooked', 'Bulgur wheat, cooked', 'a side portion', 150],
  ['Couscous|cooked', 'Couscous, cooked', 'a side portion', 150],
  ['Pearl barley|cooked', 'Pearl barley, cooked', 'a side portion', 150],
  ['Wholewheat pasta|cooked', 'Wholewheat pasta, cooked', 'a plateful', 180],
  ['Rye bread|', 'Rye bread', '2 slices', 64],
  ['Almonds|', 'Almonds', 'a handful', 30],
  ['Walnuts|', 'Walnuts', 'a handful', 30],
  ['Cashews|', 'Cashews', 'a handful', 30],
  ['Peanuts|', 'Peanuts', 'a handful', 30],
  ['Pistachios|', 'Pistachios', 'a handful', 30],
  ['Hazelnuts|', 'Hazelnuts', 'a handful', 30],
  ['Pecans|', 'Pecans', 'a handful', 30],
  ['Pine nuts|dried', 'Pine nuts', '1 tablespoon', 10],
  ['Brazil nuts|', 'Brazil nuts', '2 nuts', 10],
  ['Pumpkin seeds|', 'Pumpkin seeds', '2 tablespoons', 20],
  ['Sunflower seeds|', 'Sunflower seeds', '2 tablespoons', 20],
  ['Hemp seeds|hulled', 'Hemp seeds', '2 tablespoons', 20],
  ['Sesame seeds|', 'Sesame seeds', '1 tablespoon', 10],
  ['Chia seeds|', 'Chia seeds', '1 tablespoon', 12],
  ['Flaxseed|', 'Ground flaxseed (linseed)', '1 tablespoon', 10],
  ['Tahini|from roasted kernels', 'Tahini', '1 tablespoon', 15],
  ['Peanut butter|smooth', 'Peanut butter', '1 tablespoon', 15],
  ['Almond butter|', 'Almond butter', '1 tablespoon', 15],
  ['Rapeseed oil|', 'Rapeseed (vegetable) oil', '1 tablespoon', 14],
  ['Flaxseed oil|cold pressed', 'Flaxseed oil', '1 teaspoon', 5],
  ['Walnut oil|', 'Walnut oil', '1 tablespoon', 14],
  ['Cocoa powder|unsweetened', 'Cocoa powder', '1 tablespoon', 5],
  ['Broccoli|cooked', 'Broccoli', '2 florets', 80],
  ['Brussels sprouts|cooked', 'Brussels sprouts', '8 sprouts', 80],
  ['Cauliflower|cooked', 'Cauliflower', '8 florets', 80],
  ['Spinach|raw', 'Spinach, raw', 'a cereal bowl', 80],
  ['Kale|raw', 'Kale, raw', '2 handfuls', 80],
  ['Pak choi|raw', 'Pak choi, raw', '1 small head', 80],
  ['Watercress|raw', 'Watercress', 'a cereal bowl', 80],
  ['Cabbage|raw', 'Cabbage, raw', '3 tablespoons', 80],
  ['Asparagus|cooked', 'Asparagus', '5 spears', 80],
  ['Green beans|cooked', 'Green beans', '4 heaped tablespoons', 80],
  ['Okra|cooked', 'Okra', '8 medium', 80],
  ['Beetroot|cooked', 'Beetroot', '3 small', 80],
  ['Carrots|raw', 'Carrot, raw', '1 medium', 80],
  ['Butternut squash|baked', 'Butternut squash', '3 tablespoons', 80],
  ['Sweet potato|baked', 'Sweet potato, baked', '1 medium', 130],
  ['Potato|baked, with skin', 'Baked potato', '1 medium', 180],
  ['Sweetcorn|cooked', 'Sweetcorn', '3 tablespoons', 80],
  ['Bell pepper|red, raw', 'Red pepper, raw', 'half', 80],
  ['Bell pepper|green, raw', 'Green pepper, raw', 'half', 80],
  ['Tomatoes|raw', 'Tomato', '1 medium', 80],
  ['Mushrooms|white, raw', 'Mushrooms', 'a handful', 80],
  ['Shiitake mushrooms|raw', 'Shiitake mushrooms', 'a handful', 80],
  ['Oyster mushrooms|raw', 'Oyster mushrooms', 'a handful', 80],
  ['Avocado|', 'Avocado', 'half', 80],
  ['Banana|', 'Banana', '1 medium', 100],
  ['Orange|raw', 'Orange', '1 medium', 140],
  ['Kiwi|raw', 'Kiwi fruit', '2 fruits', 140],
  ['Strawberries|raw', 'Strawberries', '7 berries', 80],
  ['Blackberries|raw', 'Blackberries', 'a handful', 80],
  ['Raspberries|raw', 'Raspberries', '2 handfuls', 80],
  ['Mango|raw', 'Mango', '2 slices', 80],
  ['Cantaloupe|raw', 'Cantaloupe melon', '1 slice', 80],
  ['Dried figs|dried', 'Dried figs', '2 figs', 30],
  ['Dried apricots|dried', 'Dried apricots', '4 apricots', 30],
  ['Prunes|dried', 'Prunes', '3 prunes', 30],
  ['Raisins|', 'Raisins', '1 tablespoon', 30],
];

/** Spinach calcium is there, but almost none of it is absorbed. */
const leftOut: Partial<Record<NutrientId, string[]>> = { calcium: ['Spinach|raw'] };

const response = await fetch(address);
if (!response.ok) throw new Error(`${address}: ${response.status}`);
const table = (await response.json()) as Table;
const foods = new Map(table.foods.map((food) => [`${food.name}|${food.state}`, food]));

const result = Object.fromEntries(
  nutrients.map(({ id, column, unit }) => {
    const at = table.nutrients.findIndex((nutrient) => nutrient.id === column);
    if (table.nutrients[at]?.unit !== unit) throw new Error(`${id}: expected ${unit}`);
    const rows = servings
      .filter(([food]) => !leftOut[id]?.includes(food))
      .map(([food, name, serving, grams]): NutrientFood => {
        const found = foods.get(food);
        if (!found) throw new Error(`No such food: ${food}`);
        return { name, serving, grams, amount: Number((((found.v[at] ?? 0) * grams) / 100).toPrecision(4)) };
      });
    const ranked = rows.sort((a, b) => b.amount - a.amount);
    const pulses = new Set(ranked.filter(isPulse).slice(0, mostPulses));
    return [id, ranked.filter((row) => !isPulse(row) || pulses.has(row)).slice(0, shown)];
  }),
);
writeFileSync('src/data/nutrient-foods.json', `${JSON.stringify({ version, foods: result }, null, 2)}\n`);
for (const [id, rows] of Object.entries(result)) {
  console.log(`${id}: ${rows.map(({ name, amount }) => `${name} ${amount}`).join(', ')}`);
}
