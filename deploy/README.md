# Runbook demo Kapanin pada satu VM

## 1. Verifikasi sebelum membuat resource

Kelompok 8, jalur Reguler, kelas praktikum B. Jadwal presentasi **Jumat, 4 Desember 2026 pukul 08.00 WIB**, berdasarkan Jumat terdekat dari kalender WIB. Untuk Kelompok 8, DTETI memberikan toleransi **H−2, Rabu, 2 Desember 2026**, berdasarkan konfirmasi operator. Grup, region, dan izin provisioning telah dikonfirmasi. Gunakan [spesifikasi Bsv2](https://learn.microsoft.com/azure/virtual-machines/sizes/general-purpose/bsv2-series) dan ketentuan kelas.

| Pengaturan Azure Portal | Nilai |
| --- | --- |
| Subscription / resource group | DTETI-LabIT (tenant `dtetiugm.onmicrosoft.com`) / `Resource_Group_7-9` |
| Nama / jumlah | `reguler-kelompok-8` / satu VM |
| Region | `centralindia` |
| Image / ukuran | Ubuntu Server LTS x64 Gen2 / Standard_B2ls_v2 (2 vCPU, 4 GiB) |
| Disk | Satu OS Disk ≤32 GiB, Standard SSD LRS atau Standard HDD LRS; hapus disk tambahan dari rencana |
| Networking | Satu Standard Public IP dan NSG standar; tanpa komponen jaringan tambahan yang dilarang |
| Akses | SSH public key; TCP 22 dari IP operator /32; TCP 80 untuk demo publik; TCP 443 hanya saat TLS aktif |

Saat meninjau konfigurasi, periksa disk aktual dari image, daftar resource yang akan dibuat, dan aturan NSG. Jalankan `ssh-keygen -t ed25519` jika belum punya key khusus. Masukkan key publik saja ke portal. Simpan fingerprint host dari konsol VM dan cocokkan pada sambungan pertama. [Panduan VM Linux](https://learn.microsoft.com/en-us/azure/virtual-machines/linux/quick-create-portal).

## 2. Verifikasi Azure CLI

Jalankan skrip inventaris dari root repo dengan akun kampus. Skrip menggunakan query baca saja untuk menampilkan subscription dan resource group yang terlihat oleh akun.

```bash
az login --tenant dtetiugm.onmicrosoft.com --use-device-code
bash deploy/azure-preflight.sh
```

Periksa grup yang telah dikonfirmasi, daftar VM di grup, SKU, dan kuota regional.

```bash
bash deploy/azure-preflight.sh Resource_Group_7-9 centralindia
```

`Resource_Group_7-9` dan `centralindia` berasal dari praktikum terdahulu. Dalam pemeriksaan CLI, `Resource_Group_7-9` adalah satu-satunya grup yang terlihat. Grup dan region ini sudah dikonfirmasi untuk deployment proyek akhir. Hasil SKU dan sisa kuota membantu perencanaan, sementara kapasitas aktual baru diketahui saat provisioning.

### Inventaris praktikum lama

```bash
az aks show --subscription DTETI-LabIT -g Resource_Group_7-9 -n aks-senpro-533373 \
  --query '{id:id,nodeGroup:nodeResourceGroup,state:powerState.code}' -o json
az acr show --subscription DTETI-LabIT -g Resource_Group_7-9 -n acrsenpro533373 --query '{id:id,sku:sku.name}' -o json
az resource list --subscription DTETI-LabIT -g Resource_Group_7-9 \
  --query "[?tags.owner=='533373' || contains(name,'533373')].{Name:name,Type:type,Group:resourceGroup}" -o table
```

Nama/tag hanya petunjuk kepemilikan. Jika AKS ditemukan dan kepemilikannya terverifikasi, periksa node resource group yang dikembalikan sebelum mengatribusikan public IP, load balancer atau disk ke praktikum sendiri. Minta persetujuan eksplisit untuk daftar ID resource sebelum menghentikan atau menghapusnya. Shared resource group dikelola bersama.

## 3. Provisioning VM

Template `azure-vm.bicep` menetapkan satu VM, satu OS disk Standard SSD LRS 32 GiB, satu Standard Public IP, dan satu NSG. Aturan NSG membuka TCP 80 untuk demo dan TCP 22 untuk satu IPv4 publik operator. Administrator memakai SSH public key.

Skrip `azure-vm.sh` punya mode validasi dan mode apply. Gunakan IP publik operator yang aktif dalam format `/32` untuk kedua mode. Mode apply memeriksa waktu WIB sebelum memanggil Azure. Ia berhenti jika menemukan resource dengan nama VM atau prefiks yang sama. Jika deployment berhenti di tengah, periksa resource yang dibuat dan log deployment sebelum mengulangi tindakan.

```bash
bash deploy/azure-vm.sh validate '<IP_PUBLIK_OPERATOR>/32'
# Jendela khusus Kelompok 8 berlaku mulai 2 Desember 2026 WIB
bash deploy/azure-vm.sh apply '<IP_PUBLIK_OPERATOR>/32'
```

Skrip mengembalikan IP publik setelah Azure menyelesaikan provisioning. Ambil fingerprint host lewat konsol Azure sebelum membuka sesi SSH pertama, lalu lanjutkan ke pemasangan aplikasi.

## 4. Paket demo dan instalasi

Setelah branch rilis berisi `web/`, file Compose dan artefak yang dibutuhkan Dockerfile, clone atau checkout commit yang sudah disetujui pada VM. Saat branch rilis masih dipersiapkan, buat arsip lokal hanya dari file yang diperlukan dan salin melalui SSH:

```bash
COPYFILE_DISABLE=1 tar -czf /tmp/kapanin-demo.tar.gz .dockerignore compose.yaml \
  deploy/Dockerfile deploy/requirements.txt deploy/nginx.conf deploy/env.example deploy/deploy-demo.sh deploy/setup-ubuntu.sh \
  scripts/smoke-demo.py web/{server.py,index.html,app.js,style.css} \
  data/store_1/products.csv outputs/main/{run_manifest.json,simulated_discount_decisions.csv,simulated_discount_policy_scorecard.csv,simulated_discount_tlearner.joblib,simulated_product_day.csv.gz}
scp /tmp/kapanin-demo.tar.gz azureuser@"$VM_IP":~/
ssh azureuser@"$VM_IP"
```

Set `VM_IP` ke IP yang sudah dikonfirmasi sebelum menjalankan SCP/SSH. Paket memuat data sintetis dan artefak joblib dari sumber proyek tepercaya. Runtime tidak membutuhkan token, Supabase, atau input persisten. File artefak ikut tersimpan pada layer image di OS disk.

Di Ubuntu, pasang Docker Engine dan Compose dari [repo APT resmi Docker](https://docs.docker.com/engine/install/ubuntu/), lalu periksa versinya.

```bash
mkdir -p ~/kapanin
tar -xzf ~/kapanin-demo.tar.gz -C ~/kapanin
cd ~/kapanin
sudo bash deploy/setup-ubuntu.sh
cp deploy/env.example deploy/demo.env
```

Untuk verifikasi lokal, jalankan `sudo bash deploy/deploy-demo.sh deploy/demo.env` dengan konfigurasi contoh. Untuk rilis publik yang sudah disetujui, ubah `KAPANIN_HTTP_BIND` ke `0.0.0.0` dan `KAPANIN_HTTP_PORT` ke `80`. Set `KAPANIN_IMAGE_TAG` ke commit sumber atau identitas rilis unik. HTTP hanya untuk data sintetis tanpa login. Jika grup memakai domain dan sertifikat, siapkan terminasi TLS di NGINX dan uji 443 sebelum menautkan HTTPS.

```bash
sudo bash deploy/deploy-demo.sh deploy/demo.env --public
sudo docker compose --env-file deploy/demo.env images
sudo docker stats --no-stream
free -h
df -h /
sudo docker system df
```

Skrip memeriksa binding dan port dari konfigurasi efektif Compose, membangun image, menunggu startup, dan menjalankan smoke test melalui NGINX. Mode default mewajibkan loopback. Jalankan mode publik pada VM yang sesuai dalam jendela yang disetujui untuk kelompok.

## 5. Verifikasi akhir dan penutupan

Endpoint yang lolos pengujian pada 2 Desember 2026 adalah [Demo Kapanin di Azure DTETI](http://20.235.107.143/). Hasil aktual tercatat di [audit rilis](../docs/final-project.md#9-rilis-azure-dteti-labit).

1. Dari perangkat di luar VM jalankan `python3 scripts/smoke-demo.py "http://$VM_IP"`. Uji dashboard, detail produk dan ubah stok menjadi nol.
2. Cek DevTools. Request `/api/recommend` harus menuju origin VM. HTTP 502 diperiksa melalui `sudo docker compose logs --tail=100 app proxy` dan status health. Jika gambar lama berjalan, cocokkan ID image yang ada pada container dengan hasil build. Jika port tidak terbuka, cek binding, NSG, dan IP tujuan.
3. Simpan URL, hasil smoke dan pemakaian RAM/disk ke catatan rilis. Perbarui link GitHub Pages setelah lulus dan rilis repo disetujui.
4. Setelah penilaian, operator dapat menghentikan container melalui `sudo docker compose --env-file deploy/demo.env stop`. Ikuti prosedur shutdown asisten. Jika diminta deallocate VM, konfirmasi ID VM dan resource group sebelum menjalankannya. Disk dan IP bisa tetap memakan biaya setelah deallocation. Penghapusan memerlukan persetujuan terpisah.

Jika waktu Azure tidak tersedia, gunakan host yang sudah dimiliki dan diizinkan dengan endpoint publik, atau pilih VM lain setelah memeriksa eligibility, kuota, biaya dan kemampuan remote untuk akun terkait. Cadangan loopback cocok untuk presentasi jika koneksi terganggu, tetapi syarat IaaS tetap memerlukan endpoint remote yang bisa diakses.
