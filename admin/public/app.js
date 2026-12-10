const $ = s => document.querySelector(s), api = async (p, b) => {
  const r = await fetch('/api/' + p, b ? { method: 'POST', body: JSON.stringify(b) } : {}); const j = await r.json()
  if (!r.ok) throw new Error(j.error); return j }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const ACC_COLS = new Set(['account_id', 'user_id', 'actor_id', 'target_account_id', 'follower_id', 'following_id'])
let meta, st, view = 'ozet'
const TABS = [['ozet', 'Özet'], ['lider', 'Sıralamalar'], ['hesap', 'Hesaplar'], ['tablo', 'Tablolar'], ['sql', 'SQL']]
function nav() { $('#nav').innerHTML = TABS.map(([k, n]) => `<button class="${k === view ? 'on' : ''}" onclick="go('${k}')">${n}</button>`).join(' ') }
function go(v) { view = v; nav(); ({ ozet, lider, hesap: () => browser('accounts_full'), tablo: () => browser(), sql })[v]() }
function cell(t, c, v) {
  if (v == null) return '<span class="muted">∅</span>'
  if (typeof v === 'object') v = JSON.stringify(v)
  const isAcc = ACC_COLS.has(c) || (c === 'id' && ['accounts', 'accounts_full', 'account_stats', 'auth_users'].includes(t))
  if (isAcc) return `<a class="lnk" onclick="openAcc('${v}')">${esc(String(v).slice(0, 8))}…</a>`
  if (c === 'username') return esc(v)
  if (/_at$/.test(c)) return esc(String(v).replace('T', ' ').slice(0, 19))
  return esc(v)
}
const rowAcc = (r, extra = '') => `<tr><td><a class="lnk" onclick="openAcc('${r.id}')">@${esc(r.username)}</a></td><td>${esc(r.display_name)}</td>${extra}</tr>`

async function ozet() {
  $('#main').innerHTML = 'yükleniyor…'
  const m = meta, s = st
  const rows = Object.entries(m.tables).filter(([, t]) => !t.virtual).sort((a, b) => b[1].rows - a[1].rows)
  $('#main').innerHTML = `<div class="kv"><div><span>Veritabanı boyutu</span>${esc(s.size)}</div><div><span>İlk kayıt</span>${esc(s.first_review)}</div>
  <div><span>Son kayıt</span>${esc(s.last_review)}</div><div><span>Simüle hesap</span>${s.seeds}</div>
  <div><span>Zaman indeksi</span>${s.indexed ? 'var' : '<b class="err">yok</b> — sıralamalar yavaş olabilir: <code>npm run index</code>'}</div></div>
  <h3>Tablolar (tahmini satır)</h3><table><tr><th>tablo</th><th>satır</th></tr>${rows.map(([n, t]) => `<tr><td><a class="lnk" onclick="go('tablo');pick('${n}')">${n}</a></td><td>${Number(t.rows).toLocaleString('tr')}</td></tr>`).join('')}</table>`
}

// ---- Sıralamalar
const METRICS = [['activity', 'En aktif (aktivite sayısı)', 1], ['followers', 'En çok yeni takipçi', 1], ['engagement', 'En çok etkileşim (beğeni+takipçi)', 1],
  ['reviews', 'En çok yorum', 1], ['followers_total', 'Toplam takipçi', 0], ['following_total', 'Toplam takip edilen', 0], ['likes_total', 'Toplam beğeni', 0], ['profile', 'Profili en dolu (0-100)', 0]]
