// Dives keyed by number. A deleted dive stays as {dive, deleted, updated} so the deletion syncs too.
export const REPO = 'arkarhyn/krillion-log', FILE = 'data/dives.json';
const API = 'https://api.github.com/repos/' + REPO;

export function merge(a, b) {
  const out = { ...a };
  for (const [id, d] of Object.entries(b || {})) {
    if (!d || !Number.isInteger(d.dive) || String(d.dive) !== id || !(d.deleted || Array.isArray(d.rounds))) continue;
    if (!out[id] || (d.updated || '') > (out[id].updated || '')) out[id] = d;
  }
  return out;
}
// One dive per line, in order, so commits read well.
export const text = all => '{\n' + Object.keys(all).sort((x, y) => x - y).map(k => JSON.stringify(k) + ': ' + JSON.stringify(all[k])).join(',\n') + '\n}\n';
const same = (a, b) => Object.keys({ ...a, ...b }).every(k => a[k] && b[k] && a[k].updated === b[k].updated);
const enc = s => { let o = ''; for (const c of new TextEncoder().encode(s)) o += String.fromCharCode(c); return btoa(o); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function call(token, path, body, method, f) {
  let r;
  try {
    r = await f(API + path, { method, cache: 'no-store', body: body && JSON.stringify(body),
      headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token } });
  } catch { throw new Error('GitHub could not be reached.'); }
  if (r.ok) return r.json();
  const e = new Error(r.status === 401 ? 'GitHub rejected the token. It may have expired.'
    : r.status === 403 || r.status === 404 ? 'The token cannot write to ' + REPO + '. It needs Contents: read and write.'
    : 'GitHub answered with error ' + r.status + '.');
  e.status = r.status; throw e;
}
// Creates a loose blob: proves the token can write without changing any file.
export const checkToken = (token, f = fetch) => call(token, '/git/blobs', { content: 'token check', encoding: 'utf-8' }, 'POST', f);

export async function sync(token, local, f = fetch) {
  for (let tries = 0; ; tries++) {
    const cur = await call(token, `/contents/${FILE}?ref=main`, undefined, 'GET', f);
    const remote = JSON.parse(dec(cur.content)), all = merge(remote, local);
    if (same(all, remote)) return all;
    const ids = Object.keys(all).filter(k => all[k].updated !== remote[k]?.updated);
    try {
      await call(token, '/contents/' + FILE, { branch: 'main', sha: cur.sha, content: enc(text(all)),
        message: ids.map(k => all[k].deleted ? `Remove dive ${k}` : `Dive ${k}: ${all[k].total}`).join(', ') }, 'PUT', f);
      return all;
    } catch (e) { if (e.status !== 409 || tries > 2) throw e; } // another device saved first: read again
  }
}
