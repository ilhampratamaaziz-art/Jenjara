import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://jenjara-demo.pages.dev';
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const NAV_LINKS = [
  { href: '/', label: 'Dashboard Demo' },
  { href: '/pengajuan-saya', label: 'Pengajuan Saya' },
  { href: '/pengajuan-saya/baru', label: 'Buat Pengajuan' },
  { href: '/approval-inbox', label: 'Approval Inbox' },
  { href: '/riwayat-persetujuan', label: 'Riwayat Persetujuan' },
  { href: '/tata-kelola/aturan', label: 'Governance Control Center' },
  { href: '/delegasi', label: 'Delegasi Kewenangan' },
  { href: '/audit-trail', label: 'Audit Trail' },
  { href: '/simulator-jalur', label: 'Simulator Jalur' },
  { href: '/bantuan', label: 'Bantuan & Panduan' },
  { href: '/dokumentasi', label: 'Dokumentasi & RBAC' },
];

const APPROVAL_RULES = [
  {
    name: 'Jalur 1 Tingkat (Operasional Kecil)',
    range: '< Rp1.000.000',
    flow: 'Kepala Unit (Persetujuan Akhir)',
    desc: 'Nominal di bawah Rp1.000.000 cukup disetujui oleh Kepala Unit.',
  },
  {
    name: 'Jalur 2 Tingkat (Menengah)',
    range: 'Rp1.000.000 – < Rp5.000.000',
    flow: 'Kepala Unit → Manajer (Persetujuan Akhir)',
    desc: 'Nominal Rp1.000.000 hingga di bawah Rp5.000.000 memerlukan persetujuan Kepala Unit lalu Manajer.',
  },
  {
    name: 'Jalur 3 Tingkat (Strategis / Nilai Tinggi)',
    range: '≥ Rp5.000.000',
    flow: 'Kepala Unit → Manajer → Direktur (Persetujuan Akhir)',
    desc: 'Nominal Rp5.000.000 ke atas memerlukan persetujuan berjenjang Kepala Unit, Manajer, dan Direktur.',
  },
];

const PERSONAS = [
  { name: 'Ilham Pratama', role: 'Pemohon (Applicant)', unit: 'Teknologi Informasi', scope: 'Membuat, mengedit draf, mengirim, membatalkan, dan mengajukan ulang pengajuan milik sendiri.' },
  { name: 'Dr. Andi Saputra', role: 'Kepala Unit (Approver 1)', unit: 'Teknologi Informasi', scope: 'Memutus tahap 1, mendelegasikan wewenang tahap 1, dan bertindak sebagai Maker/Checker kebijakan.' },
  { name: 'Nadia Kusuma, M.M.', role: 'Manajer (Approver 2)', unit: 'Keuangan & Pengadaan', scope: 'Memutus tahap 2, menerima/memberi delegasi, dan bertindak sebagai Maker/Checker kebijakan.' },
  { name: 'Ir. Hendra Wijaya', role: 'Direktur (Approver 3)', unit: 'Direktorat Eksekutif', scope: 'Memberikan keputusan akhir tahap 3, mencabut delegasi, dan bertindak sebagai Maker/Checker kebijakan.' },
  { name: 'Dewi Kartika', role: 'Auditor / Peninjau (Read-Only)', unit: 'Komite Tata Kelola', scope: 'Akses baca penuh untuk meninjau pengajuan, delegasi, kebijakan, simulator, dan audit trail (khusus Demo Mode).' },
];

