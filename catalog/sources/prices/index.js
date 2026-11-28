'use strict';

/**
 * Source: reference prices for catalogue items, kept in catalog.item_prices (migration 7).
 *
 * Input: seeds/prices/*.csv, one row per (item, price kind, source):
 *   item_id,price_kind,amount,pack_basis,source,source_url,as_of
 * Only the sources listed in PRICE_SOURCES below may be used. Each one has a licence and a
 * confidence, so adding a price source is a reviewed code change, not a file edit. A source
 * may only change its own rows; a row that disappears from its file is deactivated.
 */

const path = require('path');
const fs = require('fs');
const { sha256, sha256File } = require('../../lib/hash');
const { readCsv } = require('../../lib/csv');
const { assertActiveReferences } = require('../../lib/loader');

const NAME = 'prices';
const KINDS = new Set(['mrp', 'ceiling_price', 'reference_price']);
const ITEM_ID = /^(gtin:[0-9]{14}|key:[0-9a-f]{20}|src:[a-z0-9-]+:.+)$/;

// Price sources the pipeline accepts. `kinds` limits what each may state; `confidence` ranks
// it against other sources for the same kind.
const PRICE_SOURCES = {
  'jan-aushadhi-list': {
    title: 'Jan Aushadhi official price list',
    license: 'Government of India (official price list)',
    kinds: ['mrp'],
    confidence: 90,
  },
  'nppa-ceiling-prices': {
    title: 'NPPA ceiling prices (DPCO notifications)',
    license: 'Government of India (official notification)',
    kinds: ['ceiling_price'],
    confidence: 95,
  },
  'agmarknet-mandi': {
    title: 'AGMARKNET mandi prices (data.gov.in, Open Government Data licence)',
    license: 'Open Government Data Licence - India',
    kinds: ['reference_price'],
    confidence: 60,
  },
};

const meta = {
  name: NAME,
  title: 'Reference prices (MRP, ceiling and market prices), kept beside items',
  license: 'Per row: see PRICE_SOURCES',
  transformVersion: 1,
  maxRejectRatio: 0.05,
};

const entities = [
  {
    table: 'item_prices',
    key: ['item_id', 'price_kind', 'source'],
    columns: ['item_id', 'price_kind', 'amount', 'currency', 'pack_basis', 'source', 'source_url', 'as_of', 'confidence'],
    scope: `t.source IN (${Object.keys(PRICE_SOURCES).map((s) => `'${s}'`).join(', ')})`,
    maxDeactivateRatio: 0.2,
    beforeUpsert: assertActiveReferences(NAME, [{ column: 'item_id', table: 'items', key: 'id' }]),
  },
];

function listSeedFiles(seedDir) {
  const dir = path.join(seedDir, 'prices');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.csv'))
    .sort()
    .map((f) => path.join(dir, f));
}

async function extract(ctx) {
  const files = listSeedFiles(ctx.config.seedDir);
  const shas = await Promise.all(files.map(sha256File));
  const rows = [];
  for (const file of files) {
    for (const row of readCsv(file)) rows.push({ ...row, _file: path.basename(file) });
  }
  return {
    version: `seed-${files.length}`,
    inputSha256: sha256(shas.join(':') || 'empty'),
    rows,
  };
}

function validate(row) {
  const reasons = [];
  const kind = (row.price_kind || '').trim();
  const source = (row.source || '').trim();
  const amount = Number(row.amount);
  const asOf = (row.as_of || '').trim();
  const url = (row.source_url || '').trim();
  const info = PRICE_SOURCES[source];

  if (!ITEM_ID.test((row.item_id || '').trim())) reasons.push('item_id is not a catalogue id');
  if (!info) reasons.push(`unknown price source "${source}"`);
  else if (!info.kinds.includes(kind)) reasons.push(`source "${source}" cannot state "${kind}" prices`);
  if (!KINDS.has(kind)) reasons.push(`unknown price_kind "${kind}"`);
  if (!(Number.isFinite(amount) && amount > 0 && amount <= 10_000_000)) reasons.push('amount must be a positive number');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(Date.parse(asOf))) reasons.push('as_of must be YYYY-MM-DD');
  if (url && !/^https:\/\//.test(url)) reasons.push('source_url must be https');
  return reasons;
}

function transform(input) {
  const rejects = [];
  const seen = new Set();
  const prices = [];
  for (const row of input.rows) {
    const reasons = validate(row);
    const key = [row.item_id, row.price_kind, row.source].map((v) => (v || '').trim()).join('|');
    if (!reasons.length && seen.has(key)) reasons.push('duplicate (item, kind, source) in the seed files');
    if (reasons.length) {
      rejects.push({ entity: 'item_prices', source_key: `${row._file}:${key}`, reason: reasons.join('; '), raw: row });
      continue;
    }
    seen.add(key);
    const info = PRICE_SOURCES[row.source.trim()];
    prices.push({
      item_id: row.item_id.trim(),
      price_kind: row.price_kind.trim(),
      amount: Number(row.amount),
      currency: 'INR',
      pack_basis: (row.pack_basis || '').trim() || null,
      source: row.source.trim(),
      source_url: (row.source_url || '').trim() || null,
      as_of: row.as_of.trim(),
      confidence: info.confidence,
    });
  }
  return {
    entities: { item_prices: prices },
    rejects,
    review: [],
    inputCount: input.rows.length,
    notes: { files: input.version, prices: prices.length },
  };
}

module.exports = { meta, entities, extract, transform, PRICE_SOURCES, validate };
