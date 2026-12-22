/* Logika bersama halaman warga dan admin */
(function () {
  "use strict";
  const CFG = window.APP_CONFIG || {};
  const LIVE = /^https?:\/\//.test(String(CFG.API_URL || "").trim());
  const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

  const rupiah = n => (n < 0 ? "-" : "") + "Rp" + Math.abs(Math.round(Number(n) || 0)).toLocaleString("id-ID");
  const short = n => n >= 1e6 ? String(+(n / 1e6).toFixed(1)).replace(".", ",") + "jt" : n >= 1000 ? Math.round(n / 1000) + "rb" : String(n || 0);
  const digits = s => Number(String(s || "").replace(/\D/g, "").slice(0, 10)) || 0;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const todayIso = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const tgl = iso => { const p = String(iso || "").slice(0, 10).split("-"); return p.length === 3 ? Number(p[2]) + " " + BLN[p[1] - 1] + " " + p[0] : "-"; };
  const hariIni = () => { const d = new Date(); return HARI[d.getDay()] + ", " + d.getDate() + " " + BLN[d.getMonth()]; };
  const mingguKe = iso => Math.min(5, Math.ceil(Number(String(iso).slice(8, 10)) / 7)) || 1;
  const labelMinggu = iso => "M" + mingguKe(iso) + " · " + BLN[Number(String(iso).slice(5, 7)) - 1] + " " + String(iso).slice(0, 4);
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const waNomor = raw => { const d = String(raw || "").replace(/\D/g, ""); return !d ? "" : d[0] === "0" ? "62" + d.slice(1) : d[0] === "8" ? "62" + d : d; };
  const byRumah = (a, b) => String(a.no_rumah).localeCompare(String(b.no_rumah), "id", { numeric: true });
  const terbaru = (a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || String(b.id).localeCompare(String(a.id));

  function kosong() {
    return { pengaturan: { judul_proyek: "Jalan-Jalan November", subjudul: "", target_dana: 0 }, warga: [], pemasukan: [], anggaran: [], pengeluaran: [] };
  }

  function contoh() {
    const nama = ["Bp. Hendra Wijaya", "Ibu Rina Kartika", "Bp. Dedi Pratama", "Ibu Sari Wulandari", "Bp. Arif Nugroho", "Ibu Maya Santoso", "Bp. Wahyu Hidayat", "Ibu Dewi Lestari"];
    const d = kosong();
    d.pengaturan = { judul_proyek: "Jalan-Jalan November", subjudul: "RT 04 / RW 07 · Berangkat November 2027", target_dana: 8000000, nama_bendahara: "Bp. Rudi H.", nama_ketua: "Bp. Agus Salim", no_wa_bendahara: "6281234567890", catatan_panitia: "Iuran diserahkan tunai langsung kepada bendahara.", diperbarui: tgl(todayIso()) };
    d.warga = nama.map((n, i) => ({ id: "W0" + (i + 1), no_rumah: (i < 4 ? "A1/0" + (i + 1) : "B1/0" + (i - 3)), nama: n, status: "Aktif" }));
    const t = todayIso();
    const lalu = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
    [[0, 450000, 14], [0, 150000, 0], [1, 350000, 9], [2, 450000, 8], [3, 300000, 10], [3, 100000, 0], [4, 500000, 12], [4, 250000, 0], [5, 500000, 11], [6, 250000, 9]].forEach((r, i) => {
      const tanggal = r[2] ? lalu(r[2]) : t;
      d.pemasukan.push({ id: "I" + (100 + i), jenis: "iuran", id_warga: d.warga[r[0]].id, sumber: "", minggu: labelMinggu(tanggal), tanggal, nominal: r[1], catatan: "" });
    });
    d.pemasukan.push({ id: "T100", jenis: "tambahan", id_warga: "", sumber: "Donasi konsumsi", minggu: "", tanggal: lalu(7), nominal: 550000, catatan: "Dari warga Blok A" });
    d.anggaran = [["A01", "Transportasi", "Bus", 3200000], ["A02", "Penginapan", "Villa", 2500000], ["A03", "Makan & Snack", "Makan & Snack", 1500000], ["A04", "Tiket & Perlengkapan", "Tiket & Perlengkapan", 800000]].map(a => ({ id: a[0], kategori: a[1], label: a[2], pagu: a[3] }));
    d.pengeluaran = [["K01", 12, "Transportasi", "DP sewa bus", 1000000], ["K02", 9, "Penginapan", "DP villa 2 malam", 800000], ["K03", 6, "Makan & Snack", "Snack rapat warga", 120000], ["K04", 3, "Tiket & Perlengkapan", "Cetak spanduk dan kartu", 150000]].map(k => ({ id: k[0], tanggal: lalu(k[1]), kategori: k[2], uraian: k[3], nominal: k[4], catatan: "", link_nota: "", open_nota: "" }));
    return d;
  }

  function rapikan(raw) {
    const d = kosong();
    if (raw) {
      Object.assign(d.pengaturan, raw.pengaturan);
      ["warga", "pemasukan", "anggaran", "pengeluaran"].forEach(k => { if (Array.isArray(raw[k])) d[k] = raw[k]; });
    }
    return d;
  }

  /* Terapkan perubahan yang belum terkirim di atas data server (aturan sama dengan Code.gs) */
  function terapkan(data, op) {
    if (op.op === "settings") { Object.assign(data.pengaturan, op.row); return data; }
    const list = data[op.table];
    const id = op.op === "put" ? op.row.id : op.id;
    const i = list.findIndex(r => r.id === id);
    const gantiKategori = (a, b) => data.pengeluaran.forEach(k => { if (k.kategori === a) k.kategori = b; });
    if (op.op === "put") {
      const row = Object.assign({}, op.row);
      if (row.foto) { row.link_nota = row.foto; row.open_nota = ""; delete row.foto; }
      if (op.table === "anggaran" && i >= 0 && list[i].kategori !== row.kategori) gantiKategori(list[i].kategori, row.kategori);
      if (i >= 0) list[i] = row; else list.push(row);
    } else if (i >= 0) {
      if (op.table === "warga" && data.pemasukan.some(p => p.id_warga === id)) list[i] = Object.assign({}, list[i], { status: "Nonaktif" });
      else { if (op.table === "anggaran") gantiKategori(list[i].kategori, "Lainnya"); list.splice(i, 1); }
    }
    return data;
  }

  function hitung(data) {
    const jml = a => a.reduce((s, r) => s + (Number(r.nominal) || 0), 0);
    const pemasukan = data.pemasukan, pengeluaran = data.pengeluaran;
    const sumByWarga = {}, weekByWarga = {}, countByWarga = {};
    const mg = labelMinggu(todayIso());
    pemasukan.forEach(i => {
      if (i.jenis !== "iuran") return;
      sumByWarga[i.id_warga] = (sumByWarga[i.id_warga] || 0) + Number(i.nominal);
      countByWarga[i.id_warga] = (countByWarga[i.id_warga] || 0) + 1;
      if (i.minggu === mg) weekByWarga[i.id_warga] = (weekByWarga[i.id_warga] || 0) + Number(i.nominal);
    });
    const wargaAktif = data.warga.filter(w => w.status !== "Nonaktif").sort(byRumah);
    // Warga nonaktif yang pernah setor tetap tampil, supaya total selalu cocok dengan daftar.
    const wargaLaporan = data.warga.filter(w => w.status !== "Nonaktif" || sumByWarga[w.id]).sort(byRumah);
    const totalMasuk = jml(pemasukan), totalKeluar = jml(pengeluaran);
    const target = Number(data.pengaturan.target_dana) || 0;
    const pakai = {};
    pengeluaran.forEach(k => { pakai[k.kategori] = (pakai[k.kategori] || 0) + Number(k.nominal); });
    const dikenal = data.anggaran.map(a => a.kategori);
    const anggaran = data.anggaran.map(a => ({ label: a.label || a.kategori, pagu: Number(a.pagu) || 0, pakai: pakai[a.kategori] || 0 }));
    const lain = Object.keys(pakai).filter(k => !dikenal.includes(k)).reduce((s, k) => s + pakai[k], 0);
    if (lain) anggaran.push({ label: "Lainnya", pagu: 0, pakai: lain });
    return {
      pemasukan, pengeluaran, sumByWarga, weekByWarga, countByWarga, wargaAktif, wargaLaporan, anggaran,
      totalMasuk, totalKeluar, saldo: totalMasuk - totalKeluar, target,
      pct: target ? Math.round(totalMasuk / target * 100) : 0, sisa: Math.max(target - totalMasuk, 0),
      subtotalIuran: jml(pemasukan.filter(i => i.jenis === "iuran")),
      subtotalTambahan: jml(pemasukan.filter(i => i.jenis !== "iuran")),
      sudah: wargaAktif.filter(w => weekByWarga[w.id]).length,
      penyetorAktifCount: wargaAktif.filter(w => sumByWarga[w.id]).length,
      mingguIni: wargaLaporan.reduce((s, w) => s + (weekByWarga[w.id] || 0), 0)
    };
  }

  async function api(action, payload, token) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 45000);
    let json;
    try {
      const res = await fetch(CFG.API_URL, { method: "POST", redirect: "follow", signal: ctl.signal, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, payload: payload || {}, token: token || "" }) });
      json = await res.json();
    } catch (e) {
      throw Object.assign(new Error("Tidak ada sambungan internet."), { code: "OFFLINE" });
    } finally { clearTimeout(timer); }
    if (!json.ok) throw Object.assign(new Error(json.error || "Ditolak server."), { code: json.code });
    return json;
  }

  const simpan = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const ambil = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };

  function ringkasanWA(data, link) {
    const p = data.pengaturan, m = hitung(data);
    return ["*" + p.judul_proyek + "*", "Update: " + (p.diperbarui || tgl(todayIso())), "",
      "Uang tabungan sekarang: *" + rupiah(m.saldo) + "*", "Uang masuk: " + rupiah(m.totalMasuk), "Uang keluar: " + rupiah(m.totalKeluar),
      "Terkumpul " + m.pct + "% dari target " + rupiah(m.target),
      "Minggu ini " + m.sudah + " dari " + m.wargaAktif.length + " rumah sudah setor.", "",
      link ? "Lihat rincian: " + link : ""].join("\n").trim();
  }

  function tautanWarga(data) {
    let u = String(CFG.PUBLIC_URL || "").trim();
    if (!u) return "";
    const kode = data.pengaturan.kode_warga;
    return kode ? u + (u.includes("?") ? "&" : "?") + "k=" + encodeURIComponent(kode) : u;
  }

  let toastTimer;
  function toast(msg) {
    let el = document.getElementById("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(() => {});

  window.JJN = { CFG, LIVE, rupiah, short, rupiahShort: short, digits, esc, todayIso, tgl, tglIndo: tgl, hariIni, mingguKe, labelMinggu, uid, waNomor, byRumah, terbaru, kosong, contoh, rapikan, terapkan, hitung, computeMetrics: hitung, api, simpan, ambil, ringkasanWA, tautanWarga, toast };
})();