const SCENARIOS = [
  { step: 1, title: 'Membuat pengajuan baru sebagai Pemohon', persona: 'Pemohon (Ilham Pratama)', to: '/pengajuan-saya/baru', detail: 'Isi judul, jenis, unit, nominal (misal Rp3.000.000), dan deskripsi lalu kirim. Sistem mengunci nomor otomatis dan jalur persetujuan sesuai nominal.' },
  { step: 2, title: 'Menyimpan Draft, mengedit Draft, lalu mengirim', persona: 'Pemohon (Ilham Pratama)', to: '/pengajuan-saya/baru', detail: 'Simpan sebagai Draf, ubah nominal atau deskripsi dari halaman Pengajuan Saya tanpa mengganti nomor dokumen, lalu kirim ke jalur persetujuan.' },
  { step: 3, title: 'Melihat proses persetujuan berjenjang', persona: 'Pemohon atau Auditor', to: '/simulator-jalur', detail: 'Geser nominal pada Simulator Jalur (< Rp1 juta, Rp1–<5 juta, ≥ Rp5 juta) untuk melihat jalur 1, 2, atau 3 tingkat secara langsung.' },
  { step: 4, title: 'Melakukan approval dan rejection', persona: 'Kepala Unit → Manajer', to: '/approval-inbox', detail: 'Setujui pengajuan pada giliran tahap aktif atau tolak dengan alasan wajib minimal 5 karakter yang langsung menghentikan workflow.' },
  { step: 5, title: 'Menggunakan Delegasi Kewenangan', persona: 'Kepala Unit → Manajer', to: '/delegasi', detail: 'Delegasi aktif berbatas waktu (maks. 90 hari) per unit memungkinkan penerima memutus atas nama pemberi dengan atribusi lengkap.' },
  { step: 6, title: 'Menguji Maker-Checker perubahan aturan', persona: 'Manajer (Maker) → Direktur (Checker)', to: '/tata-kelola/aturan', detail: 'Usulan perubahan ambang nominal dari Maker tidak dapat disetujui sendiri; hanya approver berbeda (Checker) yang dapat memutuskan.' },
  { step: 7, title: 'Melihat perubahan aturan yang disetujui', persona: 'Direktur → Pemohon', to: '/tata-kelola/aturan', detail: 'Setelah disetujui Checker, aturan aktif dan Simulator Jalur langsung memakai versi baru sementara pengajuan lama tetap memakai snapshot lamanya.' },
  { step: 8, title: 'Memeriksa Audit Trail', persona: 'Auditor (Dewi Kartika)', to: '/audit-trail', detail: 'Tinjau riwayat kronologis pengajuan, persetujuan, penolakan, delegasi, dan revisi aturan lengkap dengan aktor, peran, waktu, dan catatan.' },
];

const SAMPLE_SUBMISSIONS = [
  { no: 'PJ-2026-012', title: 'Pengadaan Perangkat Penunjang Kelas', unit: 'Laboratorium Informatika', amount: 'Rp7.500.000', status: 'Dalam Proses (Tahap 2 — Manajer)', route: '3 Tingkat' },
  { no: 'PJ-2026-008', title: 'Pengadaan Monitor Tambahan Ruang Rapat', unit: 'Teknologi Informasi', amount: 'Rp4.500.000', status: 'Ditolak (dapat diajukan ulang oleh pemilik)', route: '2 Tingkat' },
];

