/**
 * Backend Tabungan Jalan-Jalan November (Google Apps Script)
 * Ikuti PANDUAN.md. Ringkasnya: isi PASSWORD_AWAL, jalankan setupAwal, lalu Deploy.
 */
const CONFIG = {
  PASSWORD_AWAL: "", // WAJIB diisi (minimal 8 karakter) sebelum setupAwal, lalu kosongkan lagi
  FOLDER_NOTA: "Nota Jalan-Jalan November",
  SESI_DETIK: 21600,
  PERANGKAT_HARI: 90,
  MAKS_GAGAL: 5,
  KUNCI_DETIK: 300,
  PUTARAN_HASH: 600
};

const TABEL = {
  warga: { sheet: "Warga", cols: ["id", "no_rumah", "nama", "status", "diubah_pada"] },
  pemasukan: { sheet: "Pemasukan", cols: ["id", "jenis", "id_warga", "sumber", "minggu", "tanggal", "nominal", "catatan", "diubah_pada"] },
  anggaran: { sheet: "Anggaran", cols: ["id", "kategori", "label", "pagu"] },
  pengeluaran: { sheet: "Pengeluaran", cols: ["id", "tanggal", "kategori", "uraian", "nominal", "catatan", "link_nota", "open_nota", "diubah_pada"] }
};
const ANGKA = ["nominal", "pagu"];
const KUNCI_PENGATURAN = ["judul_proyek", "subjudul", "target_dana", "nama_bendahara", "nama_ketua", "no_wa_bendahara", "catatan_panitia", "kode_warga", "diperbarui"];

/* ===== SETUP (jalankan manual) ===== */
function setupAwal() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("Buka skrip ini dari Google Sheets: Ekstensi > Apps Script.");
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("PASS_HASH")) simpanPassword_(cekPasswordAwal_());

  Object.keys(TABEL).forEach(function (k) { buatSheet_(ss, TABEL[k].sheet, TABEL[k].cols); });
  if (!ss.getSheetByName("Pengaturan")) {
    buatSheet_(ss, "Pengaturan", ["kunci", "nilai"]);
    props.setProperty("SPREADSHEET_ID", ss.getId());
    simpanPengaturan_({
      judul_proyek: "Jalan-Jalan November",
      subjudul: "RT 04 / RW 07 · Berangkat November 2027",
      target_dana: 8000000,
      nama_bendahara: "Bendahara",
      nama_ketua: "Ketua Panitia",
      catatan_panitia: "Iuran diserahkan tunai langsung kepada bendahara."
    });
    [["A01", "Transportasi", "Bus", 3200000], ["A02", "Penginapan", "Villa", 2500000],
     ["A03", "Makan & Snack", "Makan & Snack", 1500000], ["A04", "Tiket & Perlengkapan", "Tiket & Perlengkapan", 800000]]
      .forEach(function (r) { tulis_("anggaran", { id: r[0], kategori: r[1], label: r[2], pagu: r[3] }); });
  }
  props.setProperty("SPREADSHEET_ID", ss.getId());
  folderNota_();
  Logger.log("Setup selesai. Sekarang kosongkan PASSWORD_AWAL, simpan, lalu Deploy.");
}

/** Lupa password: isi PASSWORD_AWAL lalu jalankan fungsi ini. */
function resetPassword() {
  simpanPassword_(cekPasswordAwal_());
  Logger.log("Password diganti dan semua perangkat dikeluarkan.");
}

function cekPasswordAwal_() {
  const pw = String(CONFIG.PASSWORD_AWAL || "");
  if (pw.length < 8) throw new Error("Isi PASSWORD_AWAL minimal 8 karakter, simpan, lalu jalankan lagi.");
  return pw;
}

function simpanPassword_(pw) {
  const props = PropertiesService.getScriptProperties();
  const salt = acak_();
  props.setProperty("PASS_SALT", salt);
  props.setProperty("PASS_HASH", hashPassword_(pw, salt));
  props.setProperty("PERANGKAT", "[]");
  props.setProperty("EPOCH", String(Date.now()));
}

