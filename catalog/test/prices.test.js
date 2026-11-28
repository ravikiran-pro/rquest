'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { transform, validate, PRICE_SOURCES } = require('../sources/prices');

const good = {
  item_id: 'src:jan-aushadhi:1',
  price_kind: 'mrp',
  amount: '45.50',
  pack_basis: "10's",
  source: 'jan-aushadhi-list',
  source_url: 'https://www.janaushadhi.gov.in/',
  as_of: '2026-11-01',
  _file: 'reference_prices.csv',
};

test('a well-formed price row is accepted with its source confidence', () => {
  assert.deepEqual(validate(good), []);
  const out = transform({ version: 'seed-1', rows: [good] });
  assert.equal(out.rejects.length, 0);
  assert.equal(out.entities.item_prices.length, 1);
  const p = out.entities.item_prices[0];
  assert.equal(p.amount, 45.5);
  assert.equal(p.currency, 'INR');
  assert.equal(p.confidence, PRICE_SOURCES['jan-aushadhi-list'].confidence);
});

test('rejects unknown sources, kinds the source may not state, and bad values', () => {
  assert.match(validate({ ...good, source: 'some-shop' }).join(), /unknown price source/);
  assert.match(validate({ ...good, price_kind: 'ceiling_price' }).join(), /cannot state/);
  assert.match(validate({ ...good, amount: '0' }).join(), /amount/);
  assert.match(validate({ ...good, amount: '₹45' }).join(), /amount/);
  assert.match(validate({ ...good, as_of: '01/11/2026' }).join(), /as_of/);
  assert.match(validate({ ...good, source_url: 'http://insecure.example' }).join(), /https/);
  assert.match(validate({ ...good, item_id: 'Aceclofenac' }).join(), /item_id/);
});

test('a repeated (item, kind, source) inside the seed files is rejected, not silently merged', () => {
  const out = transform({ version: 'seed-1', rows: [good, { ...good, amount: '46' }] });
  assert.equal(out.entities.item_prices.length, 1);
  assert.equal(out.rejects.length, 1);
  assert.match(out.rejects[0].reason, /duplicate/);
});

test('an empty seed (header only) yields no rows and no rejects', () => {
  const out = transform({ version: 'seed-0', rows: [] });
  assert.deepEqual(out.entities.item_prices, []);
  assert.deepEqual(out.rejects, []);
});