const L = { metric: 'activity', preset: 'year', from: '', to: '' }
function range() {
  const end = new Date(st.last_review || Date.now()); const d = n => new Date(end.getTime() - n * 864e5).toISOString().slice(0, 10)
  const to = new Date(end.getTime() + 864e5).toISOString().slice(0, 10)
  const p = { week: [d(7), to], month: [d(30), to], quarter: [d(90), to], year: [d(365), to], all: ['', ''] }
  return L.preset === 'custom' ? [L.from, L.to] : p[L.preset]
}
async function lider() {
  const timed = METRICS.find(m => m[0] === L.metric)[2]
  $('#main').innerHTML = `<div class="row">${METRICS.map(([k, n]) => `<button class="${k === L.metric ? 'on' : ''}" onclick="L.metric='${k}';lider()">${n}</button>`).join('')}</div>
  <div class="row" ${timed ? '' : 'hidden'}>${[['week', 'Hafta'], ['month', 'Ay'], ['quarter', '3 ay'], ['year', 'Yıl'], ['all', 'Tümü'], ['custom', 'Özel']].map(([k, n]) => `<button class="${k === L.preset ? 'on' : ''}" onclick="L.preset='${k}';lider()">${n}</button>`).join('')}
  ${L.preset === 'custom' ? `<input type="date" value="${L.from}" onchange="L.from=this.value;lider()"> – <input type="date" value="${L.to}" onchange="L.to=this.value;lider()">` : ''}
  <span class="muted">"şimdi" = verideki son tarih (${esc(String(st.last_review).slice(0, 10))})</span></div><div id="res">yükleniyor…</div>`
  const [from, to] = range()
  try {
    const rows = await api('leaders', { metric: L.metric, from, to, limit: 100 })
    const x = L.metric === 'engagement'
    $('#res').innerHTML = `<table><tr><th>#</th><th>kullanıcı</th><th>ad</th><th>değer</th>${x ? '<th>beğeni</th><th>takipçi</th>' : ''}${L.metric === 'profile' ? '<th>takipçi</th>' : ''}</tr>
    ${rows.map((r, i) => `<tr><td>${i + 1}</td><td><a class="lnk" onclick="openAcc('${r.id}')">@${esc(r.username)}</a></td><td>${esc(r.display_name)}</td><td><b>${r.value}</b></td>${x ? `<td>${r.likes}</td><td>${r.follows}</td>` : ''}${L.metric === 'profile' ? `<td>${r.extra}</td>` : ''}</tr>`).join('')}</table>`
  } catch (e) { $('#res').innerHTML = `<span class="err">${esc(e.message)}</span>` }
}