/* ===== HTTP ===== */
function doGet(e) {
  try {
    const data = bacaSemua_();
    const kode = String(data.pengaturan.kode_warga || "").trim();
    const k = String((e && e.parameter && e.parameter.k) || "").trim();
    if (kode && k !== kode) return json_({ ok: false, code: "KODE", error: "Masukkan kode warga." });
    delete data.pengaturan.kode_warga;
    return json_({ ok: true, data: data });
  } catch (err) {
    return json_({ ok: false, error: "Data belum bisa dibaca." });
  }
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const p = req.payload || {};
    const token = String(req.token || "");
    switch (String(req.action || "")) {
      case "auth_login": return json_(denganKunci_(function () { return masukPassword_(p); }));
      case "auth_device": return json_(denganKunci_(function () { return masukPerangkat_(p); }));
    }
    wajibSesi_(token);
    switch (String(req.action)) {
      case "auth_logout":
        CacheService.getScriptCache().remove("s_" + token);
        return json_({ ok: true });
      case "admin_get": return json_(jawabanAdmin_());
      case "sync": return json_(denganKunci_(function () { return sinkron_(p.ops || []); }));
      case "device_register": return json_(denganKunci_(function () { return daftarPerangkat_(p); }));
      case "device_revoke": return json_(denganKunci_(function () {
        const sisa = perangkat_().filter(function (d) { return d.id !== p.id; });
        simpanPerangkat_(sisa);
        return { ok: true, devices: publikPerangkat_(sisa) };
      }));
      case "password_change": return json_(denganKunci_(function () {
        if (!cocokPassword_(String(p.lama || ""))) throw new Error("Password lama salah.");
        if (String(p.baru || "").length < 8) throw new Error("Password baru minimal 8 karakter.");
        simpanPassword_(String(p.baru));
        return { ok: true };
      }));
    }
    throw new Error("Aksi tidak dikenali.");
  } catch (err) {
    return json_({ ok: false, code: err.code || "ERROR", error: String(err.message || err) });
  }
}

function denganKunci_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error("Server sedang sibuk, coba lagi.");
  try { return fn(); } finally { lock.releaseLock(); }
}

function jawabanAdmin_() {
  const folderId = PropertiesService.getScriptProperties().getProperty("FOLDER_ID");
  return {
    ok: true,
    data: bacaSemua_(),
    meta: {
      sheetUrl: ss_().getUrl(),
      folderUrl: folderId ? "https://drive.google.com/drive/folders/" + folderId : "",
      devices: publikPerangkat_(perangkat_())
    }
  };
}

/* ===== SINKRONISASI (aman dikirim ulang: ID sama tidak jadi dobel) ===== */
function sinkron_(ops) {
  const ditolak = [];
  ops.slice(0, 20).forEach(function (op) {
    try { terapkan_(op); } catch (err) { ditolak.push({ opId: op.opId, error: String(err.message || err) }); }
  });
  if (ops.length) {
    const s = bacaPengaturan_();
    s.diperbarui = tanggalIndo_(new Date());
    simpanPengaturan_(s);
  }
  const out = jawabanAdmin_();
  out.ditolak = ditolak;
  return out;
}

function terapkan_(op) {
  if (op.op === "settings") {
    const s = bacaPengaturan_();
    KUNCI_PENGATURAN.forEach(function (k) { if (op.row && op.row[k] !== undefined) s[k] = op.row[k]; });
    simpanPengaturan_(s);
    return;
  }
  const t = TABEL[op.table];
  if (!t) throw new Error("Tabel tidak dikenali.");
  if (op.op === "put") {
    const row = salin_(op.row || {});
    if (!/^[A-Za-z0-9_-]{2,40}$/.test(String(row.id))) throw new Error("ID tidak valid.");
    if (op.table === "pemasukan" || op.table === "pengeluaran") {
      if (!(Number(row.nominal) > 0)) throw new Error("Nominal harus lebih dari 0.");
    }
    if (op.table === "pengeluaran" && !row.foto && /^data:/.test(row.link_nota || "")) {
      // Diubah sebelum HP menerima alamat Drive: pertahankan foto yang sudah terunggah.
      const lamaK = baca_("pengeluaran").filter(function (k) { return k.id === row.id; })[0] || {};
      row.link_nota = lamaK.link_nota;
      row.open_nota = lamaK.open_nota;
    }
    if (op.table === "pengeluaran" && row.foto) {
      const u = unggahNota_(row.foto, "nota-" + row.id + "-" + String(op.opId).replace(/\W/g, "") + ".jpg");
      row.link_nota = u.thumb;
      row.open_nota = u.open;
    }
    if (op.table === "anggaran") {
      const lama = baca_("anggaran").filter(function (a) { return a.id === row.id; })[0];
      if (lama && lama.kategori !== row.kategori) gantiKategori_(lama.kategori, row.kategori);
    }
    tulis_(op.table, row);
  } else if (op.op === "del") {
    const ada = baca_(op.table).filter(function (r) { return r.id === op.id; })[0];
    if (!ada) return;
    if (op.table === "warga" && baca_("pemasukan").some(function (i) { return i.id_warga === op.id; })) {
      ada.status = "Nonaktif"; // riwayat uang tidak boleh hilang
      tulis_("warga", ada);
      return;
    }
    if (op.table === "anggaran") gantiKategori_(ada.kategori, "Lainnya");
    hapus_(op.table, op.id);
  } else {
    throw new Error("Operasi tidak dikenali.");
  }
}