const STATIC_CSS = `
  .jenjara-static{min-height:100vh;background:#101010;color:#F0ECE3;font-family:Inter,system-ui,-apple-system,sans-serif;line-height:1.65;margin:0;padding:24px 16px 56px}
  .jenjara-static-wrap{max-width:1040px;margin:0 auto}
  .jenjara-static-brand{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;border-radius:16px;background:#181714;border:1px solid #37332B;margin-bottom:24px}
  .jenjara-static-brand strong{font-size:16px;letter-spacing:0.06em;color:#D6BD8A}
  .jenjara-static-nav{display:flex;flex-wrap:wrap;gap:8px 14px;font-size:13px}
  .jenjara-static-nav a,.jenjara-static a{color:#D6BD8A;text-decoration:none}
  .jenjara-static-nav a:hover,.jenjara-static a:hover{text-decoration:underline;color:#F0ECE3}
  .jenjara-static-card{background:#1E1D1A;border:1px solid #37332B;border-radius:16px;padding:22px;margin-bottom:18px}
  .jenjara-static h1{font-size:28px;line-height:1.25;margin:0 0 10px;color:#F0ECE3}
  .jenjara-static h2{font-size:19px;line-height:1.35;margin:0 0 10px;color:#D6BD8A}
  .jenjara-static h3{font-size:15px;margin:14px 0 6px;color:#F0ECE3}
  .jenjara-static p,.jenjara-static li{color:#C8C2B6;font-size:14px;margin:0 0 8px}
  .jenjara-static ul,.jenjara-static ol{padding-left:20px;margin:6px 0 12px}
  .jenjara-static table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}
  .jenjara-static th,.jenjara-static td{border:1px solid #37332B;padding:10px 12px;text-align:left;vertical-align:top}
  .jenjara-static th{background:#171613;color:#D6BD8A;font-weight:600}
  .jenjara-static-badge{display:inline-block;padding:3px 10px;border-radius:999px;background:#2B2316;border:1px solid #5E4B2C;color:#D6BD8A;font-size:12px;font-weight:600;margin-bottom:10px}
  .jenjara-static-note{font-size:12px;color:#A9A397;margin-top:16px;padding-top:14px;border-top:1px solid #37332B}
  .jenjara-static-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;margin-top:10px}
  .jenjara-static-sub{background:#171613;border:1px solid #37332B;border-radius:12px;padding:14px}
`;

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderRulesTable() {
  const rows = APPROVAL_RULES.map(
    (r) =>
      `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(r.range)}</td><td>${esc(r.flow)}</td><td>${esc(r.desc)}</td></tr>`,
  ).join('');
  return `<table><thead><tr><th>Nama Aturan</th><th>Rentang Nominal</th><th>Jalur Persetujuan</th><th>Keterangan</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderPersonasTable() {
  const rows = PERSONAS.map(
    (p) =>
      `<tr><td><strong>${esc(p.name)}</strong></td><td>${esc(p.role)}</td><td>${esc(p.unit)}</td><td>${esc(p.scope)}</td></tr>`,
  ).join('');
  return `<table><thead><tr><th>Persona Demo</th><th>Peran</th><th>Unit</th><th>Cakupan Kewenangan</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderShell(routePath, bodyHtml) {
  const nav = NAV_LINKS.map((item) => {
    const current = item.href === routePath ? ' aria-current="page"' : '';
    return `<a href="${item.href}"${current}>${esc(item.label)}</a>`;
  }).join('');
  return `
<style>${STATIC_CSS}</style>
<div class="jenjara-static">
  <div class="jenjara-static-wrap">
    <header class="jenjara-static-brand">
      <strong>JENJARA — Sistem Persetujuan Organisasi</strong>
      <nav class="jenjara-static-nav" aria-label="Navigasi utama">${nav}</nav>
    </header>
    <main>
      ${bodyHtml}
      <p class="jenjara-static-note">
        <strong>Catatan Mode Demo:</strong> JENJARA Demo Mode berjalan sepenuhnya di sisi klien menggunakan data simulasi lokal (tanpa login, backend, maupun database aktif). Aktifkan JavaScript pada peramban untuk pengalaman interaktif penuh.
        Lihat juga <a href="/dokumentasi">Dokumentasi</a>, <a href="/bantuan">Bantuan &amp; Panduan</a>, atau <a href="/llms.txt">Ringkasan AI (llms.txt)</a>.
      </p>
    </main>
  </div>
</div>`;
}

const ROUTES = [
  {
    path: '/',
    file: 'index.html',
    canonical: `${SITE_URL}/`,
    title: 'JENJARA — Sistem Persetujuan Organisasi',
    description:
      'Platform tata kelola organisasi digital untuk pengajuan terpusat, persetujuan berjenjang otomatis, delegasi wewenang, Maker-Checker, dan audit trail kronologis.',
    schemaType: 'WebApplication',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Digital Organizational Governance Platform</span>
        <h1>JENJARA — Sistem Persetujuan Organisasi</h1>
        <p><strong>Beyond Digital Approval: Building Accountable Organizational Governance.</strong></p>
        <p>JENJARA menertibkan pengajuan dan persetujuan organisasi yang sebelumnya tersebar di chat, surel, atau berkas terpisah agar keputusan berjalan jelas, berurutan, transparan, dan mudah diaudit.</p>
      </section>
      <section class="jenjara-static-card">
        <h2>Masalah yang Diselesaikan</h2>
        <ul>
          <li><strong>Pengajuan terfragmentasi:</strong> seluruh permohonan disatukan dalam satu kanal terstruktur dengan validasi input dan pengelolaan draf.</li>
          <li><strong>Ketidakjelasan penanggung jawab:</strong> rute persetujuan ditentukan otomatis berdasarkan ambang nominal dan dikunci saat dikirim.</li>
          <li><strong>Pemantauan manual berulang:</strong> status dokumen, tahap aktif, dan alasan penolakan tampil langsung pada antarmuka.</li>
          <li><strong>Pelimpahan wewenang informal:</strong> delegasi kewenangan berbatas waktu (maks. 90 hari) dan lingkup unit dengan atribusi jelas.</li>
          <li><strong>Arsip keputusan tersebar:</strong> setiap aksi tercatat kronologis dalam Audit Trail.</li>
        </ul>
      </section>
      <section class="jenjara-static-card">
        <h2>Lima Modul Terintegrasi</h2>
        <div class="jenjara-static-grid">
          <div class="jenjara-static-sub"><h3>1. Request Management</h3><p>Pembuatan pengajuan, validasi, draf, edit draf, pembatalan, dan pengajuan ulang setelah ditolak.</p><a href="/pengajuan-saya">Buka Pengajuan Saya →</a></div>
          <div class="jenjara-static-sub"><h3>2. Approval Workflow</h3><p>Penentuan rute 1/2/3 tingkat otomatis, pemeriksaan berurutan, persetujuan, dan penolakan wajib alasan.</p><a href="/approval-inbox">Buka Approval Inbox →</a></div>
          <div class="jenjara-static-sub"><h3>3. Authority Delegation</h3><p>Pelimpahan wewenang sementara per unit dan jenjang maksimal 90 hari dengan pencatatan pemberi serta pelaksana.</p><a href="/delegasi">Buka Delegasi →</a></div>
          <div class="jenjara-static-sub"><h3>4. Governance Control Center</h3><p>Pembaruan ambang nominal aturan melalui mekanisme Maker-Checker berversi dan larangan self-approval.</p><a href="/tata-kelola/aturan">Buka Governance →</a></div>
          <div class="jenjara-static-sub"><h3>5. Audit Trail</h3><p>Pencatatan kronologis pengajuan, keputusan, delegasi, dan perubahan aturan lengkap dengan aktor, peran, dan waktu.</p><a href="/audit-trail">Buka Audit Trail →</a></div>
        </div>
      </section>
      <section class="jenjara-static-card">
        <h2>Alur Akuntabilitas Keputusan</h2>
        <p><strong>Pengajuan → Pemeriksaan → Persetujuan Berjenjang → Keputusan → Audit Trail</strong></p>
        ${renderRulesTable()}
        <p>Pelajari lebih lanjut di <a href="/dokumentasi">Dokumentasi &amp; Matriks RBAC</a>, coba <a href="/simulator-jalur">Simulator Jalur</a>, atau ikuti 8 skenario di <a href="/bantuan">Bantuan &amp; Panduan Demo</a>.</p>
      </section>`,
  },
  {
    path: '/dokumentasi',
    file: 'dokumentasi.html',
    canonical: `${SITE_URL}/dokumentasi`,
    title: 'Dokumentasi & Arsitektur — JENJARA',
    description:
      'Dokumentasi lengkap alur persetujuan berjenjang, aturan ambang nominal, peran pengguna, matriks hak akses RBAC, dan arsitektur penyimpanan JENJARA.',
    schemaType: 'TechArticle',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Dokumentasi Resmi</span>
        <h1>Dokumentasi &amp; Arsitektur</h1>
        <p>JENJARA — Sistem Persetujuan Organisasi adalah aplikasi untuk mengelola pengajuan, proses persetujuan bertingkat, delegasi wewenang, dan riwayat aktivitas organisasi dalam satu sistem terintegrasi.</p>
        <ul>
          <li><strong>Structured Workflow:</strong> alur berurutan tanpa lompatan tahap.</li>
          <li><strong>Automatic Routing:</strong> penentuan jenjang berbasis nominal terpusat.</li>
          <li><strong>Transparent Progress:</strong> pemohon selalu mengetahui pihak yang memproses.</li>
          <li><strong>Accountable Decisions:</strong> setiap keputusan terekam di audit timeline.</li>
        </ul>
      </section>
      <section class="jenjara-static-card">
        <h2>Siklus Workflow Persetujuan</h2>
        <ol>
          <li>Validasi input dan nominal oleh Modul Aturan Jalur Persetujuan.</li>
          <li>Pembuatan snapshot jalur persetujuan dan penetapan penyetuju tahap 1.</li>
          <li>Pemrosesan persetujuan secara berurutan (tidak boleh melewati tahap atau approval ganda).</li>
          <li>Persetujuan tahap akhir mengubah status menjadi Disetujui (Approved).</li>
          <li>Penolakan di tahap mana pun wajib menyertakan alasan dan langsung menghentikan workflow.</li>
        </ol>
      </section>
      <section class="jenjara-static-card">
        <h2>Aturan Jalur Persetujuan Default</h2>
        ${renderRulesTable()}
      </section>
      <section class="jenjara-static-card">
        <h2>Peran Pengguna &amp; Matriks Hak Akses (RBAC)</h2>
        ${renderPersonasTable()}
        <p><strong>Pemisahan Peran:</strong> Peran Maker, Checker, dan penerima delegasi dijalankan oleh peran Penyetuju (Kepala Unit, Manajer, Direktur) dengan larangan <em>self-approval</em>. Peran Auditor/Peninjau hanya memiliki akses baca (read-only) khusus Demo Mode. Pengelolaan akun admin (<code>account:manage</code>) belum diaktifkan pada Demo Mode.</p>
      </section>
      <section class="jenjara-static-card">
        <h2>Arsitektur Penyimpanan &amp; Pemisahan Mode</h2>
        <p>Demo Mode menggunakan <code>LocalStorage</code> melalui antarmuka terpusat <strong>PersistenceAdapter</strong> untuk simulasi mandiri di peramban tanpa backend maupun kredensial Supabase. Logika persetujuan dan aturan kewenangan dipisahkan dari antarmuka untuk mendukung integrasi autentikasi dan basis data organisasi pada mode produksi.</p>
        <p><a href="/simulator-jalur">Uji di Simulator Jalur →</a> · <a href="/tata-kelola/aturan">Lihat Governance Control Center →</a></p>
      </section>`,
  },
  {
    path: '/bantuan',
    file: 'bantuan.html',
    canonical: `${SITE_URL}/bantuan`,
    title: 'Bantuan & Panduan Demo — JENJARA',
    description:
      'Panduan 8 skenario simulasi Demo Mode JENJARA, panduan 5 persona pengguna (Pemohon, Kepala Unit, Manajer, Direktur, Auditor), dan legenda status sistem.',
    schemaType: 'FAQPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Panduan Interaktif</span>
        <h1>Bantuan &amp; Panduan Demo</h1>
        <p>Panduan langkah demi langkah untuk mencoba seluruh alur JENJARA Demo Mode tanpa login, mulai dari pengajuan, persetujuan berjenjang, delegasi wewenang, hingga tata kelola aturan Maker-Checker.</p>
      </section>
      <section class="jenjara-static-card">
        <h2>8 Skenario Demo Utama</h2>
        <ol>${SCENARIOS.map((s) => `<li><strong>${esc(s.title)}</strong> (${esc(s.persona)}) — ${esc(s.detail)} <a href="${s.to}">Buka halaman →</a></li>`).join('')}</ol>
      </section>
      <section class="jenjara-static-card">
        <h2>Panduan Persona Simulasi</h2>
        ${renderPersonasTable()}
        <p><strong>Tentang Maker &amp; Checker:</strong> Maker dan Checker bukan peran akun terpisah. Setiap Approver dapat bertindak sebagai Maker (mengajukan perubahan aturan) atau Checker (meninjau usulan approver lain). Pengusul dilarang menyetujui usulannya sendiri.</p>
      </section>
      <section class="jenjara-static-card">
        <h2>Legenda Status</h2>
        <ul>
          <li><strong>Pengajuan:</strong> Draf, Menunggu, Dalam Proses, Disetujui, Ditolak, Dibatalkan.</li>
          <li><strong>Delegasi:</strong> Aktif, Terjadwal, Kedaluwarsa, Dicabut.</li>
          <li><strong>Usulan Aturan:</strong> Menunggu Tinjauan (Pending), Disetujui (Approved), Ditolak (Rejected).</li>
        </ul>
      </section>`,
  },
  {
    path: '/tata-kelola/aturan',
    file: 'tata-kelola/aturan.html',
    canonical: `${SITE_URL}/tata-kelola/aturan`,
    title: 'Governance Control Center — JENJARA',
    description:
      'Kelola kebijakan ambang nominal persetujuan berjenjang melalui alur Maker-Checker berversi dengan blokir self-approval dan pratinjau perbandingan aturan.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Maker-Checker Governance</span>
        <h1>Governance Control Center</h1>
        <p>Tata Kelola Aturan jalur persetujuan dengan mekanisme <strong>Maker-Checker</strong> interaktif. Perubahan batas nominal antarjenjang harus melalui tinjauan pihak kedua (Checker) sebelum berlaku bagi pengajuan baru.</p>
      </section>
      <section class="jenjara-static-card">
        <h2>Kebijakan Jalur Persetujuan Aktif</h2>
        ${renderRulesTable()}
      </section>
      <section class="jenjara-static-card">
        <h2>Cara Kerja Maker-Checker</h2>
        <ol>
          <li><strong>Workspace Maker:</strong> Approver mengusulkan perubahan batas nominal (dengan ringkasan min. 5 karakter dan justifikasi min. 10 karakter).</li>
          <li><strong>Pencegahan Self-Approval:</strong> Maker secara otomatis diblokir dari menyetujui atau menolak usulannya sendiri.</li>
          <li><strong>Workspace Checker:</strong> Approver berbeda meninjau perbandingan aturan lama vs usulan, lalu menyetujui atau menolak (wajib alasan min. 5 karakter).</li>
          <li><strong>Sinkronisasi Versi &amp; Snapshot:</strong> Perubahan yang disetujui menaikkan versi tier terkait dan langsung aktif di <a href="/simulator-jalur">Simulator Jalur</a>; pengajuan lama tetap menggunakan snapshot jalur lamanya.</li>
          <li><strong>Riwayat Governance:</strong> Seluruh usulan dan keputusan tercatat di <a href="/audit-trail">Audit Trail</a>.</li>
        </ol>
      </section>`,
  },
  {
    path: '/governance',
    file: 'governance.html',
    canonical: `${SITE_URL}/tata-kelola/aturan`,
    title: 'Governance Control Center — JENJARA',
    description:
      'Alias menuju Governance Control Center JENJARA untuk mengelola kebijakan ambang nominal persetujuan melalui alur Maker-Checker berversi.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Maker-Checker Governance</span>
        <h1>Governance Control Center</h1>
        <p>Halaman ini merupakan jalur alternatif untuk <a href="/tata-kelola/aturan">Governance Control Center</a>. Kelola aturan ambang nominal persetujuan organisasi melalui pemisahan peran Maker dan Checker, lengkap dengan pencegahan <em>self-approval</em> dan sinkronisasi versi otomatis.</p>
        ${renderRulesTable()}
      </section>`,
  },
  {
    path: '/simulator-jalur',
    file: 'simulator-jalur.html',
    canonical: `${SITE_URL}/simulator-jalur`,
    title: 'Simulator Jalur Persetujuan — JENJARA',
    description:
      'Uji dan simulasikan penentuan jalur persetujuan berjenjang (1, 2, atau 3 tingkat) secara otomatis berdasarkan nominal pengajuan sebelum membuat dokumen.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Simulasi Kebijakan</span>
        <h1>Simulator Jalur Persetujuan</h1>
        <p>Uji bagaimana JENJARA menentukan urutan penyetuju secara otomatis dari nominal pengajuan tanpa membuat dokumen baru maupun mengubah data simulasi.</p>
      </section>
      <section class="jenjara-static-card">
        <h2>Ambang Nominal Aktif (Mengikuti Tata Kelola)</h2>
        ${renderRulesTable()}
        <p>Saat perubahan aturan disetujui oleh Checker di <a href="/tata-kelola/aturan">Governance Control Center</a>, simulator langsung merefleksikan rentang nominal terbaru.</p>
      </section>
      <section class="jenjara-static-card">
        <h2>Langkah Menggunakan Simulator</h2>
        <ol>
          <li>Masukkan atau geser nilai nominal pengajuan (minimal Rp1.000).</li>
          <li>Lihat jumlah tingkat dan daftar pejabat penyetuju (Kepala Unit, Manajer, Direktur).</li>
          <li>Lanjutkan ke <a href="/pengajuan-saya/baru">Buat Pengajuan Baru</a> dengan nominal tersebut bila sudah sesuai.</li>
        </ol>
      </section>`,
  },
  {
    path: '/pengajuan-saya',
    file: 'pengajuan-saya.html',
    canonical: `${SITE_URL}/pengajuan-saya`,
    title: 'Pengajuan Saya — JENJARA',
    description:
      'Daftar seluruh pengajuan organisasi beserta status, nominal, unit kerja, tahap persetujuan aktif, fitur filter, edit draf, dan pengajuan ulang setelah ditolak.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Request Management</span>
        <h1>Pengajuan Saya</h1>
        <p>Pantau seluruh pengajuan yang dibuat, kelola draf sebelum dikirim, periksa alasan penolakan, atau lakukan <strong>Ajukan Ulang</strong> untuk membuat nomor pengajuan baru tanpa menghapus arsip lama.</p>
        <p><a href="/pengajuan-saya/baru">Buat Pengajuan Baru →</a> · <a href="/simulator-jalur">Uji di Simulator Jalur →</a></p>
      </section>
      <section class="jenjara-static-card">
        <h2>Contoh Data Simulasi Pengajuan</h2>
        <table>
          <thead><tr><th>Nomor</th><th>Judul Pengajuan</th><th>Unit</th><th>Nominal</th><th>Jalur</th><th>Status</th></tr></thead>
          <tbody>${SAMPLE_SUBMISSIONS.map((s) => `<tr><td>${esc(s.no)}</td><td>${esc(s.title)}</td><td>${esc(s.unit)}</td><td>${esc(s.amount)}</td><td>${esc(s.route)}</td><td>${esc(s.status)}</td></tr>`).join('')}</tbody>
        </table>
      </section>`,
  },
  {
    path: '/pengajuan-saya/baru',
    file: 'pengajuan-saya/baru.html',
    canonical: `${SITE_URL}/pengajuan-saya/baru`,
    title: 'Buat Pengajuan Baru — JENJARA',
    description:
      'Formulir tiga langkah untuk membuat pengajuan baru, menyimpan draf, memvalidasi lampiran, dan melihat pratinjau jalur persetujuan otomatis secara langsung.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Formulir Pengajuan 3 Langkah</span>
        <h1>Buat Pengajuan Baru</h1>
        <p>Lengkapi rincian pengajuan untuk menentukan jalur persetujuan otomatis sebelum mengirim dokumen ke tingkat penyetuju terkait.</p>
        <ol>
          <li><strong>Isi Formulir:</strong> judul, jenis pengajuan, unit/divisi, nominal (IDR), deskripsi kebutuhan, dan lampiran opsional (PDF, JPG, PNG, DOCX, XLSX; maks. 5 berkas / 10 MB per berkas).</li>
          <li><strong>Konfirmasi:</strong> tinjau ringkasan data dan snapshot jalur persetujuan yang akan dikunci saat dikirim.</li>
          <li><strong>Selesai:</strong> simpan sebagai Draf (masih dapat diedit) atau kirim untuk memulai persetujuan tahap 1.</li>
        </ol>
      </section>
      <section class="jenjara-static-card">
        <h2>Pratinjau Jalur Persetujuan Otomatis</h2>
        ${renderRulesTable()}
        <p>Pemilik pengajuan yang berstatus Ditolak juga dapat menggunakan tombol <strong>Ajukan Ulang</strong> untuk mengisi ulang formulir sebagai nomor dokumen baru dengan arsip lama tetap utuh.</p>
      </section>`,
  },
  {
    path: '/approval-inbox',
    file: 'approval-inbox.html',
    canonical: `${SITE_URL}/approval-inbox`,
    title: 'Approval Inbox — JENJARA',
    description:
      'Kotak masuk persetujuan berbasis peran dan giliran jenjang (Kepala Unit, Manajer, Direktur) dengan dukungan delegasi aktif dan penolakan wajib alasan.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Approval Workflow</span>
        <h1>Approval Inbox</h1>
        <p>Daftar pengajuan yang menunggu pemeriksaan dan keputusan sesuai jenjang kewenangan pengguna aktif (termasuk pengajuan yang diterima melalui <a href="/delegasi">Delegasi Kewenangan</a> aktif).</p>
        <ul>
          <li><strong>Urutan ketat:</strong> penyetuju tahap 2 atau 3 tidak dapat memutus sebelum tahap sebelumnya disetujui.</li>
          <li><strong>Anti-self-approval:</strong> penyetuju dilarang memutus pengajuan miliknya sendiri meskipun memegang delegasi.</li>
          <li><strong>Penolakan akuntabel:</strong> menolak pengajuan wajib menyertakan alasan minimal 5 karakter dan langsung menghentikan alur.</li>
          <li><strong>Mode Auditor (Read-Only):</strong> peran Auditor dapat meninjau seluruh antrean tanpa tombol keputusan.</li>
        </ul>
      </section>`,
  },
  {
    path: '/riwayat-persetujuan',
    file: 'riwayat-persetujuan.html',
    canonical: `${SITE_URL}/riwayat-persetujuan`,
    title: 'Riwayat Persetujuan — JENJARA',
    description:
      'Arsip pengajuan yang telah selesai diputuskan (Disetujui atau Ditolak) lengkap dengan filter status, pencarian, dan catatan tiap jenjang penyetuju.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Arsip Keputusan</span>
        <h1>Riwayat Persetujuan</h1>
        <p>Menampilkan daftar keputusan persetujuan dan penolakan yang telah tercatat pada tiap jenjang beserta nominal, unit, penyetuju, waktu keputusan, dan catatan evaluasi.</p>
        <p>Untuk jejak seluruh aktivitas sistem termasuk delegasi dan revisi aturan, buka <a href="/audit-trail">Audit Trail</a>.</p>
      </section>`,
  },
  {
    path: '/delegasi',
    file: 'delegasi.html',
    canonical: `${SITE_URL}/delegasi`,
    title: 'Delegasi Kewenangan — JENJARA',
    description:
      'Pengalihan sementara wewenang persetujuan berbatas waktu (maksimal 90 hari) dan lingkup unit dengan validasi tumpang tindih serta fitur pencabutan.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Authority Delegation</span>
        <h1>Delegasi Kewenangan</h1>
        <p>Pengalihan sementara wewenang persetujuan kepada Approver lain saat pejabat berhalangan, dengan kontrol ketat agar akuntabilitas tetap terjaga.</p>
        <ul>
          <li><strong>Batas waktu:</strong> masa berlaku maksimal 90 hari (status: Aktif, Terjadwal, Kedaluwarsa, Dicabut).</li>
          <li><strong>Lingkup unit &amp; jenjang:</strong> hanya dapat mendelegasikan jenjang kewenangan yang dimiliki pada unit tertentu.</li>
          <li><strong>Pencegahan tumpang tindih:</strong> menolak pembuatan delegasi aktif yang bentrok pada lingkup yang sama.</li>
          <li><strong>Atribusi lengkap &amp; pencabutan:</strong> setiap keputusan via delegasi mencatat pemberi maupun pelaksana, dan delegasi dapat dicabut oleh pemberi atau Direktur dengan alasan wajib.</li>
        </ul>
      </section>`,
  },
  {
    path: '/audit-trail',
    file: 'audit-trail.html',
    canonical: `${SITE_URL}/audit-trail`,
    title: 'Audit Trail — JENJARA',
    description:
      'Catatan kronologis seluruh aktivitas organisasi: pengajuan, persetujuan bertingkat, penolakan, pembatalan, delegasi kewenangan, dan perubahan aturan Maker-Checker.',
    schemaType: 'WebPage',
    body: `
      <section class="jenjara-static-card">
        <span class="jenjara-static-badge">Transparansi &amp; Akuntabilitas</span>
        <h1>Audit Trail</h1>
        <p>Jejak kronologis seluruh aktivitas sistem untuk memudahkan penelusuran aktor, peran, perubahan status, catatan keputusan, dan waktu kejadian.</p>
        <ul>
          <li><strong>Aktivitas pengajuan:</strong> pembuatan, penyimpanan draf, pembaruan draf, pengiriman, dan pembatalan.</li>
          <li><strong>Aktivitas persetujuan:</strong> persetujuan tahap, persetujuan akhir, dan penolakan beserta alasan resmi.</li>
          <li><strong>Aktivitas delegasi:</strong> pembuatan dan pencabutan delegasi kewenangan.</li>
          <li><strong>Aktivitas tata kelola:</strong> usulan aturan (Maker), persetujuan, dan penolakan perubahan aturan (Checker).</li>
        </ul>
        <p><em>Catatan: Pada Demo Mode, catatan disimpan secara lokal di browser. Penyimpanan audit permanen yang tidak dapat diubah (append-only) memerlukan aktivasi backend produksi.</em></p>
      </section>`,
  },
];

function buildJsonLd(route) {
  const base = {
    '@context': 'https://schema.org',
    '@type': route.schemaType,
    name: route.title,
    url: route.canonical,
    inLanguage: 'id',
    description: route.description,
    isPartOf: {
      '@type': 'WebApplication',
      name: 'JENJARA',
      url: `${SITE_URL}/`,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
    },
  };
  return JSON.stringify(base, null, 2);
}

function renderHtml(template, route) {
  let html = template;

  // Title & meta description
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(route.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/,
    `<meta name="description" content="${esc(route.description)}" />`,
  );

  // Canonical
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[\s\S]*?"\s*\/>/,
    `<link rel="canonical" href="${esc(route.canonical)}" />`,
  );

  // Open Graph & Twitter tags
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[\s\S]*?"\s*\/>/,
    `<meta property="og:url" content="${esc(route.canonical)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[\s\S]*?"\s*\/>/,
    `<meta property="og:title" content="${esc(route.title)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/>/,
    `<meta property="og:description" content="${esc(route.description)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[\s\S]*?"\s*\/>/,
    `<meta name="twitter:title" content="${esc(route.title)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[\s\S]*?"\s*\/>/,
    `<meta property="twitter:description" content="${esc(route.description)}" />`,
  );

  // Fix typo above cleanly: keep standard name="twitter:description"
  html = html.replace(
    'property="twitter:description"',
    'name="twitter:description"',
  );

  // JSON-LD
  html = html.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${buildJsonLd(route)}\n    </script>`,
  );

  // Inject visible, semantic, route-specific HTML directly inside #root (replaced by createRoot on JS load)
  html = html.replace(
    '<div id="root"></div>',
    `<div id="root">${renderShell(route.path, route.body)}</div>`,
  );

  return html;
}

const templatePath = path.join(DIST_DIR, 'index.html');
if (!fs.existsSync(templatePath)) {
  throw new Error(`Missing build template: ${templatePath}. Run "vite build --mode demo" first.`);
}
const template = fs.readFileSync(templatePath, 'utf8');

for (const route of ROUTES) {
  const targetPath = path.join(DIST_DIR, route.file);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const outputHtml = renderHtml(template, route);
  fs.writeFileSync(targetPath, outputHtml, 'utf8');
  console.log(`[prerender] ${route.path} -> dist/${route.file} (${outputHtml.length} bytes)`);
}

console.log(`[prerender] Completed ${ROUTES.length} public Demo Mode routes.`);
