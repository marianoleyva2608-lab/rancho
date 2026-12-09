// Servidor del almacén de medicinas: sirve la página y una API pequeña para guardar los datos.
// Con DATABASE_URL usa Postgres; sin ella guarda en un archivo JSON dentro de DATA_DIR.
// Con APP_PASSWORD pide usuario y contraseña (cualquier usuario, esa contraseña).
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 80;
const WEB = path.resolve(__dirname, '..', 'almacen');
const DATA_DIR = process.env.DATA_DIR || '/data';
const PASS = process.env.APP_PASSWORD || '';
const SEED = path.join(WEB, 'seed.json');

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) {
  const out = isObj(a) ? { ...a } : {};
  for (const [k, v] of Object.entries(b)) out[k] = isObj(v) ? merge(out[k], v) : v;
  return out;
}

// --- almacenamiento ---
function fileStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const f = path.join(DATA_DIR, 'almacen.json');
  let st = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { inv: null, movs: [] };
  const save = () => { fs.writeFileSync(f + '.tmp', JSON.stringify(st)); fs.renameSync(f + '.tmp', f); };
  return {
    name: 'archivo ' + f,
    async getInv() { return st.inv; },
    async setInv(d) { st.inv = d; save(); },
    async updateInv(p) { st.inv = merge(st.inv, p); save(); },
    async addMov(m) { st.movs.push(m); save(); },
    async listMovs(n) { return st.movs.slice().sort((a, b) => b.ts - a.ts).slice(0, n); },
  };
}

async function pgStore() {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL ? { rejectUnauthorized: false } : undefined });
  await pool.query(`CREATE TABLE IF NOT EXISTS docs (id text PRIMARY KEY, data jsonb NOT NULL);
    CREATE TABLE IF NOT EXISTS movs (id bigserial PRIMARY KEY, ts bigint NOT NULL, data jsonb NOT NULL);
    CREATE INDEX IF NOT EXISTS movs_ts ON movs (ts DESC);`);
  return {
    name: 'Postgres',
    async getInv() { const r = await pool.query("SELECT data FROM docs WHERE id='inv'"); return r.rows[0] ? r.rows[0].data : null; },
    async setInv(d) { await pool.query("INSERT INTO docs VALUES ('inv',$1) ON CONFLICT (id) DO UPDATE SET data=$1", [d]); },
    async updateInv(p) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await c.query("INSERT INTO docs VALUES ('inv','{}') ON CONFLICT DO NOTHING");
        const r = await c.query("SELECT data FROM docs WHERE id='inv' FOR UPDATE");
        await c.query("UPDATE docs SET data=$1 WHERE id='inv'", [merge(r.rows[0].data, p)]);
        await c.query('COMMIT');
      } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
    },
    async addMov(m) { await pool.query('INSERT INTO movs (ts,data) VALUES ($1,$2)', [m.ts || Date.now(), m]); },
    async listMovs(n) { return (await pool.query('SELECT data FROM movs ORDER BY ts DESC LIMIT $1', [n])).rows.map(r => r.data); },
  };
}

// --- http ---
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const readBody = req => new Promise((ok, ko) => { let s = ''; req.on('data', c => { s += c; if (s.length > 20e6) req.destroy(); }); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { ko(e); } }); req.on('error', ko); });
function authed(req) {
  if (!PASS) return true;
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return false;
  const p = Buffer.from(h.slice(6), 'base64').toString();
  return p.slice(p.indexOf(':') + 1) === PASS;
}

(async () => {
  let db;
  for (let i = 1; ; i++) {
    try { db = process.env.DATABASE_URL ? await pgStore() : fileStore(); break; }
    catch (e) {
      console.error(`No se pudo abrir la base de datos (intento ${i}):`, e.message);
      if (i >= 30) process.exit(1);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  if (!(await db.getInv())) { await db.setInv(JSON.parse(fs.readFileSync(SEED, 'utf8'))); console.log('Inventario inicial cargado desde seed.json'); }
  console.log('Datos en', db.name);

  http.createServer(async (req, res) => {
    try {
      if (!authed(req)) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Almacen", charset="UTF-8"', 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Se necesita contraseña'); }
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/api/inv') {
        if (req.method === 'GET') return send(res, 200, { data: await db.getInv() });
        if (req.method === 'PUT') { await db.setInv(await readBody(req)); return send(res, 200, { ok: true }); }
        if (req.method === 'PATCH') { await db.updateInv(await readBody(req)); return send(res, 200, { ok: true }); }
      }
      if (u.pathname === '/api/movs') {
        if (req.method === 'GET') return send(res, 200, { data: await db.listMovs(Math.min(+u.searchParams.get('limit') || 30, 500)) });
        if (req.method === 'POST') { await db.addMov(await readBody(req)); return send(res, 200, { ok: true }); }
      }
      if (u.pathname.startsWith('/api/')) return send(res, 404, { error: 'no existe' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'método no permitido' });
      const f = path.join(WEB, path.normalize(decodeURIComponent(u.pathname)).replace(/^(\.\.[\/\\])+/, ''));
      const file = f.startsWith(WEB) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(WEB, 'index.html');
      send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
    } catch (e) { console.error(e); send(res, 500, { error: e.message }); }
  }).listen(PORT, () => console.log('Almacén escuchando en el puerto', PORT));
})();