function gantiKategori_(dari, ke) {
  baca_("pengeluaran").forEach(function (k) {
    if (k.kategori === dari) { k.kategori = ke; tulis_("pengeluaran", k); }
  });
}

/* ===== MASUK & KEAMANAN ===== */
function masukPassword_(p) {
  const cache = CacheService.getScriptCache();
  const gagal = Number(cache.get("gagal") || 0);
  if (gagal >= CONFIG.MAKS_GAGAL) throw new Error("Terlalu banyak salah password. Tunggu 5 menit.");
  if (!cocokPassword_(String(p.password || ""))) {
    cache.put("gagal", String(gagal + 1), CONFIG.KUNCI_DETIK);
    throw new Error("Password salah.");
  }
  cache.remove("gagal");
  return buatSesi_();
}

// Perangkat terdaftar memakai token acak panjang, jadi tidak ikut terkunci oleh salah password orang lain.
function masukPerangkat_(p) {
  const list = perangkat_();
  const d = list.filter(function (x) { return x.id === p.id; })[0];
  const batas = Date.now() - CONFIG.PERANGKAT_HARI * 86400000;
  if (!d || d.hash !== sha_(String(p.token || "")) || d.terakhir < batas) {
    const e = new Error("Perangkat ini perlu masuk ulang dengan password.");
    e.code = "PERANGKAT";
    throw e;
  }
  d.terakhir = Date.now();
  simpanPerangkat_(list);
  return buatSesi_();
}

function daftarPerangkat_(p) {
  const list = perangkat_();
  const id = "D" + acak_().slice(0, 10);
  const token = acak_() + acak_();
  list.push({ id: id, hash: sha_(token), label: String(p.label || "HP").slice(0, 40), terakhir: Date.now() });
  while (list.length > 10) list.shift();
  simpanPerangkat_(list);
  return { ok: true, id: id, deviceToken: token, devices: publikPerangkat_(list) };
}

function perangkat_() {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty("PERANGKAT") || "[]");
}
function simpanPerangkat_(list) {
  PropertiesService.getScriptProperties().setProperty("PERANGKAT", JSON.stringify(list));
}
function publikPerangkat_(list) {
  return list.map(function (d) { return { id: d.id, label: d.label, terakhir: d.terakhir }; });
}

function buatSesi_() {
  const token = acak_() + acak_();
  const epoch = PropertiesService.getScriptProperties().getProperty("EPOCH") || "0";
  CacheService.getScriptCache().put("s_" + token, epoch, CONFIG.SESI_DETIK);
  return { ok: true, token: token };
}

function wajibSesi_(token) {
  const v = token ? CacheService.getScriptCache().get("s_" + token) : null;
  if (v === null || v !== PropertiesService.getScriptProperties().getProperty("EPOCH")) {
    const e = new Error("Sesi berakhir, silakan masuk lagi.");
    e.code = "UNAUTHORIZED";
    throw e;
  }
}

function cocokPassword_(pw) {
  const props = PropertiesService.getScriptProperties();
  return hashPassword_(pw, props.getProperty("PASS_SALT")) === props.getProperty("PASS_HASH");
}
function hashPassword_(pw, salt) {
  let v = salt + "::" + pw;
  for (let i = 0; i < CONFIG.PUTARAN_HASH; i++) v = sha_(v);
  return v;
}
function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ((b + 256) % 256).toString(16).padStart(2, "0"); }).join("");
}
function acak_() { return Utilities.getUuid().replace(/-/g, ""); }

/* ===== SHEETS ===== */
function ss_() {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID"));
}

