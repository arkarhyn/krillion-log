import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from '../parse.js';
import { merge, sync, text } from '../store.js';
const page = readFileSync(new URL('./fixtures/dive-165.txt', import.meta.url), 'utf8');
const d = (dive, updated, total = 10) => ({ dive, updated, total, rounds: [] });

test('reads a real results page', () => {
  const r = parse(page);
  assert.deepEqual([r.dive, r.total, r.better], [165, 415, 89]);
  assert.deepEqual(r.rounds.map(x => [x.a, x.pts]), [['Wafer', 60], ['Strong-smelling urine', 85], ['Nibble', 60], ['Raid', 60], ['Sulley', 30], ['Air for tires', 60], ['Nepal', 60]]);
  assert.deepEqual(r.game, { played: 4, avg: 374, best: 445 });
  assert.equal(r.rounds[2].others, 42378);
});
test('Windows line endings and a numeric answer', () => {
  assert.equal(parse(page.replace(/\n/g, '\r\n').replace('Nibble', '4')).rounds[2].a, '4');
});
test('refuses bad pages', () => {
  assert.match(parse('hello').err, /dive number/);
  assert.match(parse('Dive #165 complete\n415').err, /not the words/);
  assert.match(parse(page.replace('\n415\n', '\n400\n')).err, /add up/);
});
test('newest edit wins, deletions included, junk ignored', () => {
  const m = merge({ 1: d(1, 'b'), 2: d(2, 'a') }, { 1: d(1, 'a', 99), 2: { dive: 2, deleted: true, updated: 'b' }, x: d(3, 'z'), 4: null });
  assert.equal(m[1].total, 10); assert.equal(m[2].deleted, true); assert.deepEqual(Object.keys(m), ['1', '2']);
});
// A tiny stand-in for GitHub's contents API.
function hub(start, clash) {
  const h = { all: start, sha: 1, puts: 0, msg: '' };
  h.f = async (url, o) => {
    if (o.method === 'GET') return { ok: true, json: async () => ({ sha: h.sha, content: Buffer.from(text(h.all)).toString('base64') }) };
    if (clash) { h.all = merge(h.all, clash); h.sha++; clash = null; }
    const b = JSON.parse(o.body); if (b.sha !== h.sha) return { ok: false, status: 409 };
    h.all = JSON.parse(Buffer.from(b.content, 'base64').toString('utf8')); h.sha++; h.puts++; h.msg = b.message; return { ok: true, json: async () => ({}) };
  };
  return h;
}
test('sync commits new dives, keeps accents, and skips when nothing changed', async () => {
  const h = hub({ 1: d(1, 'a') }), mine = { 2: { ...d(2, 'b'), rounds: [{ a: 'café “x” 한국' }] } };
  const all = await sync('t', mine, h.f);
  assert.equal(h.all[2].rounds[0].a, 'café “x” 한국'); assert.equal(h.msg, 'Dive 2: 10'); assert.deepEqual(Object.keys(all), ['1', '2']);
  await sync('t', all, h.f); assert.equal(h.puts, 1);
});
test('another device saving at the same moment loses nothing', async () => {
  const h = hub({ 1: d(1, 'a') }, { 3: d(3, 'c') });
  assert.deepEqual(Object.keys(await sync('t', { 2: d(2, 'b') }, h.f)), ['1', '2', '3']); assert.deepEqual(Object.keys(h.all), ['1', '2', '3']);
});
test('a token without write access is explained', async () => {
  await assert.rejects(sync('t', {}, async () => ({ ok: false, status: 403 })), /Contents: read and write/);
});
