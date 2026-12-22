# Tabungan Jalan-Jalan November: Panduan Pasang

Gratis: Google Sheets (data), Google Drive (foto nota), Apps Script (server), GitHub Pages (halaman web).
Waktu pasang pertama kira-kira 20 sampai 30 menit. Kerjakan dari laptop/PC.

## 0. Coba dulu (tanpa pasang apa pun)

1. Ekstrak ZIP.
2. Klik dua kali `admin.html`. Password contoh: `admin2027`.
3. Klik dua kali `index.html` untuk melihat halaman warga.

Selama `API_URL` di `config.js` kosong, aplikasi berjalan dalam **Mode Contoh**. Datanya hanya ada di browser itu.

## 1. Siapkan Google Sheets dan server

1. Buka https://sheets.google.com, buat spreadsheet **baru dan kosong**, beri nama `Tabungan Jalan-Jalan November`.
   Jangan pakai spreadsheet dari paket versi lama, karena susunan kolomnya berbeda.
2. Klik **Ekstensi > Apps Script**.
3. Hapus semua isi `Code.gs`, lalu tempel seluruh isi file `apps-script/Code.gs`.
4. Klik ikon roda gigi (**Project Settings**):
   - Pastikan **Time zone** = `(GMT+07:00) Jakarta`.
   - Centang **Show "appsscript.json" manifest file in editor**.
5. Kembali ke **Editor**, buka `appsscript.json`, ganti isinya dengan isi `apps-script/appsscript.json`.
6. Di `Code.gs`, isi password bendahara (minimal 8 karakter):
   ```js
   PASSWORD_AWAL: "isi-password-anda-di-sini",
   ```
7. Klik **Simpan**, pilih fungsi **`setupAwal`** di bagian atas, klik **Run**.
8. Google meminta izin: **Review permissions** > pilih akun Anda > **Advanced** > **Go to ... (unsafe)** > **Allow**.
   Peringatan itu muncul karena skrip buatan sendiri tidak diverifikasi Google. Izin yang diminta: Sheets dan Drive.
9. Setelah log menampilkan "Setup selesai", **kosongkan lagi** password (`PASSWORD_AWAL: "",`) lalu **Simpan**.

## 2. Terbitkan server (Web App)

1. Klik **Deploy > New deployment**.
2. Klik ikon roda gigi, pilih **Web app**.
3. **Execute as: Me**. **Who has access: Anyone**.
4. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).
5. Tes: buka URL itu di browser. Harus muncul tulisan yang diawali `{"ok":true`.

## 3. Isi config.js

Buka `config.js` dengan Notepad, lalu isi dua baris ini:

```js
API_URL: "https://script.google.com/macros/s/XXXXXXXX/exec",
PUBLIC_URL: "https://NAMAUSER.github.io/tabungan/",
```

Ganti `NAMAUSER` dengan nama akun GitHub Anda. Simpan.

## 4. Unggah ke GitHub Pages

1. Buat akun di https://github.com (gratis).
2. Klik **+ > New repository**. Nama: `tabungan`. Pilih **Public**. Klik **Create repository**.
3. Klik **uploading an existing file**.
4. Buka folder `tabungan-jalan-november`, pilih **semua isinya** (termasuk folder `assets` dan `apps-script`), seret ke halaman GitHub.
   Penting: `index.html` harus berada di halaman utama repository, bukan di dalam subfolder.
5. Klik **Commit changes**.
6. Buka **Settings > Pages**. **Source: Deploy from a branch**, **Branch: main**, folder **/(root)**, klik **Save**.
7. Tunggu 1 sampai 3 menit. Alamat Anda:
   - Warga: `https://NAMAUSER.github.io/tabungan/`
   - Bendahara: `https://NAMAUSER.github.io/tabungan/admin.html`

Repository publik berarti siapa pun bisa melihat kode dan alamat server. Password tidak ada di dalamnya.

