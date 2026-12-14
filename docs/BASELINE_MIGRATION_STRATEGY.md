# JENJARA — Baseline Migration Strategy

**Status:** **Usulan Strategi — Belum Dieksekusi**

Karena 15 SQL migration bodies asli tidak tersedia di repository ini:

1. **Jangan membuat 15 file palsu** dari nama migration.
2. **Ekspor snapshot referensi read-only** dari workstation yang memiliki Docker/Podman:
   ```bash
   npx supabase db dump --remote=zndjbimzymrmxgcfaebk --schema public -f docs/snapshots/remote_public_schema_snapshot.sql
   npx supabase db dump --remote=zndjbimzymrmxgcfaebk --schema private -f docs/snapshots/remote_private_schema_snapshot.sql
   ```
   Tandai file tersebut sebagai **snapshot referensi**, bukan histori 15 migration asli.
3. **Jika SQL asli tidak dapat dipulihkan:**
   - Simpan satu baseline migration berlabel jelas di folder terpisah (mis. `supabase/baseline/20261214_jenjara_baseline.sql`) untuk *fresh environment* (staging/local).
   - Verifikasi baseline tersebut di **staging kosong** (bukan produksi) hingga seluruh 16 tabel, RLS, FORCE RLS, trigger, RPC `jenjara_*`, view `directory_profiles`, dan Storage bucket identik.
4. **Untuk perubahan skema berikutnya di produksi:**
   - Wajib backup/PITR terlebih dahulu.
   - Terapkan hanya *forward-fix migration* aditif yang direview dan diuji di staging.
   - **Dilarang** destructive rollback (`DROP TABLE`, `TRUNCATE`, hapus `audit_logs`).
