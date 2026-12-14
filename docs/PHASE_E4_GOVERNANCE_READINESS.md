# JENJARA — Phase E4: Governance Readiness Audit

**Tanggal:** 14 Desember 2026  
**Status Keseluruhan:** **NOT READY FOR PRODUCTION GO-LIVE**

| Domain Governance | Kesiapan Schema / RPC | Kesiapan Frontend | Data / Kebijakan Resmi | Blocker Utama |
|---|---|---|---|---|
| **Delegation** | RPC `jenjara_create_delegation`, `jenjara_revoke_delegation` tersedia | Service siap; UI belum dibangun | `0` rows | Belum ada pengujian live multi-user & kebijakan organisasi |
| **Escalation / On Hold** | RPC `jenjara_resolve_escalation` tersedia | Status `On Hold` ditampilkan di Production pages; UI resolusi belum ada | `0` rows | Belum ada `executive_authority` resmi & trigger anti-self-approval eskalasi di `public` |
| **Maker-Checker** | RPC `jenjara_create_rule_change_request`, `jenjara_decide_rule_change_request` tersedia | Service siap; UI belum dibangun | `0` rows | Belum ada personel `MAKER` / `CHECKER` resmi |
| **Approval Rules** | Tabel `approval_rules` + `approval_rule_steps` tersedia | Simulator membaca aturan demo | `0` rows (`is_demo_assumption = false`) | Threshold resmi organisasi belum ditetapkan |
| **Break-Glass** | 5 RPC tersedia | Service siap; UI belum dibangun | `0` rows | **Temuan MEDIUM** pada `jenjara_request_break_glass` (belum cek `tech_admin`) & `jenjara_end_break_glass` (hanya `requester_id`) |
| **Audit Logs & WORM** | Tabel + trigger immutability terpasang | Timeline terpisah di Production Detail | `0` rows | Provider WORM eksternal (`S3_OBJECT_LOCK_WORM` / `GCS_BUCKET_LOCK` / `SIEM`) belum dikonfigurasi |
| **Attachment Lifecycle** | Bucket privat `jenjara-attachments` + 3 policy `storage.objects` | **Sengaja dinonaktifkan** | `0` rows | **RPC `register_attachment` belum ada di database live** |

## Keputusan yang Wajib Ditetapkan Pemilik Proyek Sebelum Go-Live
1. Struktur `public.units` resmi.
2. Daftar personel & pemetaan role (`executive_authority`, `tech_admin`, `business_policy_admin` `MAKER`/`CHECKER`, `compliance_auditor`).
3. Threshold nominal & tahapan resmi `approval_rules` (`is_demo_assumption = false`).
4. Kebijakan siapa yang boleh mengajukan (`jenjara_request_break_glass`) dan mencabut lebih awal (`jenjara_end_break_glass`) sesi Break-Glass.
5. Penyedia arsip eksternal WORM dan kebijakan retensi audit log.
