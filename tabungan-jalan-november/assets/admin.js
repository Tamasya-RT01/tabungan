/* Panel bendahara */
(function () {
  "use strict";
  const J = JJN, $ = id => document.getElementById(id), app = $("app"), e = J.esc, rp = J.rupiah;
  const K = { cache: "jjn2_admin_cache", outbox: "jjn2_outbox", demo: "jjn2_demo", ver: "jjn2_verifier", bio: "jjn2_bio", set: "jjn2_setelan", demoPw: "jjn2_demo_pw" };

  let server = J.kosong(), data = J.kosong(), outbox = J.ambil(K.outbox, []), meta = { devices: [] };
  let token = "", password = "", open = false, syncing = false, idle;
  let S = { view: "keliling" }, ui = { filter: "belum", q: "" };
  const setelan = () => Object.assign({ kunci: J.CFG.KUNCI_OTOMATIS_MENIT || 15 }, J.ambil(K.set, {}));

  /* ---------- data & sinkronisasi ---------- */
  function susun() { data = J.rapikan(JSON.parse(JSON.stringify(server))); outbox.forEach(op => J.terapkan(data, op)); }

  function kirim(op) {
    op.opId = J.uid("o");
    if (!J.LIVE) {
      const d = J.terapkan(J.rapikan(JSON.parse(JSON.stringify(server))), op);
      d.pengaturan.diperbarui = J.tgl(J.todayIso());
      if (!J.simpan(K.demo, d)) { J.toast("Penyimpanan HP penuh. Catatan BELUM tersimpan."); return false; }
      server = d; susun(); return true;
    }
    if (!J.simpan(K.outbox, outbox.concat(op))) { J.toast("Penyimpanan HP penuh. Catatan BELUM tersimpan."); return false; }
    outbox.push(op); susun(); flush();
    return true;
  }

  async function masukLagi() {
    const bio = J.ambil(K.bio, null);
    if (bio && bio.token) {
      try { token = (await J.api("auth_device", { id: bio.id, token: bio.token })).token; return true; }
      catch (err) { if (err.code !== "PERANGKAT") throw err; }
    }
    if (!password) return false;
    token = (await J.api("auth_login", { password })).token;
    return true;
  }

  async function denganSesi(action, payload) {
    if (!token && !(await masukLagi())) throw Object.assign(new Error("Masuk lagi dengan password."), { code: "UNAUTHORIZED" });
    try { return await J.api(action, payload, token); }
    catch (err) {
      if (err.code !== "UNAUTHORIZED") throw err;
      token = "";
      if (!(await masukLagi())) throw err;
      return J.api(action, payload, token);
    }
  }

  function terima(res) {
    server = J.rapikan(res.data); meta = res.meta || meta;
    J.simpan(K.cache, server); susun();
  }

  async function flush() {
    if (!J.LIVE || syncing || !open) return;
    syncing = true; status();
    try {
      do {
        // Kirim berurutan; foto nota dikirim sendirian karena ukurannya besar.
        const berfoto = o => !!(o && o.row && o.row.foto);
        let n = outbox.length ? 1 : 0;
        while (n && n < 5 && outbox[n] && !berfoto(outbox[0]) && !berfoto(outbox[n])) n++;
        const batch = outbox.slice(0, n);
        const res = batch.length ? await denganSesi("sync", { ops: batch }) : await denganSesi("admin_get");
        const sent = new Set(batch.map(o => o.opId));
        outbox = outbox.filter(o => !sent.has(o.opId));
        J.simpan(K.outbox, outbox);
        terima(res);
        if (res.ditolak && res.ditolak.length) alert("Ada catatan yang ditolak server, mohon catat ulang:\n" + res.ditolak.map(d => d.error).join("\n"));
      } while (outbox.length && open);
      if (["keliling", "riwayat", "lainnya"].includes(S.view) && document.activeElement.id !== "cari") render();
    } catch (err) {
      if (err.code === "UNAUTHORIZED") kunci("Masuk lagi agar catatan bisa terkirim. Catatan Anda aman di HP ini.");
      else if (err.code !== "OFFLINE") J.toast(err.message);
    } finally { syncing = false; status(); }
  }

  function teksStatus() {
    if (!J.LIVE) return ["Mode Contoh", false];
    if (outbox.length) return [outbox.length + " Belum Terkirim", true];
    return navigator.onLine ? ["Semua Terkirim", false] : ["Tanpa Sinyal", true];
  }
  function status() {
    const el = $("status");
    if (el) { const [t, w] = teksStatus(); el.textContent = syncing && outbox.length ? "Mengirim..." : t; el.classList.toggle("wait", w); }
  }

  /* ---------- kunci & masuk ---------- */
  async function verifier(pw, salt) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 200000 }, key, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
  }

  async function masuk(pw) {
    if (!J.LIVE) {
      if (pw !== (J.ambil(K.demoPw, null) || J.CFG.PASSWORD_CONTOH)) throw new Error("Password salah.");
    } else {
      try {
        token = (await J.api("auth_login", { password: pw })).token;
        const salt = J.uid("s");
        J.simpan(K.ver, { salt, hash: await verifier(pw, salt) });
      } catch (err) {
        const v = J.ambil(K.ver, null);
        if (err.code !== "OFFLINE" || !v) throw err;
        if (await verifier(pw, v.salt) !== v.hash) throw new Error("Password salah.");
        J.toast("Tanpa sinyal. Catatan akan dikirim nanti.");
      }
      password = pw;
    }
    buka();
  }

  function buka() {
    open = true;
    if ($("toast")) $("toast").hidden = true;
    if (J.LIVE) { server = J.rapikan(J.ambil(K.cache, null)); susun(); }
    else { server = J.rapikan(J.ambil(K.demo, null) || J.contoh()); susun(); }
    ke("keliling"); tunggu(); flush();
  }

  function kunci(pesan) {
    open = false; token = ""; password = ""; clearTimeout(idle);
    S = { view: "kunci", pesan: pesan || "" }; render();
  }
  function tunggu() {
    clearTimeout(idle);
    const m = setelan().kunci;
    if (open && m > 0) idle = setTimeout(() => kunci("Terkunci otomatis."), m * 60000);
  }

  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const acak = n => crypto.getRandomValues(new Uint8Array(n));
  const bisaBio = () => window.isSecureContext && !!window.PublicKeyCredential;

  async function aktifkanBio() {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: acak(32), rp: { name: "Tabungan Jalan-Jalan" }, user: { id: acak(16), name: "bendahara", displayName: "Bendahara" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" }, timeout: 60000 } });
    const rec = { cred: b64(cred.rawId) };
    if (J.LIVE) {
      const res = await denganSesi("device_register", { label: /iPhone|iPad/.test(navigator.userAgent) ? "iPhone" : /Android/.test(navigator.userAgent) ? "HP Android" : "Komputer" });
      rec.id = res.id; rec.token = res.deviceToken; meta.devices = res.devices;
    }
    J.simpan(K.bio, rec);
  }

  async function masukBio() {
    const rec = J.ambil(K.bio, null);
    await navigator.credentials.get({ publicKey: { challenge: acak(32), allowCredentials: [{ type: "public-key", id: unb64(rec.cred) }], userVerification: "required", timeout: 60000 } });
    if (J.LIVE) {
      try { token = (await J.api("auth_device", { id: rec.id, token: rec.token })).token; }
      catch (err) {
        if (err.code === "PERANGKAT") { localStorage.removeItem(K.bio); throw err; }
        if (err.code !== "OFFLINE") throw err;
      }
    }
    buka();
  }

  /* ---------- foto ---------- */
  function kecilkan(file) {
    return new Promise((ok, no) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const r = Math.min(1, 1100 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = img.width * r; c.height = img.height * r;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", .7));
      };
      img.onerror = () => no(new Error("Foto tidak bisa dibaca."));
      img.src = url;
    });
  }

  /* ---------- tampilan ---------- */
  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const nav = () => `<nav class="nav">${[["keliling", "Keliling", "M3 11l9-7 9 7M6 10v10h12V10"], ["keluar", "Keluar", "M12 19V5M6 11l6-6 6 6"], ["riwayat", "Riwayat", "M5 6h14M5 12h14M5 18h9"], ["lainnya", "Lainnya", "M5 12h.01M12 12h.01M19 12h.01"]]
    .map(n => `<button data-go="${n[0]}" ${S.view === n[0] ? 'aria-current="page"' : ""}>${icon(n[2])}${n[1]}</button>`).join("")}</nav>`;
  const judul = (t, sub, back) => `<header class="${back ? "head" : "title"}">${back ? `<button class="btn sm" data-go="${back}" aria-label="Kembali">‹</button>` : ""}<div><h1 class="display">${t}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</div></header>`;
  const plate = (w, done) => { const p = String(w.no_rumah).split("/"); return `<div class="plate ${done ? "done" : ""}">${p.length > 1 ? `${e(p[0])}<b>${e(p.slice(1).join("/"))}</b>` : `<b>${e(p[0])}</b>`}</div>`; };
  const menu = (act, t, s) => `<button class="btn menu" data-go="${act}"><span>${t}<span class="muted">${s}</span></span><span aria-hidden="true">›</span></button>`;
  const field = (label, id, value, type) => `<label class="field">${label}<input id="${id}" type="${type || "text"}" value="${e(value)}" autocomplete="off"></label>`;

  function daftarRumah() {
    const m = J.hitung(data), q = ui.q.toLowerCase();
    const list = m.wargaAktif.filter(w => (ui.filter === "semua" || (ui.filter === "sudah") === !!m.weekByWarga[w.id]) && (w.nama + " " + w.no_rumah).toLowerCase().includes(q));
    if (!data.warga.length) return `<div class="card stack"><p>Belum ada warga. Tambahkan dulu, atau tunggu data diunduh.</p><button class="btn primary" data-go="warga">Tambah Warga</button></div>`;
    if (!list.length) return `<p class="card">${ui.filter === "belum" && !q ? "Semua rumah sudah setor minggu ini. 🎉" : "Tidak ada rumah di daftar ini."}</p>`;
    return list.map(w => `<div class="house">${plate(w, m.weekByWarga[w.id])}<div><b>${e(w.nama)}</b><p class="muted">Total ${rp(m.sumByWarga[w.id])}</p></div>${m.weekByWarga[w.id]
      ? `<button class="stamp" data-setor="${e(w.id)}" aria-label="${e(w.nama)} sudah setor, tambah lagi">SUDAH<br>${J.short(m.weekByWarga[w.id])}</button>`
      : `<button class="btn primary" data-setor="${e(w.id)}">Setor</button>`}</div>`).join("");
  }

  const VIEW = {
    kunci() {
      const bio = J.ambil(K.bio, null);
      return `<main class="page stack pad"><div class="hero" style="border-radius:1.5rem"><h1 class="display big">Panel Bendahara</h1><p class="sub">Tabungan Jalan-Jalan November</p></div>
      ${S.pesan ? `<p class="card" role="alert">${e(S.pesan)}</p>` : ""}
      ${bio && bisaBio() ? `<button class="btn warn" data-act="bio">Buka Dengan Sidik Jari / Wajah</button>` : ""}
      <form class="stack" data-form="masuk">${field("Password", "pw", "", "password")}<button class="btn ok">Masuk</button></form>
      ${J.LIVE ? "" : `<p class="card">Mode contoh. Password: <b>${e(J.ambil(K.demoPw, null) ? "(sudah Anda ganti)" : J.CFG.PASSWORD_CONTOH)}</b></p>`}
      <a class="btn line" href="./index.html">Lihat Halaman Warga</a></main>`;
    },
    keliling() {
      const m = J.hitung(data), n = m.wargaAktif.length;
      return `<header class="hero stack"><div class="row"><span class="sub">${J.hariIni()} · Minggu ke-${J.mingguKe(J.todayIso())}</span><button class="chip" id="status" data-act="sync"></button></div>
      <div><p class="sub">Terkumpul Minggu Ini</p><p class="display big">${rp(m.mingguIni)}</p></div>
      <div class="bar"><i style="width:${n ? m.sudah / n * 100 : 0}%"></i></div><p><b>${m.sudah} dari ${n} rumah</b> sudah setor</p></header>
      <main class="pad stack"><div class="grid3 seg">${[["belum", "Belum " + (n - m.sudah)], ["sudah", "Sudah " + m.sudah], ["semua", "Semua"]].map(f => `<button data-filter="${f[0]}" aria-pressed="${ui.filter === f[0]}">${f[1]}</button>`).join("")}</div>
      <input type="search" id="cari" placeholder="Cari nama atau nomor rumah" aria-label="Cari nama atau nomor rumah" value="${e(ui.q)}">
      <div class="stack" id="daftar">${daftarRumah()}</div>
      <button class="btn dashed" data-setor="">+ Pemasukan Lain (Donasi, Sisa Dana)</button></main>${nav()}`;
    },
    setor() {
      const f = S.form, w = data.warga.find(x => x.id === f.id_warga), iuran = f.jenis === "iuran";
      return `${judul(iuran ? e(w ? w.nama : "Warga") : "Pemasukan Lain", iuran && w ? "Rumah " + e(w.no_rumah) + " · Total " + rp(J.hitung(data).sumByWarga[w.id]) : "Donasi atau sisa dana", S.edit ? "riwayat" : "keliling")}
      <main class="pad stack" style="padding-bottom:0">
      ${iuran ? "" : field("Dari Mana Uangnya?", "sumber", f.sumber)}
      <div class="amount"><p class="muted">Uang Tunai Diterima</p><p class="display" id="nominal">${rp(f.nominal)}</p></div>
      <div class="grid3 chips">${J.CFG.NOMINAL_MASUK.map(n => `<button data-chip="${n}" aria-pressed="${f.nominal === n}">${J.short(n)}</button>`).join("")}</div>
      <div class="grid3 keys">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "Hapus"].map(k => `<button data-key="${k}">${k}</button>`).join("")}</div>
      <details ${S.edit ? "open" : ""}><summary>Tanggal Dan Catatan</summary><div class="stack">${field("Tanggal", "tanggal", f.tanggal, "date")}${field("Catatan (Boleh Kosong)", "catatan", f.catatan)}</div></details>
      ${S.edit ? `<button class="btn line" data-act="hapus-masuk">Hapus Catatan Ini</button>` : ""}
      <div class="sticky"><button class="btn ok" data-act="simpan-masuk" id="btnSimpan">${f.nominal ? "Simpan " + rp(f.nominal) : "Pilih Atau Ketik Nominal"}</button></div></main>`;
    },
    sukses() {
      const m = J.hitung(data), f = S.form, w = data.warga.find(x => x.id === f.id_warga);
      const next = m.wargaAktif.find(x => !m.weekByWarga[x.id] && (!w || J.byRumah(x, w) > 0)) || m.wargaAktif.find(x => !m.weekByWarga[x.id]);
      return `<main class="success"><div class="page stack" style="min-height:0;padding:0"><div class="tick" aria-hidden="true">✓</div><h1 class="display">Sudah Tercatat</h1>
      <div class="card stack" style="text-align:center"><b>${e(w ? w.nama : f.sumber)}</b><p class="display" style="font-size:2.5rem">${rp(f.nominal)}</p>${w ? `<p>Total Tabungan: <b>${rp(m.sumByWarga[w.id])}</b></p>` : ""}</div>
      ${w ? `<button class="btn" data-wa="${e(f.id)}">Kirim Bukti Lewat WhatsApp</button>` : ""}
      ${next ? `<button class="btn warn" data-setor="${e(next.id)}"><span>Rumah Berikutnya<br><small>${e(next.no_rumah)} · ${e(next.nama)}</small></span></button>` : ""}
      <div class="grid2"><button class="btn line" data-act="batal">Batalkan</button><button class="btn line" data-go="keliling">Ke Daftar</button></div></div></main>`;
    },
    keluar() {
      const f = S.form, cats = data.anggaran.map(a => [a.kategori, a.label]).concat([["Lainnya", "Lainnya"]]);
      return `${judul(S.edit ? "Ubah Pengeluaran" : "Catat Pengeluaran", "Uang Kas Sekarang " + rp(J.hitung(data).saldo), S.edit ? "riwayat" : "")}
      <main class="pad stack"><label class="field">1. Berapa?<input class="money" type="text" inputmode="numeric" id="keluarNominal" placeholder="Rp0" value="${f.nominal ? rp(f.nominal) : ""}" autocomplete="off"></label>
      <p><b>2. Untuk Apa?</b></p><div class="grid2 seg">${cats.map(c => `<button data-cat="${e(c[0])}" aria-pressed="${f.kategori === c[0]}">${e(c[1])}</button>`).join("")}</div>
      ${field("Keterangan", "uraian", f.uraian)}${field("Tanggal", "tanggal", f.tanggal, "date")}
      <p><b>3. Foto Nota</b></p>${f.foto || f.link_nota ? `<img class="nota" src="${e(f.foto || f.link_nota)}" alt="Foto Nota"><button class="btn line" data-act="hapus-foto">Hapus Foto</button>` : ""}
      <label class="btn dashed">📷 ${f.foto || f.link_nota ? "Ganti Foto" : "Ambil Foto Nota"}<input type="file" id="foto" accept="image/*" hidden></label>
      <button class="btn bad" data-act="simpan-keluar">Simpan Pengeluaran</button>
      ${S.edit ? `<button class="btn line" data-act="hapus-keluar">Hapus Catatan Ini</button>` : ""}</main>${S.edit ? "" : nav()}`;
    },
    riwayat() {
      const nama = id => (data.warga.find(w => w.id === id) || {}).nama || "Warga";
      const items = data.pemasukan.map(i => ({ id: i.id, tanggal: i.tanggal, t: i.jenis === "iuran" ? nama(i.id_warga) : i.sumber, s: i.jenis === "iuran" ? "Setoran" : "Pemasukan Lain", n: i.nominal, masuk: 1 }))
        .concat(data.pengeluaran.map(k => ({ id: k.id, tanggal: k.tanggal, t: k.uraian, s: "Pengeluaran", n: k.nominal }))).sort(J.terbaru);
      const max = S.max || 50;
      return `${judul("Riwayat", "Ketuk Ubah kalau ada yang salah catat")}<main class="pad stack">${items.slice(0, max).map(t => `<div class="tx"><b>${e(t.t)}</b><span class="${t.masuk ? "in" : "out"}">${t.masuk ? "+" : "-"}${rp(t.n)}</span><span class="muted">${J.tgl(t.tanggal)} · ${t.s}</span><button class="btn sm" data-ubah="${t.masuk ? "m" : "k"}:${e(t.id)}">Ubah</button></div>`).join("") || `<p class="card">Belum ada catatan.</p>`}
      ${items.length > max ? `<button class="btn line" data-act="lagi">Tampilkan Lebih Banyak</button>` : ""}</main>${nav()}`;
    },
    lainnya() {
      return `${judul("Lainnya")}<main class="pad stack"><div class="card" style="background:var(--yellow)"><p>Uang Kas Yang Harus Ada</p><p class="display" style="font-size:2.4rem">${rp(J.hitung(data).saldo)}</p><p>Hitung uang fisik, lalu cocokkan.</p></div>
      ${menu("warga", "Daftar Warga", "Tambah atau ubah nama dan rumah")}${menu("anggaran", "Rencana Biaya", "Bus, villa, makan, tiket")}${menu("laporan", "Laporan Untuk Warga", "PDF dan teks WhatsApp")}
      ${menu("info", "Info Kegiatan", "Target, nomor WA, kode warga")}${menu("keamanan", "Kunci Dan Password", "Sidik jari, kunci otomatis")}${menu("cadangan", "Cadangkan Data", "Simpan salinan ke HP")}
      <button class="btn line" data-act="kunci">Kunci Sekarang</button></main>${nav()}`;
    },
    warga() {
      return `${judul("Daftar Warga", "", "lainnya")}<main class="pad stack"><button class="btn primary" data-warga="">+ Tambah Warga</button>
      ${data.warga.slice().sort(J.byRumah).map(w => `<div class="tx"><b>${e(w.nama)}</b><button class="btn sm" data-warga="${e(w.id)}">Ubah</button><span class="muted">Rumah ${e(w.no_rumah)}${w.status === "Nonaktif" ? " · Nonaktif" : ""}</span></div>`).join("")}</main>`;
    },
    wargaForm() {
      const f = S.form;
      return `${judul(S.edit ? "Ubah Warga" : "Tambah Warga", "", "warga")}<form class="pad stack" data-form="warga">${field("Nama", "nama", f.nama)}${field("Nomor Rumah (Contoh A1/05)", "no_rumah", f.no_rumah)}
      <label class="field">Status<select id="statusW"><option ${f.status === "Aktif" ? "selected" : ""}>Aktif</option><option ${f.status === "Nonaktif" ? "selected" : ""}>Nonaktif</option></select></label>
      <button class="btn ok">Simpan</button>${S.edit ? `<button type="button" class="btn line" data-act="hapus-warga">Hapus Warga</button>` : ""}</form>`;
    },
    anggaran() {
      return `${judul("Rencana Biaya", "", "lainnya")}<main class="pad stack"><button class="btn primary" data-pos="">+ Tambah Pos Biaya</button>
      ${data.anggaran.map(a => `<div class="tx"><b>${e(a.label)}</b><button class="btn sm" data-pos="${e(a.id)}">Ubah</button><span class="muted">Rencana ${rp(a.pagu)}</span></div>`).join("")}</main>`;
    },
    posForm() {
      const f = S.form;
      return `${judul(S.edit ? "Ubah Pos Biaya" : "Tambah Pos Biaya", "", "anggaran")}<form class="pad stack" data-form="pos">${field("Nama Pos", "label", f.label)}${field("Rencana Biaya (Rp)", "pagu", f.pagu || "", "tel")}
      <button class="btn ok">Simpan</button>${S.edit ? `<button type="button" class="btn line" data-act="hapus-pos">Hapus Pos</button>` : ""}</form>`;
    },
    laporan() {
      const text = J.ringkasanWA(data, J.tautanWarga(data));
      return `${judul("Laporan Untuk Warga", outbox.length ? "Ada catatan belum terkirim. Laporan sudah memuatnya." : "", "lainnya")}<main class="pad stack">
      <button class="btn primary" data-pdf="ringkasan">Bagikan PDF Ringkas</button><button class="btn" data-pdf="lengkap">Bagikan PDF Lengkap</button>
      <label class="field">Teks Untuk Grup WhatsApp<textarea id="waText" rows="11" readonly>${e(text)}</textarea></label>
      <a class="btn ok" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">Kirim Ke WhatsApp</a>
      <button class="btn line" data-act="salin">Salin Teks</button></main>`;
    },
    info() {
      const p = data.pengaturan;
      return `${judul("Info Kegiatan", "", "lainnya")}<form class="pad stack" data-form="info">${field("Nama Kegiatan", "judul_proyek", p.judul_proyek)}${field("Keterangan Singkat", "subjudul", p.subjudul || "")}
      ${field("Target Dana (Rp)", "target_dana", p.target_dana || "", "tel")}${field("Nama Bendahara", "nama_bendahara", p.nama_bendahara || "")}${field("Nama Ketua", "nama_ketua", p.nama_ketua || "")}
      ${field("Catatan Panitia", "catatan_panitia", p.catatan_panitia || "")}
      ${field("Kode Warga (kosongkan jika halaman boleh dibuka siapa saja)", "kode_warga", p.kode_warga || "")}<button class="btn ok">Simpan</button></form>`;
    },
    keamanan() {
      const bio = J.ambil(K.bio, null), m = setelan().kunci;
      return `${judul("Kunci Dan Password", "", "lainnya")}<main class="pad stack">
      <div class="card stack"><b>Sidik Jari / Wajah</b>${!bisaBio() ? `<p class="muted">Tersedia setelah halaman dibuka lewat alamat https.</p>` : bio ? `<p>Aktif di HP ini.</p><button class="btn line" data-act="bio-off">Matikan</button>` : `<button class="btn primary" data-act="bio-on">Aktifkan Di HP Ini</button>`}</div>
      ${(meta.devices || []).map(d => `<div class="tx"><b>${e(d.label)}</b><button class="btn sm" data-cabut="${e(d.id)}">Cabut</button><span class="muted">Terakhir Dipakai ${new Date(d.terakhir).toLocaleDateString("id-ID")}</span></div>`).join("")}
      <label class="field">Kunci Otomatis<select id="autolock">${[5, 15, 30, 0].map(v => `<option value="${v}" ${v === m ? "selected" : ""}>${v ? v + " menit" : "Mati"}</option>`).join("")}</select></label>
      <form class="card stack" data-form="password"><b>Ganti Password</b>${field("Password Lama", "lama", "", "password")}${field("Password Baru (Minimal 8 Huruf/Angka)", "baru", "", "password")}${field("Ulangi Password Baru", "baru2", "", "password")}<button class="btn ok">Ganti Password</button></form></main>`;
    },
    cadangan() {
      return `${judul("Cadangkan Data", "", "lainnya")}<main class="pad stack"><p class="card">Simpan file cadangan sebulan sekali. File ini berisi nama warga dan catatan uang, jadi jaga baik-baik.</p>
      <button class="btn primary" data-act="ekspor">Unduh Cadangan</button>
      ${J.LIVE ? `${meta.sheetUrl ? `<a class="btn" target="_blank" rel="noopener" href="${e(meta.sheetUrl)}">Buka Google Sheets</a>` : ""}${meta.folderUrl ? `<a class="btn" target="_blank" rel="noopener" href="${e(meta.folderUrl)}">Buka Folder Foto Nota</a>` : ""}` : `<button class="btn line" data-act="reset">Kembalikan Data Contoh</button>`}</main>`;
    }
  };

  function render() { app.innerHTML = (S.view === "kunci" ? "" : `<div class="page">`) + VIEW[S.view]() + (S.view === "kunci" ? "" : "</div>"); status(); }
  function ke(view, extra) {
    if (view === "keluar" && !extra) extra = { form: { id: J.uid("K"), tanggal: J.todayIso(), kategori: "", uraian: "", nominal: 0, catatan: "", link_nota: "", open_nota: "" } };
    S = Object.assign({ view }, extra); render(); window.scrollTo(0, 0);
  }
  function setor(idWarga) {
    ke("setor", { form: { id: J.uid(idWarga ? "I" : "T"), jenis: idWarga ? "iuran" : "tambahan", id_warga: idWarga, sumber: "", tanggal: J.todayIso(), nominal: 0, catatan: "" } });
  }
  function nominal(n) {
    const f = S.form; f.nominal = n;
    $("nominal").textContent = rp(n);
    $("btnSimpan").textContent = n ? "Simpan " + rp(n) : "Pilih Atau Ketik Nominal";
    app.querySelectorAll("[data-chip]").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.chip) === n));
  }
  function bacaForm() {
    ["sumber", "tanggal", "catatan", "uraian"].forEach(id => { if ($(id) && S.form) S.form[id] = $(id).value.trim(); });
  }
  const hapus = (table, id, tanya, lanjut) => { if (confirm(tanya) && kirim({ op: "del", table, id })) { J.toast("Sudah dihapus."); ke(lanjut); } };

  const ACT = {
    sync() { flush(); if (!J.LIVE) J.toast("Mode contoh: data hanya di HP ini."); },
    bio() { return masukBio(); },
    kunci() { if (J.LIVE && token) J.api("auth_logout", {}, token).catch(() => {}); kunci(); },
    "simpan-masuk"() {
      bacaForm(); const f = S.form;
      if (!f.nominal) return J.toast("Nominal masih kosong.");
      if (f.jenis !== "iuran" && !f.sumber) return J.toast("Isi dulu dari mana uangnya.");
      f.tanggal = f.tanggal || J.todayIso();
      f.minggu = f.jenis === "iuran" ? J.labelMinggu(f.tanggal) : "";
      if (!kirim({ op: "put", table: "pemasukan", row: Object.assign({}, f) })) return;
      if (S.edit) { J.toast("Perubahan disimpan."); ke("riwayat"); } else ke("sukses", { form: f });
    },
    batal() { if (kirim({ op: "del", table: "pemasukan", id: S.form.id })) { J.toast("Catatan dibatalkan."); ke("keliling"); } },
    "hapus-masuk"() { hapus("pemasukan", S.form.id, "Hapus catatan uang masuk ini?", "riwayat"); },
    "hapus-foto"() { bacaForm(); Object.assign(S.form, { foto: "", link_nota: "", open_nota: "" }); render(); },
    "simpan-keluar"() {
      bacaForm(); const f = S.form;
      if (!f.nominal) return J.toast("Isi dulu nominalnya.");
      if (!f.kategori) return J.toast("Pilih untuk apa uangnya.");
      f.uraian = f.uraian || f.kategori; f.tanggal = f.tanggal || J.todayIso();
      if (!kirim({ op: "put", table: "pengeluaran", row: Object.assign({}, f) })) return;
      J.toast("Pengeluaran tersimpan."); ke("riwayat");
    },
    "hapus-keluar"() { hapus("pengeluaran", S.form.id, "Hapus pengeluaran ini?", "riwayat"); },
    "hapus-warga"() { hapus("warga", S.form.id, "Hapus warga ini? Jika pernah setor, ia hanya dinonaktifkan agar uangnya tetap tercatat.", "warga"); },
    "hapus-pos"() { hapus("anggaran", S.form.id, "Hapus pos ini? Pengeluarannya pindah ke Lainnya.", "anggaran"); },
    lagi() { S.max = (S.max || 50) + 50; render(); },
    async salin() { try { await navigator.clipboard.writeText($("waText").value); J.toast("Teks disalin."); } catch (err) { $("waText").select(); J.toast("Tekan lama teks untuk menyalin."); } },
    async "bio-on"() { await aktifkanBio(); J.toast("Sidik jari aktif."); render(); },
    async "bio-off"() {
      const rec = J.ambil(K.bio, {});
      if (J.LIVE && rec.id) meta.devices = (await denganSesi("device_revoke", { id: rec.id })).devices;
      localStorage.removeItem(K.bio); render();
    },
    ekspor() {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      a.download = "cadangan-tabungan-" + J.todayIso() + ".json"; a.click();
    },
    reset() { if (confirm("Kembalikan data contoh? Catatan percobaan akan hilang.")) { localStorage.removeItem(K.demo); server = J.contoh(); susun(); ke("keliling"); } }
  };

  const FORM = {
    async masuk() { await masuk($("pw").value); },
    warga() {
      const f = Object.assign(S.form, { nama: $("nama").value.trim(), no_rumah: $("no_rumah").value.trim(), status: $("statusW").value });
      if (!f.nama || !f.no_rumah) return J.toast("Nama dan nomor rumah wajib diisi.");
      if (kirim({ op: "put", table: "warga", row: f })) ke("warga");
    },
    pos() {
      const label = $("label").value.trim();
      if (!label) return J.toast("Nama pos wajib diisi.");
      const lain = data.anggaran.some(a => a.id !== S.form.id && a.kategori.toLowerCase() === label.toLowerCase());
      if (lain || label.toLowerCase() === "lainnya") return J.toast("Nama pos sudah dipakai.");
      if (kirim({ op: "put", table: "anggaran", row: { id: S.form.id, kategori: label, label, pagu: J.digits($("pagu").value) } })) ke("anggaran");
    },
    info() {
      const row = {};
      ["judul_proyek", "subjudul", "nama_bendahara", "nama_ketua", "catatan_panitia", "kode_warga"].forEach(k => { row[k] = $(k).value.trim(); });
      row.target_dana = J.digits($("target_dana").value);
      if (kirim({ op: "settings", row })) { J.toast("Info disimpan."); ke("lainnya"); }
    },
    async password() {
      const lama = $("lama").value, baru = $("baru").value;
      if (baru.length < 8) return J.toast("Password baru minimal 8 karakter.");
      if (baru !== $("baru2").value) return J.toast("Ulangan password tidak sama.");
      if (J.LIVE) {
        await denganSesi("password_change", { lama, baru });
        localStorage.removeItem(K.bio); localStorage.removeItem(K.ver);
        kunci("Password sudah diganti. Masuk dengan password baru.");
      } else {
        if (lama !== (J.ambil(K.demoPw, null) || J.CFG.PASSWORD_CONTOH)) return J.toast("Password lama salah.");
        J.simpan(K.demoPw, baru); J.toast("Password contoh diganti."); ke("lainnya");
      }
    }
  };

  async function jalankan(fn) {
    try { await fn(); }
    catch (err) { J.toast(err.name === "NotAllowedError" ? "Dibatalkan." : err.message); }
  }

  app.addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.go !== undefined) return d.go ? ke(d.go) : undefined;
    if (d.act) return jalankan(() => ACT[d.act]());
    if (d.setor !== undefined) return setor(d.setor);
    if (d.filter) { ui.filter = d.filter; return render(); }
    if (d.chip) return nominal(Number(d.chip));
    if (d.key) { const cur = String(S.form.nominal || ""); return nominal(J.digits(d.key === "Hapus" ? cur.slice(0, -1) : (cur + d.key).slice(0, 9))); }
    if (d.cat) { bacaForm(); S.form.kategori = d.cat; return render(); }
    if (d.ubah) {
      const [t, id] = d.ubah.split(":");
      const row = (t === "m" ? data.pemasukan : data.pengeluaran).find(r => r.id === id);
      return ke(t === "m" ? "setor" : "keluar", { edit: true, form: Object.assign({}, row) });
    }
    if (d.warga !== undefined) return ke("wargaForm", { edit: !!d.warga, form: Object.assign({ id: J.uid("W"), nama: "", no_rumah: "", status: "Aktif" }, data.warga.find(w => w.id === d.warga)) });
    if (d.pos !== undefined) return ke("posForm", { edit: !!d.pos, form: Object.assign({ id: J.uid("A"), label: "", pagu: 0 }, data.anggaran.find(a => a.id === d.pos)) });
    if (d.wa) {
      const i = data.pemasukan.find(x => x.id === d.wa), w = data.warga.find(x => x.id === i.id_warga);
      const text = ["Terima kasih, *" + w.nama + "* (Rumah " + w.no_rumah + ").", "Setoran tunai sudah dicatat: *" + rp(i.nominal) + "*", "Tanggal: " + J.tgl(i.tanggal), "Total tabungan Anda: *" + rp(J.hitung(data).sumByWarga[w.id]) + "*", J.tautanWarga(data)].join("\n").trim();
      return window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
    }
    if (d.pdf) return jalankan(async () => { await JJN_PDF.sharePdf(data, d.pdf).catch(err => { if (err.name !== "AbortError") throw err; }); });
    if (d.cabut) return jalankan(async () => {
      meta.devices = (await denganSesi("device_revoke", { id: d.cabut })).devices;
      if ((J.ambil(K.bio, {}) || {}).id === d.cabut) localStorage.removeItem(K.bio);
      render();
    });
  });
  app.addEventListener("submit", ev => {
    ev.preventDefault();
    const btn = ev.target.querySelector("button:not([type=button])");
    btn.disabled = true;
    jalankan(() => FORM[ev.target.dataset.form]()).finally(() => { btn.disabled = false; });
  });
  app.addEventListener("input", ev => {
    if (ev.target.id === "cari") { ui.q = ev.target.value; $("daftar").innerHTML = daftarRumah(); }
    if (ev.target.id === "keluarNominal") { S.form.nominal = J.digits(ev.target.value); ev.target.value = S.form.nominal ? rp(S.form.nominal) : ""; }
  });
  app.addEventListener("change", ev => {
    if (ev.target.id === "autolock") { J.simpan(K.set, { kunci: Number(ev.target.value) }); tunggu(); }
    if (ev.target.id === "foto" && ev.target.files[0]) jalankan(async () => { const foto = await kecilkan(ev.target.files[0]); bacaForm(); S.form.foto = foto; render(); });
  });
  ["click", "keydown", "touchstart"].forEach(n => document.addEventListener(n, tunggu, { passive: true }));
  window.addEventListener("online", () => { status(); flush(); });
  window.addEventListener("offline", status);
  setInterval(() => { if (outbox.length) flush(); }, 30000);

  kunci();
})();
