// Guffin admin: salt okunur, yalnızca localhost. Kullanım: npm start  |  npm run index
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const URL_ = process.env.DATABASE_URL || 'postgres://postgres:guffin@localhost:5432/guffin'
const PORT = Number(process.env.PORT || 4000)
const pool = new pg.Pool({ connectionString: URL_, max: 6, statement_timeout: 60000 })
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public')

if (process.argv.includes('--index')) {
  const c = await pool.connect()
  await c.query('set statement_timeout=0')
  console.log('indeks kuruluyor (birkaç dakika sürebilir)...')
  await c.query('create index if not exists admin_activity_created on account_activity (created_at, account_id)')
  await c.query('create index if not exists admin_likes_created on review_likes (created_at)')
  await c.query('analyze account_activity')
  console.log('tamam'); process.exit(0)
}

// Her sorgu READ ONLY transaction içinde çalışır.
async function q(sql, params = []) {
  const c = await pool.connect()
  try {
    await c.query('begin read only')
    const r = await c.query(sql, params)
    await c.query('rollback')
    return r
  } catch (e) { try { await c.query('rollback') } catch {} ; throw e } finally { c.release() }
}

let meta
async function loadMeta() {
  const cols = await q(`select table_name t, column_name c, data_type d from information_schema.columns
    where table_schema='public' order by table_name, ordinal_position`)
  const est = await q(`select relname t, reltuples::bigint n from pg_class where relnamespace='public'::regnamespace and relkind='r'`)
  const size = await q(`select pg_size_pretty(pg_database_size(current_database())) s`)
  const tables = {}
  for (const r of cols.rows) (tables[r.t] ||= { cols: [] }).cols.push({ name: r.c, type: r.d })
  for (const r of est.rows) if (tables[r.t]) tables[r.t].rows = Number(r.n)
  const sc = tables.account_stats.cols.filter(c => !['account_id', 'updated_at'].includes(c.name))
  tables.accounts_full = { cols: [...tables.accounts.cols, ...sc, { name: 'profile_score', type: 'integer' }, { name: 'is_seed', type: 'boolean' }], rows: tables.accounts.rows, virtual: true }
  meta = { tables, size: size.rows[0].s }
  return meta
}

