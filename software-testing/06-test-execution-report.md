# 06 Laporan eksekusi formal

RUN-001 pada commit `ee6cb9b4208abd6ac7f494cd65acf931d6e8eaef` dengan working tree tidak bersih (lihat `reports/run-001-metadata.json`). Waktu UTC: 2026-11-28T01:35:28.083870+00:00 sampai 2026-11-28T01:35:39.892738+00:00. Paparan sekuensial terukur **0.196814 menit** (11.809 detik). Durasi ini bukan 360 person-menit rencana.

| Planned | Executed | PASS | FAIL | BLOCKED | SKIPPED | NOT EXECUTED | Execution coverage | Pass rate | Failure rate |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 36 | 36 | 36 | 0 | 0 | 0 | 0 | 100% | 100% | 0% |

`reports/formal-run-001.jsonl` merekam waktu mulai/akhir tiap kasus. `reports/formal-run-001.xml` dan `evidence/formal-run-001.log` adalah keluaran pytest. Screenshot browser asli: `evidence/TC-001-dashboard.png` dan `evidence/TC-018-skenario.png`.

Suite tambahan backend setelah `npm ci`: **117/117 tes dilaporkan pass** oleh Vitest (`evidence/backend-vitest.log`). Beberapa tes integrasi live memakai early return bila Supabase tidak dikonfigurasi, sehingga angka Vitest tidak membuktikan integrasi database live. Percobaan awal sebelum `npm ci` gagal pada setup (`vitest: command not found`), lalu dependensi dipasang; ini bukan defect aplikasi.

Pemeriksaan baca saja terhadap `https://kapanin.vercel.app/` pada 28 November 2026 menghasilkan HTTP 500 `FUNCTION_INVOCATION_FAILED` (`evidence/deployment-readonly-check.log`). Ini temuan deployment terpisah, bukan kasus formal lokal; penyebab dan kesamaan artefak deployment dengan repo belum diverifikasi.
