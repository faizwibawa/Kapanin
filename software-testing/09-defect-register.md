# 09 Register defect dan temuan

Tidak ada defect software lokal terkonfirmasi pada RUN-001 (0/36 FAIL). `data/defects.csv` berisi header saja agar tidak mengarang defect.

Temuan nonformal: URL publik `https://kapanin.vercel.app/` mengembalikan HTTP 500 `FUNCTION_INVOCATION_FAILED` pada pemeriksaan baca saja 28 November 2026 (`evidence/deployment-readonly-check.log`). Ini **observasi deployment**, belum dipastikan berasal dari kode yang sama atau akar masalahnya. Prioritas pemeriksaan: periksa log function Vercel, variabel lingkungan, artefak deploy, dan health check. Tidak ada perubahan produksi yang dilakukan.

Keterbatasan lain: tes Supabase live dalam suite backend melewati isi tes ketika kredensial tidak tersedia; tambahkan lingkungan staging dan identifikasi skip secara eksplisit. Model simulator belum layak untuk keputusan harga toko nyata.