const OPS = { eq: '=', ne: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' }
function buildWhere(table, filters, params) {
  const t = meta.tables[table]; const w = []
  for (const f of filters || []) {
    const col = t.cols.find(c => c.name === f.col); if (!col) continue
    const id = `"${col.name}"`
    if (f.op === 'null') { w.push(`${id} is null`); continue }
    if (f.op === 'nn') { w.push(`${id} is not null`); continue }
    if (f.val === '' || f.val == null) continue
    if (f.op === 'has') { params.push(`%${f.val}%`); w.push(`${id}::text ilike $${params.length}`) }
    else if (f.op === 'in') { params.push(String(f.val).split(',').map(s => s.trim()).filter(Boolean)); w.push(`${id}::text = any($${params.length})`) }
    else if (f.op === 'between') { const [a, b] = String(f.val).split('..'); params.push(a, b); w.push(`${id} between $${params.length - 1}::${col.type === 'uuid' ? 'text' : col.type} and $${params.length}::${col.type === 'uuid' ? 'text' : col.type}`) }
    else if (OPS[f.op]) { params.push(f.val); w.push(`${id} ${OPS[f.op]} $${params.length}::${col.type === 'uuid' ? 'text' : col.type === 'USER-DEFINED' ? 'text' : col.type}`.replace(/(\$\d+)::text$/, '$1::text')) }
  }
  return w.length ? 'where ' + w.join(' and ') : ''
}

const src = t => t === 'accounts_full'
  ? `(select a.*, s.followers_count, s.following_count, s.watched_count, s.watchlist_count, s.likes_count, s.lists_count, s.reviews_count, s.diary_count, ${FULL} profile_score,
      coalesce((select u.is_seed from auth_users u where u.id=a.id), false) is_seed
      from accounts a left join account_stats s on s.account_id=a.id) t`
  : `"${t}"`

async function table(b) {
  const t = meta.tables[b.table]; if (!t) throw new Error('tablo yok')
  const params = []
  const where = buildWhere(b.table, b.filters, params)
  const sort = t.cols.find(c => c.name === b.sort)
  const order = sort ? `order by "${sort.name}" ${b.dir === 'asc' ? 'asc' : 'desc'} nulls last` : ''
  const limit = Math.min(Number(b.limit) || 50, 500), offset = Math.max(Number(b.offset) || 0, 0)
  const rows = await q(`select * from ${src(b.table)} ${where} ${order} limit ${limit} offset ${offset}`, params)
  let total = null
  if (!where) total = t.rows
  else if (b.count) total = Number((await q(`select count(*) n from ${src(b.table)} ${where}`, params)).rows[0].n)
  return { rows: rows.rows, total, exact: !!where }
}

const FULL = `(case when a.avatar_url is not null and a.avatar_url<>'' then 15 else 0 end
 + case when a.background_url is not null and a.background_url<>'' then 10 else 0 end
 + case when a.bio is not null and length(a.bio)>0 then 15 else 0 end
 + case when a.display_name is not null and a.display_name<>'' then 10 else 0 end
 + case when s.reviews_count>0 then 10 else 0 end + case when s.lists_count>0 then 10 else 0 end
 + case when s.watched_count>0 then 10 else 0 end + case when s.following_count>0 then 10 else 0 end
 + case when s.followers_count>0 then 10 else 0 end)`

async function leaders(b) {
  const lim = Math.min(Number(b.limit) || 50, 200)
  const p = [b.from || '1970-01-01', b.to || '2999-01-01']
  const onlySim = b.seedOnly ? `and a.id in (select id from auth_users where is_seed)` : ''
  const base = `from accounts a join account_stats s on s.account_id=a.id`
  const show = `a.id, a.username, a.display_name`
  let sql
  switch (b.metric) {
    case 'activity':
      sql = `select ${show}, x.v::int value from (select account_id, count(*) v from account_activity where created_at>=$1 and created_at<$2 group by 1 order by v desc limit ${lim}) x join accounts a on a.id=x.account_id order by value desc`; break
    case 'followers':
      sql = `select ${show}, x.v::int value from (select following_id id, count(*) v from account_follows where status='accepted' and created_at>=$1 and created_at<$2 group by 1 order by v desc limit ${lim}) x join accounts a on a.id=x.id order by value desc`; break
    case 'followers_total':
      sql = `select ${show}, s.followers_count value ${base} order by value desc limit ${lim}`; p.length = 0; break
    case 'following_total':
      sql = `select ${show}, s.following_count value ${base} order by value desc limit ${lim}`; p.length = 0; break
    case 'profile':
      sql = `select ${show}, ${FULL} value, s.followers_count extra ${base} order by value desc, s.followers_count desc limit ${lim}`; p.length = 0; break
    case 'reviews':
      sql = `select ${show}, x.v::int value from (select account_id, count(*) v from reviews where created_at>=$1 and created_at<$2 group by 1 order by v desc limit ${lim}) x join accounts a on a.id=x.account_id order by value desc`; break
    case 'engagement': // aldığı beğeni + kazandığı takipçi + yorum sayısı
      sql = `select ${show}, (x.l + x.f)::int value, x.l::int likes, x.f::int follows from (
        select id, sum(l) l, sum(f) f from (
          select r.account_id id, count(*) l, 0 f from review_likes rl join reviews r on r.id=rl.review_id where rl.created_at>=$1 and rl.created_at<$2 group by 1
          union all select following_id, 0, count(*) from account_follows where status='accepted' and created_at>=$1 and created_at<$2 group by 1) u
        group by id order by sum(l)+sum(f) desc limit ${lim}) x join accounts a on a.id=x.id order by value desc`; break
    case 'likes_total':
      sql = `select ${show}, s.likes_count value ${base} order by value desc limit ${lim}`; p.length = 0; break
    default: throw new Error('metrik yok')
  }
  void onlySim
  return (await q(sql, p)).rows
}

async function account(id) {
  const [a, s, act, rev, lst, fer, fing, types] = await Promise.all([
    q(`select * from accounts where id=$1`, [id]),
    q(`select * from account_stats where account_id=$1`, [id]),
    q(`select type, tmdb_id, list_id, review_id, target_account_id, created_at from account_activity where account_id=$1 order by created_at desc limit 40`, [id]),
    q(`select id, title, rating, likes_count, left(content,160) content, created_at from reviews where account_id=$1 order by created_at desc limit 20`, [id]),
    q(`select id, slug, title, kind, items_count, likes_count, created_at from lists where account_id=$1 order by created_at desc limit 20`, [id]),
    q(`select a.id, a.username, a.display_name, f.created_at from account_follows f join accounts a on a.id=f.follower_id where f.following_id=$1 and f.status='accepted' order by f.created_at desc limit 30`, [id]),
    q(`select a.id, a.username, a.display_name, f.created_at from account_follows f join accounts a on a.id=f.following_id where f.follower_id=$1 and f.status='accepted' order by f.created_at desc limit 30`, [id]),
    q(`select type, count(*)::int n from account_activity where account_id=$1 group by 1 order by n desc`, [id]),
  ])
  if (!a.rows[0]) throw new Error('hesap yok')
  return { account: a.rows[0], stats: s.rows[0], activity: act.rows, reviews: rev.rows, lists: lst.rows, followers: fer.rows, following: fing.rows, types: types.rows }
}

async function status() {
  const m = await loadMeta()
  const r = await q(`select (select max(created_at) from reviews) last_review, (select min(created_at) from reviews) first_review,
    (select count(*) from auth_users where is_seed)::int seeds`)
  const idx = await q(`select 1 from pg_indexes where indexname='admin_activity_created'`)
  return { size: m.size, ...r.rows[0], indexed: idx.rowCount > 0 }
}

const body = req => new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => r(d ? JSON.parse(d) : {})) })
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x')
  const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
  try {
    if (u.pathname.startsWith('/api/')) {
      if (!meta) await loadMeta()
      const b = req.method === 'POST' ? await body(req) : {}
      if (u.pathname === '/api/meta') return send(200, meta)
      if (u.pathname === '/api/status') return send(200, await status())
      if (u.pathname === '/api/table') return send(200, await table(b))
      if (u.pathname === '/api/leaders') return send(200, await leaders(b))
      if (u.pathname === '/api/account') return send(200, await account(b.id))
      if (u.pathname === '/api/sql') {
        const t0 = Date.now(); const r = await q(b.sql)
        return send(200, { rows: r.rows.slice(0, 1000), count: r.rowCount, ms: Date.now() - t0 })
      }
      return send(404, { error: 'yok' })
    }
    let f = u.pathname === '/' ? '/index.html' : u.pathname
    f = path.join(PUB, path.normalize(f).replace(/^(\.\.[/\\])+/, ''))
    if (!f.startsWith(PUB) || !fs.existsSync(f)) { res.writeHead(404); return res.end('yok') }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }); res.end(fs.readFileSync(f))
  } catch (e) { send(400, { error: e.message }) }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`))