## 5. Pengaturan pertama (dari HP bendahara)

1. Buka alamat bendahara di Chrome (Android) atau Safari (iPhone).
2. **Pasang di layar utama dulu**:
   - Android: menu titik tiga > **Tambahkan ke layar utama**.
   - iPhone: tombol Bagikan > **Tambah ke Layar Utama**.
3. Buka dari ikon yang baru, lalu masuk dengan password. (Di iPhone, ikon layar utama menyimpan data terpisah dari Safari, jadi selalu pakai ikonnya.)
4. **Lainnya > Info Kegiatan**: isi nama bendahara, ketua, target dana, dan **Kode warga** (disarankan, contoh `rt04jalan`).
5. **Lainnya > Daftar Warga**: tambahkan semua rumah.
6. **Lainnya > Rencana Biaya**: sesuaikan pos dan angkanya.
7. **Lainnya > Kunci Dan Password**: aktifkan sidik jari.
8. **Lainnya > Laporan Untuk Warga**: kirim teks ke grup WhatsApp. Link di dalamnya sudah menyertakan kode warga.

## 6. Uji sebelum dipakai keliling

- [ ] Catat setoran Rp1.000 untuk satu rumah, lalu cek muncul di Google Sheets tab `Pemasukan`.
- [ ] Buka halaman warga di HP lain, nama dan jumlahnya harus sama.
- [ ] Nyalakan mode pesawat, catat satu setoran, pastikan tertulis "1 Belum Terkirim".
- [ ] Matikan mode pesawat, tunggu sampai "Semua Terkirim".
- [ ] Catat satu pengeluaran dengan foto nota, lalu buka fotonya di halaman warga.
- [ ] Hapus semua catatan percobaan lewat menu **Riwayat > Ubah**.

## Kebiasaan yang disarankan

- Masuk ke aplikasi saat masih ada sinyal, sebelum mulai keliling.
- Selesai keliling, pastikan tertulis **Semua Terkirim**.
- Selama ada catatan yang belum terkirim, **jangan hapus data browser** atau mencopot ikon aplikasi.
- Cocokkan uang fisik dengan **Lainnya > Uang Kas Yang Harus Ada**.
- Pakai satu HP untuk mencatat. Kalau dua HP mengubah catatan yang sama, yang terkirim terakhir yang berlaku.

## Kalau ada masalah

| Gejala | Solusi |
|---|---|
| URL `/exec` minta login Google | Ulangi Deploy dengan **Who has access: Anyone** |
| Halaman masih bertuliskan CONTOH | `API_URL` di `config.js` belum terisi atau belum diunggah |
| Perubahan file tidak muncul | Naikkan `CACHE` di `sw.js` (misalnya `jjn-v2-2`), unggah, lalu buka ulang dua kali |
| Lupa password | Isi `PASSWORD_AWAL`, jalankan `resetPassword`, kosongkan lagi |
| "Terlalu banyak salah password" | Tunggu 5 menit. HP dengan sidik jari aktif tetap bisa masuk |

**Mengubah `Code.gs` di kemudian hari:** Deploy > **Manage deployments** > ikon pensil > **Version: New version** > Deploy. Alamat `/exec` tetap sama. Jangan buat "New deployment".

## Catatan keamanan (mohon dibaca)

- **Kode warga** mencegah orang iseng melihat data. Ini bukan pengamanan tingkat tinggi, siapa pun yang menerima link bisa membukanya.
- Tanpa kode warga, siapa pun yang punya alamatnya bisa melihat nama, nomor rumah, dan jumlah setoran.
- Foto nota bisa dibuka oleh siapa pun yang memegang link fotonya. Jangan foto dokumen berisi data pribadi.
- Sidik jari adalah kunci di HP tersebut. Kalau HP hilang, buka dari perangkat lain: **Kunci Dan Password > Cabut**, lalu ganti password.
- Gunakan password yang panjang dan tidak dipakai di tempat lain.
