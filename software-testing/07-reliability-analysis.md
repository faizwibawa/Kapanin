# 07 Analisis Reliability Demonstration Chart

RUN-001 menemukan **0 kegagalan software terkonfirmasi** dalam **0.196814 menit** paparan pengujian sekuensial. `data/failure-data.csv` sengaja hanya berisi header; tidak ada failure point yang boleh dibuat. Titik akhir observasi: (0.013121, 0). FIO = 1 kegagalan/15 menit; ukuran normal = menit/15 sesuai contoh Modul 11 halaman 10–13.

Parameter α=β=0,10; γ=2. `A=ln(β/(1−α))=−2,197225`, `B=ln((1−β)/α)=2,197225`. `T_accept(n)=A/(1−γ)−ln(γ)n/(1−γ)=2,197225+0,693147n`; `T_reject(n)=−2,197225+0,693147n`. Pada n tetap, x>=T_accept berarti Accept, x<=T_reject berarti Reject, sisanya Continue. Untuk n=0, batas Accept memerlukan paparan normal 2,197225 atau sekitar 32,958 menit tanpa kegagalan. Titik aktual 0,013121 berada di **Continue**.

Grafik: `charts/failure-vs-time.png`, `charts/failure-vs-normalized-time.png`, dan `charts/reliability-demonstration-chart.png`. Sumbu X RDC adalah paparan ternormalisasi, Y kegagalan kumulatif. Hasil nol kegagalan pada pengujian singkat ini **tidak** membuktikan FIO terpenuhi atau keandalan produksi.
