/* Halaman warga: hanya membaca, dibuat untuk semua umur */
(function () {
  "use strict";
  const J = JJN, $ = id => document.getElementById(id), app = $("app"), e = J.esc, rp = J.rupiah;
  const UKURAN = ["", "besar", "sangat-besar"];
  let data, view = "beranda", cari = "", notis = "";
  let ukuran = J.ambil("jjn2_ukuran", 0);
  let kode = new URLSearchParams(location.search).get("k") || J.ambil("jjn2_kode", "");

  const setUkuran = () => { document.documentElement.className = UKURAN[ukuran] || ""; };
  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const nav = () => `<nav class="nav">${[["beranda", "Beranda", "M3 11l9-7 9 7M6 10v10h12V10"], ["pemasukan", "Pemasukan", "M12 3v12m0 0l-5-5m5 5l5-5M4 21h16"], ["belanja", "Pengeluaran", "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"]]
    .map(n => `<button data-go="${n[0]}" ${view === n[0] || (view === "rincian" && n[0] === S.dari) ? 'aria-current="page"' : ""}>${icon(n[2])}${n[1]}</button>`).join("")}</nav>`;
  const judul = (t, sub) => `<header class="title"><h1 class="display">${t}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</header>`;

  function daftar(m) {
    const q = cari.toLowerCase();
    return m.wargaLaporan.filter(w => (w.nama + " " + w.no_rumah).toLowerCase().includes(q)).map(w => `<button class="btn menu" data-warga="${e(w.id)}"><span>${e(w.nama)}<span class="muted">Rumah ${e(w.no_rumah)}${w.status === "Nonaktif" ? " (tidak aktif)" : ""} · ${m.weekByWarga[w.id] ? "✓ Minggu ini sudah setor" : "Minggu ini belum setor"}</span></span><span class="jumlah"><small>Total Tabungan</small><b>${rp(m.sumByWarga[w.id])}</b></span></button>`).join("") || `<p class="card">Nama tidak ditemukan.</p>`;
  }

  function terbaruBayar() {
    const sudah = new Set();
    return data.pemasukan.filter(i => i.jenis === "iuran").sort(J.terbaru).filter(i => {
      if (sudah.has(i.id_warga) || !data.warga.some(w => w.id === i.id_warga)) return false;
      sudah.add(i.id_warga); return true;
    }).slice(0, 5).map(i => {
      const w = data.warga.find(x => x.id === i.id_warga);
      return `<button class="btn menu" data-warga="${e(w.id)}"><span>${e(w.nama)}<span class="muted">Rumah ${e(w.no_rumah)} · ${J.tgl(i.tanggal)}</span></span><span class="jumlah"><small>Setoran Terakhir</small><b class="in">${rp(i.nominal)}</b></span></button>`;
    }).join("") || `<p class="card">Belum ada yang setor.</p>`;
  }
  const kartu = (ke, nama, jumlah, kelas, ket) => `<button class="card stack kartu" data-go="${ke}"><span class="row"><b>${nama}</b><span aria-hidden="true">›</span></span><span class="display ${kelas}">${rp(jumlah)}</span><span class="muted">${ket}</span></button>`;

  const VIEW = {
    beranda(m) {
      const p = data.pengaturan;
      return `<header class="hero stack"><div class="row"><span class="sub">Diperbarui ${e(p.diperbarui || "-")}</span><button class="chip" data-act="ukuran">Perbesar Huruf</button></div>
      <h1 class="display" style="font-size:1.5rem">${e(p.judul_proyek)}</h1><p class="sub">${e(p.subjudul || "")}</p>
      <div><p>Uang Tabungan Kita Sekarang</p><p class="display big" style="color:var(--yellow)">${rp(m.saldo)}</p></div></header>
      <main class="pad stack">
      ${kartu("pemasukan", "Pemasukan", m.totalMasuk, "in", "Ketuk untuk melihat siapa saja")}
      ${kartu("belanja", "Pengeluaran", m.totalKeluar, "out", "Ketuk untuk melihat belanja dan nota")}
      <h2>Data Terbaru</h2>${terbaruBayar()}
      <button class="btn primary" data-go="pemasukan">Lihat Semua</button>
      <div class="card stack"><b>Sudah Terkumpul ${m.pct} Dari 100 Bagian</b><div class="bar" role="img" aria-label="Terkumpul ${m.pct} persen"><i style="width:${Math.min(m.pct, 100)}%"></i></div>
        <p>${rp(m.totalMasuk)} dari target ${rp(m.target)}</p><p><b>${m.sisa ? "Masih kurang " + rp(m.sisa) : "Target sudah tercapai!"}</b></p></div>
      ${p.catatan_panitia ? `<div class="card" style="background:var(--yellow)"><b>Pesan Panitia</b><p>${e(p.catatan_panitia)}</p></div>` : ""}
      <button class="btn line" data-pdf="ringkasan">Simpan Laporan (PDF)</button><button class="btn line" data-pdf="lengkap">Laporan Lengkap (PDF)</button></main>`;
    },
    pemasukan(m) {
      const lain = data.pemasukan.filter(i => i.jenis !== "iuran").sort(J.terbaru);
      return `${judul("Pemasukan", "Uang yang sudah masuk: " + rp(m.totalMasuk))}<main class="pad stack"><p>Ketuk nama untuk melihat catatannya.</p><input type="search" id="cari" placeholder="Ketik nama atau nomor rumah" aria-label="Ketik nama atau nomor rumah" value="${e(cari)}"><div class="stack" id="daftar">${daftar(m)}</div>
      ${lain.length ? `<h2>Pemasukan Lain</h2>${lain.map(t => `<div class="tx"><b>${e(t.sumber)}</b><span class="in">${rp(t.nominal)}</span><span class="muted">${J.tgl(t.tanggal)}</span></div>`).join("")}` : ""}</main>`;
    },
    rincian(m) {
      const w = data.warga.find(x => x.id === S.id);
      const list = data.pemasukan.filter(i => i.jenis === "iuran" && i.id_warga === w.id).sort(J.terbaru);
      return `${judul(e(w.nama), "Rumah " + e(w.no_rumah))}<main class="pad stack"><div class="card"><p>Total Tabungan</p><p class="display" style="font-size:2.3rem">${rp(m.sumByWarga[w.id])}</p><p>${list.length} kali setor</p></div>
      ${list.map(i => `<div class="tx"><b>${J.tgl(i.tanggal)}</b><span class="in">${rp(i.nominal)}</span><span class="muted">Minggu ke-${J.mingguKe(i.tanggal)}${i.catatan ? " · " + e(i.catatan) : ""}</span></div>`).join("") || `<p class="card">Belum ada setoran.</p>`}
      <button class="btn line" data-go="${S.dari}">‹ Kembali</button></main>`;
    },
    belanja(m) {
      const list = data.pengeluaran.slice().sort(J.terbaru);
      return `${judul("Pengeluaran", "Uang yang sudah dipakai: " + rp(m.totalKeluar))}<main class="pad stack">
      ${list.map(k => `<div class="card stack"><div class="row"><b>${e(k.uraian)}</b><b class="out">${rp(k.nominal)}</b></div><p class="muted">${J.tgl(k.tanggal)} · ${e(k.kategori)}</p>${k.link_nota ? `<button class="btn line" data-nota="${e(k.id)}">Lihat Foto Nota</button>` : ""}</div>`).join("") || `<p class="card">Belum ada belanja.</p>`}
      <h2>Rencana Biaya</h2>${m.anggaran.map(a => `<div class="card stack"><b>${e(a.label)}</b>${a.pagu ? `<div class="bar"><i class="${a.pakai > a.pagu ? "over" : ""}" style="width:${Math.min(100, a.pakai / a.pagu * 100)}%"></i></div>` : ""}<p>Terpakai ${rp(a.pakai)}${a.pagu ? " dari rencana " + rp(a.pagu) : ""}</p>${a.pagu && a.pakai > a.pagu ? `<p class="out" style="text-align:left">Lebih ${rp(a.pakai - a.pagu)}</p>` : ""}</div>`).join("")}</main>`;
    }
  };
  let S = {};

  function render() {
    app.innerHTML = `<div class="page">${J.LIVE ? "" : `<p class="banner">CONTOH. Ini bukan data asli.</p>`}${notis ? `<p class="banner" role="alert">${e(notis)}</p>` : ""}${VIEW[view](J.hitung(data))}</div>${nav()}`;
  }
  function ke(v) { view = v; render(); window.scrollTo(0, 0); }

  function layarPesan(isi) { app.innerHTML = `<main class="page stack pad">${isi}</main>`; }

  async function muat() {
    if (!J.LIVE) { data = J.rapikan(J.ambil("jjn2_demo", null) || J.contoh()); return render(); }
    try {
      const sep = J.CFG.API_URL.includes("?") ? "&" : "?";
      const json = await (await fetch(J.CFG.API_URL + sep + "k=" + encodeURIComponent(kode) + "&t=" + Date.now())).json();
      if (json.code === "KODE") {
        localStorage.removeItem("jjn2_cache");
        return layarPesan(`<div class="card stack"><h1 class="display">Kode Warga</h1><p>Minta kode kepada bendahara.</p><form class="stack" id="fkode"><input type="text" id="kode" aria-label="Kode Warga" autocomplete="off"><button class="btn ok">Buka</button></form>${kode ? `<p class="out" style="text-align:left">Kode belum cocok.</p>` : ""}</div>`);
      }
      if (!json.ok) throw new Error(json.error);
      J.simpan("jjn2_kode", kode);
      data = J.rapikan(json.data); notis = ""; J.simpan("jjn2_cache", data);
    } catch (err) {
      // Tidak pernah menampilkan data contoh sebagai data asli.
      const c = J.ambil("jjn2_cache", null);
      if (!c) return layarPesan(`<div class="card stack"><h1 class="display">Data Belum Bisa Dibuka</h1><p>Periksa sinyal internet, lalu coba lagi.</p><button class="btn ok" data-act="muat">Coba Lagi</button></div>`);
      data = J.rapikan(c); notis = "Tidak ada sinyal. Ini data lama per " + (data.pengaturan.diperbarui || "-") + ".";
    }
    render();
  }

  app.addEventListener("submit", ev => { ev.preventDefault(); kode = $("kode").value.trim(); muat(); });
  app.addEventListener("input", ev => { if (ev.target.id === "cari") { cari = ev.target.value; $("daftar").innerHTML = daftar(J.hitung(data)); } });
  app.addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.act === "muat") muat();
    if (d.act === "ukuran") { ukuran = (ukuran + 1) % 3; J.simpan("jjn2_ukuran", ukuran); setUkuran(); J.toast(["Huruf normal", "Huruf besar", "Huruf sangat besar"][ukuran]); }
    if (d.go) ke(d.go);
    if (d.warga) { S.id = d.warga; S.dari = view; ke("rincian"); }
    if (d.pdf) JJN_PDF.sharePdf(data, d.pdf).catch(err => { if (err.name !== "AbortError") J.toast(err.message); });
    if (d.nota) {
      const k = data.pengeluaran.find(x => x.id === d.nota), dlg = $("dlg");
      dlg.innerHTML = `<div class="stack"><b>${e(k.uraian)}</b><img class="nota" src="${e(k.link_nota)}" alt="Foto Nota">${k.open_nota ? `<a class="btn" target="_blank" rel="noopener" href="${e(k.open_nota)}">Buka Ukuran Penuh</a>` : ""}<form method="dialog"><button class="btn ok">Tutup</button></form></div>`;
      dlg.showModal();
    }
  });

  setUkuran(); muat();
})();