// ---- Genel tablo gezgini (filtre + sıralama + sayfalama)
const B = { table: 'accounts_full', filters: [], sort: '', dir: 'desc', offset: 0, limit: 50 }
const OPS = [['has', 'içerir'], ['eq', '='], ['ne', '≠'], ['gt', '>'], ['gte', '≥'], ['lt', '<'], ['lte', '≤'], ['between', 'aralık a..b'], ['in', 'şunlardan biri (a,b)'], ['null', 'boş'], ['nn', 'dolu']]
function pick(t) { B.table = t; B.filters = []; B.sort = ''; B.offset = 0; browser() }
function browser(t) {
  if (t) { B.table = t; B.filters = []; B.sort = B.sort && meta.tables[t].cols.some(c => c.name === B.sort) ? B.sort : ''; B.offset = 0 }
  const cols = meta.tables[B.table].cols
  $('#main').innerHTML = `<div class="row"><select onchange="pick(this.value)">${Object.keys(meta.tables).sort().map(n => `<option ${n === B.table ? 'selected' : ''}>${n}</option>`).join('')}</select>
  <button onclick="B.filters.push({col:'${cols[0].name}',op:'has',val:''});browser()">+ filtre</button>
  <button onclick="B.offset=0;run(true)">Uygula + say</button><button onclick="B.filters=[];B.offset=0;browser()">Temizle</button>
  <select onchange="B.limit=+this.value;B.offset=0;run()">${[25, 50, 100, 250, 500].map(n => `<option ${n === B.limit ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
  <div id="flt">${B.filters.map((f, i) => `<div class="row"><select onchange="B.filters[${i}].col=this.value">${cols.map(c => `<option ${c.name === f.col ? 'selected' : ''}>${c.name}</option>`).join('')}</select>
  <select onchange="B.filters[${i}].op=this.value">${OPS.map(([k, n]) => `<option value="${k}" ${k === f.op ? 'selected' : ''}>${n}</option>`).join('')}</select>
  <input value="${esc(f.val)}" size="28" oninput="B.filters[${i}].val=this.value" onkeydown="if(event.key=='Enter'){B.offset=0;run(true)}"><button onclick="B.filters.splice(${i},1);browser()">×</button></div>`).join('')}</div>
  <div id="info" class="muted"></div><div class="wrap" id="tbl"></div><div class="row" id="pg"></div>`
  run(B.filters.length > 0)
}
async function run(count) {
  $('#info').textContent = 'yükleniyor…'
  try {
    const r = await api('table', { ...B, count })
    const cols = meta.tables[B.table].cols.map(c => c.name)
    $('#tbl').innerHTML = `<table><tr>${cols.map(c => `<th onclick="sortBy('${c}')">${c}${B.sort === c ? (B.dir === 'asc' ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>
    ${r.rows.map(x => `<tr>${cols.map(c => `<td title="${esc(typeof x[c] === 'object' ? JSON.stringify(x[c]) : x[c])}">${cell(B.table, c, x[c])}</td>`).join('')}</tr>`).join('')}</table>`
    const tot = r.total == null ? '?' : (r.exact ? '' : '~') + Number(r.total).toLocaleString('tr')
    $('#info').textContent = `${B.offset + 1}–${B.offset + r.rows.length} / ${tot} satır`
    $('#pg').innerHTML = `<button onclick="B.offset=Math.max(0,B.offset-B.limit);run()">‹ önceki</button><button onclick="B.offset+=B.limit;run()">sonraki ›</button>`
  } catch (e) { $('#info').innerHTML = `<span class="err">${esc(e.message)}</span>` }
}
function sortBy(c) { B.dir = B.sort === c && B.dir === 'desc' ? 'asc' : 'desc'; B.sort = c; B.offset = 0; run() }

// ---- SQL
function sql() {
  $('#main').innerHTML = `<textarea id="q">select a.username, s.followers_count from accounts a join account_stats s on s.account_id=a.id order by 2 desc limit 20</textarea>
  <div class="row"><button onclick="runSql()">Çalıştır (salt okunur)</button><span id="si" class="muted"></span></div><div class="wrap" id="sr"></div>`
}
async function runSql() {
  try {
    const r = await api('sql', { sql: $('#q').value }); $('#si').textContent = `${r.count} satır, ${r.ms} ms`
    const cols = r.rows[0] ? Object.keys(r.rows[0]) : []
    $('#sr').innerHTML = `<table><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr>${r.rows.map(x => `<tr>${cols.map(c => `<td>${cell('', c, x[c])}</td>`).join('')}</tr>`).join('')}</table>`
  } catch (e) { $('#sr').innerHTML = `<span class="err">${esc(e.message)}</span>` }
}

// ---- Hesap detayı
function tbl(rows, f) { return rows.length ? `<table>${rows.map(f).join('')}</table>` : '<span class="muted">yok</span>' }
async function openAcc(id) {
  $('#modal').hidden = false; $('#box').innerHTML = 'yükleniyor…'
  try {
    const d = await api('account', { id }), a = d.account, s = d.stats || {}
    const sm = r => `<tr><td><a class="lnk" onclick="openAcc('${r.id}')">@${esc(r.username)}</a></td><td>${esc(r.display_name)}</td><td class="muted">${esc(String(r.created_at).slice(0, 10))}</td></tr>`
    $('#box').innerHTML = `<div class="row"><b style="font-size:16px">@${esc(a.username)}</b> ${esc(a.display_name)}<button style="margin-left:auto" onclick="$('#modal').hidden=true">Kapat</button></div>
    <div class="muted">${esc(a.id)} · kayıt ${esc(String(a.created_at).slice(0, 10))} · ${a.is_private ? 'gizli' : 'herkese açık'} · ${esc(a.status)}</div>
    <div>${esc(a.bio || '')}</div>
    <div>${Object.entries(s).filter(([k]) => k.endsWith('_count')).map(([k, v]) => `<span class="chip">${k.replace('_count', '')}: <b>${v}</b></span>`).join('')}</div>
    <div>${d.types.map(t => `<span class="chip">${esc(t.type)}: ${t.n}</span>`).join('')}</div>
    <div class="grid"><div><h3>Takipçiler (son 30)</h3>${tbl(d.followers, sm)}</div><div><h3>Takip ettikleri (son 30)</h3>${tbl(d.following, sm)}</div></div>
    <div class="grid"><div><h3>Yorumlar</h3>${tbl(d.reviews, r => `<tr><td>${esc(r.title)}</td><td>${r.rating ?? ''}</td><td>♥${r.likes_count}</td><td title="${esc(r.content)}">${esc(r.content)}</td></tr>`)}</div>
    <div><h3>Listeler</h3>${tbl(d.lists, r => `<tr><td>${esc(r.title)}</td><td>${esc(r.kind)}</td><td>${r.items_count} öğe</td><td>♥${r.likes_count}</td></tr>`)}</div></div>
    <h3>Son aktivite</h3>${tbl(d.activity, r => `<tr><td>${esc(String(r.created_at).slice(0, 16).replace('T', ' '))}</td><td>${esc(r.type)}</td><td>${r.tmdb_id ?? ''}</td><td>${r.target_account_id ? `<a class="lnk" onclick="openAcc('${r.target_account_id}')">hedef hesap</a>` : ''}</td></tr>`)}`
  } catch (e) { $('#box').innerHTML = `<span class="err">${esc(e.message)}</span> <button onclick="$('#modal').hidden=true">Kapat</button>` }
}
$('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').hidden = true }
;(async () => { [meta, st] = await Promise.all([api('meta'), api('status')]); $('#stat').textContent = st.size; go('ozet') })()
