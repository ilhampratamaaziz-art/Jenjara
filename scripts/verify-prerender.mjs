import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');

const EXPECTED_ROUTES = [
  { route: '/', file: 'index.html', h1: 'JENJARA — Sistem Persetujuan Organisasi', canonical: 'https://jenjara-demo.pages.dev/', mustContain: ['Beyond Digital Approval', 'Request Management', 'Governance Control Center', 'Jalur 1 Tingkat', 'Jalur 2 Tingkat', 'Jalur 3 Tingkat'] },
  { route: '/dokumentasi', file: 'dokumentasi.html', h1: 'Dokumentasi & Arsitektur', canonical: 'https://jenjara-demo.pages.dev/dokumentasi', mustContain: ['Structured Workflow', 'PersistenceAdapter', 'RBAC', 'Dr. Andi Saputra', 'Nadia Kusuma, M.M.', 'Ir. Hendra Wijaya', 'Ilham Pratama', 'Dewi Kartika'] },
  { route: '/bantuan', file: 'bantuan.html', h1: 'Bantuan & Panduan Demo', canonical: 'https://jenjara-demo.pages.dev/bantuan', mustContain: ['8 Skenario Demo Utama', 'Tentang Maker & Checker', 'Legenda Status'] },
  { route: '/tata-kelola/aturan', file: 'tata-kelola/aturan.html', h1: 'Governance Control Center', canonical: 'https://jenjara-demo.pages.dev/tata-kelola/aturan', mustContain: ['Maker-Checker', 'Pencegahan Self-Approval', 'Sinkronisasi Versi'] },
  { route: '/governance', file: 'governance.html', h1: 'Governance Control Center', canonical: 'https://jenjara-demo.pages.dev/tata-kelola/aturan', mustContain: ['jalur alternatif', 'Maker dan Checker'] },
  { route: '/simulator-jalur', file: 'simulator-jalur.html', h1: 'Simulator Jalur Persetujuan', canonical: 'https://jenjara-demo.pages.dev/simulator-jalur', mustContain: ['Ambang Nominal Aktif', 'Langkah Menggunakan Simulator'] },
  { route: '/pengajuan-saya', file: 'pengajuan-saya.html', h1: 'Pengajuan Saya', canonical: 'https://jenjara-demo.pages.dev/pengajuan-saya', mustContain: ['Ajukan Ulang', 'PJ-2026-012'] },
  { route: '/pengajuan-saya/baru', file: 'pengajuan-saya/baru.html', h1: 'Buat Pengajuan Baru', canonical: 'https://jenjara-demo.pages.dev/pengajuan-saya/baru', mustContain: ['Isi Formulir', 'Konfirmasi', 'Pratinjau Jalur Persetujuan Otomatis'] },
  { route: '/approval-inbox', file: 'approval-inbox.html', h1: 'Approval Inbox', canonical: 'https://jenjara-demo.pages.dev/approval-inbox', mustContain: ['Anti-self-approval', 'Penolakan akuntabel'] },
  { route: '/riwayat-persetujuan', file: 'riwayat-persetujuan.html', h1: 'Riwayat Persetujuan', canonical: 'https://jenjara-demo.pages.dev/riwayat-persetujuan', mustContain: ['Arsip Keputusan', 'Audit Trail'] },
  { route: '/delegasi', file: 'delegasi.html', h1: 'Delegasi Kewenangan', canonical: 'https://jenjara-demo.pages.dev/delegasi', mustContain: ['90 hari', 'Pencegahan tumpang tindih'] },
  { route: '/audit-trail', file: 'audit-trail.html', h1: 'Audit Trail', canonical: 'https://jenjara-demo.pages.dev/audit-trail', mustContain: ['Aktivitas tata kelola', 'append-only'] },
];

function decodeEntities(str) {
  return str
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"');
}

