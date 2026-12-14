# JENJARA — E-Fix Staging Test Preparation & Matrix

**Status Staging:** **BELUM TERSEDIA**  
Hasil `supabase projects list` pada sesi ini hanya menampilkan: `d-laundry` (`rvdyenspajhhrlnvhpmb`), `ilhampratamaaziz-art's Project` (`zznmlbioswinpddxjfpk`, `INACTIVE`), dan produksi JENJARA (`zndjbimzymrmxgcfaebk`, `ACTIVE_HEALTHY`). **Tidak ada project atau branch staging yang dibuat secara otomatis** (menghindari biaya/perubahan tanpa persetujuan pemilik).

## 1. Instruksi Pembuatan Staging & Akun Uji
1. Pemilik proyek membuat satu Supabase project staging terpisah (atau preview branch jika menggunakan paket berbayar).
2. Terapkan baseline snapshot terverifikasi ke staging kosong.
3. Buat akun uji **non-produksi** (terpisah dari akun organisasi resmi):
   - `applicant_a` (Unit A), `applicant_b` (Unit A), `user_unit_b` (Unit B)
   - `kepala_unit_a` (Unit A)
   - `manajer_test`
   - `direktur_test`
   - `executive_authority_test`
   - `policy_maker_test` (`business_policy_admin` + `MAKER`)
   - `policy_checker_test` (`business_policy_admin` + `CHECKER`)
   - `compliance_auditor_test`
   - `tech_admin_test`

## 2. Test Matrix Multi-User JWT Asli (`SEC-01`–`SEC-15`)
Seluruh skenario DML/multi-user saat ini berstatus **`BLOCKED`** hingga staging & akun uji di atas tersedia. Jangan mengklaim lulus hanya berdasarkan unit test mock.

| Role Uji | Skenario Utama yang Wajib Diuji di Staging | Status |
|---|---|---|
| `applicant_a` / `applicant_b` / `user_unit_b` | Isolasi draft/submission lintas user & unit, larangan self-approve, larangan ubah role sendiri, larangan baca `profiles.email`, larangan request Break-Glass | **BLOCKED** |
| `kepala_unit_a` / `manajer_test` / `direktur_test` | Urutan approval ketat, delegasi sah vs dicabut/kedaluwarsa, larangan skip step | **BLOCKED** |
| `policy_maker_test` / `policy_checker_test` | Usul aturan (`APPROVE`/`REJECT` + note ≥ 5 char), larangan self-approve Maker | **BLOCKED** |
| `compliance_auditor_test` | Post-review Break-Glass independen, baca `audit_logs`, larangan mutate `audit_logs` | **BLOCKED** |
| `executive_authority_test` | Resolusi eskalasi `On Hold`, persetujuan Break-Glass independen | **BLOCKED** |
| `tech_admin_test` | Request Break-Glass & verifikasi tidak bisa self-approve maupun approve submission | **BLOCKED** |
