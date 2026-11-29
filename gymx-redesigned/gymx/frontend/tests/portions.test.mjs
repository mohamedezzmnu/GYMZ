import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const asModule = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64');
const foodsText = await fs.readFile(new URL('../src/data/foods.js', import.meta.url), 'utf8');
const foodsUrl = asModule(foodsText);
const portionsText = (await fs.readFile(new URL('../src/utils/portions.js', import.meta.url), 'utf8')).replace("'../data/foods'", JSON.stringify(foodsUrl));
const { PROTEIN_OPTIONS, CARB_OPTIONS, FAT_OPTIONS } = await import(foodsUrl);
const { scaleFoodName, scaleFoodItem } = await import(asModule(portionsText));

// أسماء الأصناف لازم تبدأ بالكمية عشان تظبيط الكميات على هدف السعرات يشتغل
test('every meal-plan food name starts with a quantity and scales', () => {
  for (const [label, list] of [['protein', PROTEIN_OPTIONS], ['carb', CARB_OPTIONS], ['fat', FAT_OPTIONS]]) {
    for (const item of list) {
      const scaled = scaleFoodItem(item, 2);
      assert.notEqual(scaled.name, item.name, `${label}: "${item.name}" does not scale`);
      assert.ok(scaled.cal > item.cal, `${label}: "${item.name}" calories did not scale`);
    }
  }
});

test('template indices exist in every list', () => {
  assert.ok(PROTEIN_OPTIONS.length > 6 && CARB_OPTIONS.length > 6 && FAT_OPTIONS.length > 3);
});

test('no known name typos', () => {
  const all = [...PROTEIN_OPTIONS, ...CARB_OPTIONS, ...FAT_OPTIONS].map(f => f.name).join('\n');
  assert.ok(!/نئ|(^|\s)عقة|معقة/.test(all));
});