function stripTags(html) {
  return decodeEntities(html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

const titles = new Set();
const descriptions = new Set();

for (const item of EXPECTED_ROUTES) {
  const fullPath = path.join(DIST_DIR, item.file);
  assert.ok(fs.existsSync(fullPath), `Missing prerendered file: ${item.file}`);
  const html = fs.readFileSync(fullPath, 'utf8');

  const rootMatch = /<div id="root">([\s\S]*)<\/div>\s*<\/body>/i.exec(html);
  assert.ok(rootMatch, `Missing non-empty #root in ${item.file}`);
  const rootHtml = rootMatch[1];
  const rootText = stripTags(rootHtml);
  assert.ok(rootText.length > 250, `Too little prerendered text on ${item.route}: ${rootText.length}`);

  const h1Matches = [...rootHtml.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];
  assert.equal(h1Matches.length, 1, `Expected 1 H1 on ${item.route}, got ${h1Matches.length}`);
  assert.equal(stripTags(h1Matches[0][1]), item.h1, `Unexpected H1 on ${item.route}`);

  assert.ok(/<header\b/i.test(rootHtml), `Missing <header> on ${item.route}`);
  assert.ok(/<nav\b/i.test(rootHtml), `Missing <nav> on ${item.route}`);
  assert.ok(/<main\b/i.test(rootHtml), `Missing <main> on ${item.route}`);
  const linkMatches = rootHtml.match(/<a\s+[^>]*href="\/[^"]*"/gi) ?? [];
  assert.ok(linkMatches.length >= 8, `Too few internal links on ${item.route}: ${linkMatches.length}`);

  const title = decodeEntities((/<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? '').trim());
  const desc = decodeEntities((/<meta\s+name="description"\s+content="([^"]*)"/.exec(html)?.[1] ?? '').trim());
  const canonical = /<link\s+rel="canonical"\s+href="([^"]*)"/.exec(html)?.[1] ?? '';
  const ogTitle = decodeEntities(/<meta\s+property="og:title"\s+content="([^"]*)"/.exec(html)?.[1] ?? '');
  const ogDesc = decodeEntities(/<meta\s+property="og:description"\s+content="([^"]*)"/.exec(html)?.[1] ?? '');
  const ogUrl = /<meta\s+property="og:url"\s+content="([^"]*)"/.exec(html)?.[1] ?? '';
  const twitterCard = /<meta\s+name="twitter:card"\s+content="([^"]*)"/.exec(html)?.[1] ?? '';

  if (item.route !== '/governance') {
    assert.ok(!titles.has(title), `Duplicate title on ${item.route}: ${title}`);
    assert.ok(!descriptions.has(desc), `Duplicate description on ${item.route}`);
    titles.add(title);
    descriptions.add(desc);
  }
  assert.equal(canonical, item.canonical, `Wrong canonical on ${item.route}`);
  assert.equal(ogTitle, title, `Wrong og:title on ${item.route}`);
  assert.equal(ogDesc, desc, `Wrong og:description on ${item.route}`);
  assert.equal(ogUrl, item.canonical, `Wrong og:url on ${item.route}`);
  assert.equal(twitterCard, 'summary', `Wrong twitter:card on ${item.route}`);

  const ldJsonRaw = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
  const ldJson = JSON.parse(ldJsonRaw);
  assert.equal(ldJson.url, item.canonical, `Wrong JSON-LD url on ${item.route}`);
  assert.equal(ldJson.name, title, `Wrong JSON-LD name on ${item.route}`);

  for (const phrase of item.mustContain) {
    assert.ok(rootText.includes(phrase), `Missing "${phrase}" on ${item.route}`);
  }
}

// Verify discovery files
const llms = fs.readFileSync(path.join(DIST_DIR, 'llms.txt'), 'utf8');
assert.ok(llms.includes('# JENJARA') && llms.includes('Maker-Checker') && llms.includes('/dokumentasi'));

const robots = fs.readFileSync(path.join(DIST_DIR, 'robots.txt'), 'utf8');
assert.ok(robots.includes('Allow: /') && robots.includes('Sitemap: https://jenjara-demo.pages.dev/sitemap.xml'));

const sitemap = fs.readFileSync(path.join(DIST_DIR, 'sitemap.xml'), 'utf8');
const locs = sitemap.match(/<loc>https:\/\/jenjara-demo\.pages\.dev[^<]*<\/loc>/g) ?? [];
assert.equal(locs.length, 11, `Expected 11 sitemap URLs, got ${locs.length}`);

const headers = fs.readFileSync(path.join(DIST_DIR, '_headers'), 'utf8');
assert.ok(headers.includes('X-Content-Type-Options: nosniff') && headers.includes('/sitemap.xml') && headers.includes('/llms.txt'));

// Drift check directly against src/core/routingEngine.ts & src/core/seedData.ts text
const routingSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/core/routingEngine.ts'), 'utf8');
const seedSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/core/seedData.ts'), 'utf8');
const docsHtml = fs.readFileSync(path.join(DIST_DIR, 'dokumentasi.html'), 'utf8');
for (const name of ['Jalur 1 Tingkat (Operasional Kecil)', 'Jalur 2 Tingkat (Menengah)', 'Jalur 3 Tingkat (Strategis / Nilai Tinggi)']) {
  assert.ok(routingSrc.includes(name), `Rule drift in routingEngine.ts: ${name}`);
  assert.ok(docsHtml.includes(name), `Missing rule in dokumentasi.html: ${name}`);
}
for (const p of ['Ilham Pratama', 'Dr. Andi Saputra', 'Nadia Kusuma, M.M.', 'Ir. Hendra Wijaya', 'Dewi Kartika']) {
  assert.ok(seedSrc.includes(p), `Persona drift in seedData.ts: ${p}`);
  assert.ok(docsHtml.includes(p), `Missing persona in dokumentasi.html: ${p}`);
}

console.log(`[verify-prerender] PASS — ${EXPECTED_ROUTES.length} routes + drift guard + llms.txt + sitemap.xml + robots.txt + _headers verified.`);
