#!/usr/bin/env node
'use strict';

/**
 * Apply reviewed decisions for collected items (seeds/reviews/*.csv).
 *   move   → the item's rule links are replaced by links to the proposed sub-categories (source 'review')
 *   remove → the item is rejected and unlinked
 * Idempotent. Run after the collectors' loads, then `node cli.js ...` link rebuild keeps these.
 *   node catalog/scripts/apply-reviews.js [file.csv] [--dry-run]
 */
const fs = require('fs');
const path = require('path');
const { connect } = require('../lib/db');

const file = process.argv.slice(2).find((a) => !a.startsWith('--')) ||
  path.join(__dirname, '..', 'seeds', 'reviews', '2026-12-01-collected-items.csv');
const dryRun = process.argv.includes('--dry-run');

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = lines.shift().split(',');
  return lines.map((line) => {
    const cells = [];
    let cur = '';
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) {
        cells.push(cur);
        cur = '';
      } else cur += ch;
    }
    cells.push(cur);
    return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? '']));
  });
}

(async () => {
  const rows = parseCsv(fs.readFileSync(file, 'utf8')).filter((r) => r.action === 'move' || r.action === 'remove');
  const client = await connect();
  let moved = 0;
  let removed = 0;
  try {
    await client.query('BEGIN');
    for (const r of rows) {
      if (r.action === 'remove') {
        await client.query('DELETE FROM catalog_item_sub_categories WHERE catalog_item_id = $1', [r.item_id]);
        await client.query("UPDATE catalog.items SET status = 'rejected', updated_at = now() WHERE id = $1", [r.item_id]);
        removed += 1;
      } else {
        await client.query("DELETE FROM catalog_item_sub_categories WHERE catalog_item_id = $1 AND source = 'rule'", [r.item_id]);
        for (const key of r.proposed_sub.split(';').filter(Boolean)) {
          await client.query(
            `INSERT INTO catalog_item_sub_categories (catalog_item_id, sub_category_id, source, created_at, updated_at)
             SELECT $1, id, 'review', now(), now() FROM sub_categories WHERE key = $2
             ON CONFLICT (catalog_item_id, sub_category_id) DO NOTHING`,
            [r.item_id, key]
          );
        }
        moved += 1;
      }
    }
    if (dryRun) await client.query('ROLLBACK');
    else await client.query('COMMIT');
    console.log(`${dryRun ? 'dry run: ' : ''}moved ${moved}, removed ${removed} (of ${rows.length} decisions)`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