function buatSheet_(ss, name, cols) {
  if (ss.getSheetByName(name)) return;
  const sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight("bold");
  sh.setFrozenRows(1);
}

// Semua teks disimpan sebagai "teks polos" agar Sheets tidak mengubah tanggal atau menghapus angka 0.
function isiBaris_(sh, nomor, cols, values) {
  const r = sh.getRange(nomor, 1, 1, cols.length);
  r.setNumberFormats([cols.map(function (c) { return ANGKA.indexOf(c) >= 0 ? "0" : "@"; })]);
  r.setValues([values]);
}

function aman_(v) {
  const s = String(v === undefined || v === null ? "" : v).slice(0, 500);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function nilai_(v) {
  if (Object.prototype.toString.call(v) === "[object Date]") return Utilities.formatDate(v, "Asia/Jakarta", "yyyy-MM-dd");
  return String(v);
}

function baca_(table) {
  const t = TABEL[table];
  const vals = ss_().getSheetByName(t.sheet).getDataRange().getValues();
  const head = vals[0];
  return vals.slice(1).filter(function (r) { return r[0] !== ""; }).map(function (r) {
    const o = {};
    t.cols.forEach(function (c) {
      const v = r[head.indexOf(c)];
      o[c] = ANGKA.indexOf(c) >= 0 ? Number(v || 0) : nilai_(v === undefined ? "" : v);
    });
    return o;
  });
}

function cariBaris_(sh, id) {
  const vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]) === String(id)) return i + 1;
  return 0;
}

function tulis_(table, row) {
  const t = TABEL[table];
  const sh = ss_().getSheetByName(t.sheet);
  const values = t.cols.map(function (c) {
    if (c === "diubah_pada") return new Date().toISOString();
    if (ANGKA.indexOf(c) >= 0) return Number(row[c] || 0);
    if (c === "link_nota" || c === "open_nota") {
      return /^https:\/\/drive\.google\.com\//.test(row[c] || "") ? row[c] : "";
    }
    return aman_(row[c]);
  });
  isiBaris_(sh, cariBaris_(sh, row.id) || sh.getLastRow() + 1, t.cols, values);
}

function hapus_(table, id) {
  const sh = ss_().getSheetByName(TABEL[table].sheet);
  const n = cariBaris_(sh, id);
  if (n) sh.deleteRow(n);
}

function bacaPengaturan_() {
  const out = {};
  ss_().getSheetByName("Pengaturan").getDataRange().getValues().slice(1).forEach(function (r) {
    if (r[0]) out[r[0]] = r[0] === "target_dana" ? Number(r[1] || 0) : nilai_(r[1]);
  });
  return out;
}

function simpanPengaturan_(obj) {
  const sh = ss_().getSheetByName("Pengaturan");
  KUNCI_PENGATURAN.forEach(function (k, i) {
    const range = sh.getRange(i + 2, 1, 1, 2);
    range.setNumberFormats([["@", "@"]]);
    range.setValues([[k, aman_(obj[k])]]);
  });
}

function bacaSemua_() {
  return {
    pengaturan: bacaPengaturan_(),
    warga: baca_("warga"),
    pemasukan: baca_("pemasukan"),
    anggaran: baca_("anggaran"),
    pengeluaran: baca_("pengeluaran")
  };
}

/* ===== FOTO NOTA ===== */
function folderNota_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("FOLDER_ID");
  if (id) return DriveApp.getFolderById(id);
  const folder = DriveApp.createFolder(CONFIG.FOLDER_NOTA);
  props.setProperty("FOLDER_ID", folder.getId());
  return folder;
}

function unggahNota_(dataUrl, nama) {
  const m = String(dataUrl).match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new Error("Foto nota tidak valid.");
  const folder = folderNota_();
  const ada = folder.getFilesByName(nama);
  const file = ada.hasNext() ? ada.next() : folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[1]), "image/jpeg", nama));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const id = file.getId();
  return { thumb: "https://drive.google.com/thumbnail?id=" + id + "&sz=w1200", open: "https://drive.google.com/file/d/" + id + "/view" };
}

/* ===== UTIL ===== */
function salin_(o) { return JSON.parse(JSON.stringify(o)); }
function tanggalIndo_(d) {
  const b = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const p = Utilities.formatDate(d, "Asia/Jakarta", "yyyy-MM-dd").split("-");
  return Number(p[2]) + " " + b[Number(p[1]) - 1] + " " + p[0];
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
