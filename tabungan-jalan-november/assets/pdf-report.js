/**
 * Generator & Share Laporan PDF Passbook (A4 Portrait)
 * Menggunakan jsPDF + AutoTable jika tersedia; otomatis fallback ke window.print()
 * apabila dibuka tanpa koneksi internet.
 */
(function () {
  "use strict";

  function safePdfText(str) {
    // Pastikan karakter aman untuk font bawaan PDF Helvetica
    return String(str == null ? "" : str)
      .replace(/[\u2014\u2013]/g, "-")
      .replace(/\u00b7/g, "|")
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
      .trim();
  }

  function makeFilename(data, mode) {
    const p = data.pengaturan || {};
    const slug = String(p.judul_proyek || "Jalan-Jalan-November")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const suffix = mode === "lengkap" ? "lengkap" : "ringkasan";
    return "laporan-" + slug + "-" + suffix + "-" + JJN.todayIso() + ".pdf";
  }

  function buildPdfBlob(data, mode) {
    if (!(window.jspdf && window.jspdf.jsPDF)) {
      throw new Error("Pembuat PDF belum termuat. Muat ulang halaman.");
    }
    const jsPDF = window.jspdf.jsPDF;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const autoTable = window.autoTable || (window.jspdfAutoTable && window.jspdfAutoTable.default);
    if (typeof doc.autoTable !== "function" && autoTable) doc.autoTable = function (o) { autoTable(doc, o); };
    if (typeof doc.autoTable !== "function") {
      throw new Error("Pembuat tabel PDF belum termuat. Muat ulang halaman.");
    }

    const p = data.pengaturan || {};
    const m = JJN.computeMetrics(data);
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentW = pageW - margin * 2;

    const PINE = [20, 59, 50];
    const PINE_TRACK = [37, 83, 72];
    const AMBER = [232, 168, 56];
    const SAGE_BG = [227, 239, 232];
    const SAGE_INK = [16, 73, 44];
    const CLAY_BG = [248, 230, 225];
    const CLAY_INK = [140, 36, 25];
    const LINEN = [246, 242, 234];
    const HAIR = [226, 218, 203];
    const INK = [24, 33, 28];
    const MUTED = [86, 94, 88];

    // Header banner passbook
    doc.setFillColor(PINE[0], PINE[1], PINE[2]);
    doc.rect(0, 0, pageW, 38, "F");
    doc.setFillColor(AMBER[0], AMBER[1], AMBER[2]);
    doc.rect(0, 38, pageW, 2.2, "F");

    doc.setTextColor(251, 248, 241);
    doc.setFont("times", "bold");
    doc.setFontSize(20);
    doc.text(safePdfText(p.judul_proyek || "Jalan-Jalan November"), margin, 17);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(203, 224, 214);
    const sub = safePdfText((p.subjudul || "") + "  |  Pembayaran 100% Tunai");
    doc.text(sub, margin, 25);

    doc.setFontSize(9);
    doc.text("Update: " + safePdfText(p.diperbarui || JJN.tglIndo(JJN.todayIso())), margin, 32);

    const badgeText = mode === "lengkap" ? "LAPORAN LENGKAP" : "RINGKASAN WARGA";
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(244, 206, 132);
    doc.text(badgeText, pageW - margin, 17, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(203, 224, 214);
    doc.text("Dicetak: " + safePdfText(JJN.tglIndo(JJN.todayIso())), pageW - margin, 24, { align: "right" });

    let y = 48;

    // 3 KPI Summary Boxes
    const gap = 4;
    const boxW = (contentW - gap * 2) / 3;
    const boxH = 22;

    // Saldo Tunai
    doc.setFillColor(PINE[0], PINE[1], PINE[2]);
    doc.roundedRect(margin, y, boxW, boxH, 3, 3, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(203, 224, 214);
    doc.text("SALDO TUNAI SAAT INI", margin + 4.5, y + 7.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(251, 248, 241);
    doc.text(safePdfText(JJN.rupiah(m.saldo)), margin + 4.5, y + 16);

    // Pemasukan
    const x2 = margin + boxW + gap;
    doc.setFillColor(SAGE_BG[0], SAGE_BG[1], SAGE_BG[2]);
    doc.roundedRect(x2, y, boxW, boxH, 3, 3, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(SAGE_INK[0], SAGE_INK[1], SAGE_INK[2]);
    doc.text("TOTAL PEMASUKAN", x2 + 4.5, y + 7.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(safePdfText(JJN.rupiah(m.totalMasuk)), x2 + 4.5, y + 16);

    // Pengeluaran
    const x3 = x2 + boxW + gap;
    doc.setFillColor(CLAY_BG[0], CLAY_BG[1], CLAY_BG[2]);
    doc.roundedRect(x3, y, boxW, boxH, 3, 3, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(CLAY_INK[0], CLAY_INK[1], CLAY_INK[2]);
    doc.text("TOTAL PENGELUARAN", x3 + 4.5, y + 7.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(safePdfText(JJN.rupiah(m.totalKeluar)), x3 + 4.5, y + 16);

    y += boxH + 7;

    // Progress Target Strip
    doc.setFillColor(LINEN[0], LINEN[1], LINEN[2]);
    doc.roundedRect(margin, y, contentW, 18, 2.5, 2.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    const progLabel = "Progres Target Dana: " + safePdfText(JJN.rupiah(m.totalMasuk)) + " dari " + safePdfText(JJN.rupiah(m.target)) + " (" + m.pct + "%)";
    doc.text(progLabel, margin + 4.5, y + 6.8);

    const statusRight = m.sisa > 0 ? "Kurang " + safePdfText(JJN.rupiah(m.sisa)) : "Target terpenuhi";
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(statusRight + "  |  " + m.penyetorAktifCount + "/" + m.wargaAktif.length + " warga ikut", pageW - margin - 4.5, y + 6.8, { align: "right" });

    // Bar
    const barX = margin + 4.5;
    const barW = contentW - 9;
    doc.setFillColor(225, 218, 204);
    doc.roundedRect(barX, y + 10.5, barW, 3.8, 1.8, 1.8, "F");
    if (m.pct > 0) {
      doc.setFillColor(AMBER[0], AMBER[1], AMBER[2]);
      doc.roundedRect(barX, y + 10.5, Math.max(3.5, (barW * Math.min(m.pct, 100)) / 100), 3.8, 1.8, 1.8, "F");
    }

    y += 26;

    function sectionHeading(title, subRight) {
      if (y > pageH - 42) {
        doc.addPage();
        y = 18;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(PINE[0], PINE[1], PINE[2]);
      doc.text(safePdfText(title), margin, y);
      if (subRight) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
        doc.text(safePdfText(subRight), pageW - margin, y, { align: "right" });
      }
      y += 2.5;
      doc.setDrawColor(HAIR[0], HAIR[1], HAIR[2]);
      doc.line(margin, y, pageW - margin, y);
      y += 2.5;
    }

    // 1. Tabel Iuran Warga
    sectionHeading("1. Daftar Iuran Warga (Tunai)", "Subtotal: " + JJN.rupiah(m.subtotalIuran));

    const wargaRows = m.wargaLaporan.map(function (w, idx) {
      const total = m.sumByWarga[w.id] || 0;
      const entries = m.pemasukan
        .filter(function (i) { return i.jenis === "iuran" && i.id_warga === w.id; })
        .sort(function (a, b) { return String(a.tanggal).localeCompare(String(b.tanggal)); });

      if (mode === "lengkap") {
        const rincian = entries.length
          ? entries.map(function (e) {
              return safePdfText((e.minggu || JJN.tglIndo(e.tanggal)) + ": " + JJN.rupiahShort(e.nominal));
            }).join(", ")
          : "Belum ada setoran";
        return [
          String(idx + 1),
          safePdfText(w.no_rumah),
          safePdfText(w.nama),
          rincian,
          safePdfText(JJN.rupiah(total))
        ];
      }
      return [
        String(idx + 1),
        safePdfText(w.no_rumah),
        safePdfText(w.nama),
        entries.length > 0 ? entries.length + "x setor" : "Belum",
        safePdfText(JJN.rupiah(total))
      ];
    });

    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin },
      head: mode === "lengkap"
        ? [["No", "Rumah", "Nama Warga", "Rincian Setoran", "Total"]]
        : [["No", "Rumah", "Nama Warga", "Status", "Total"]],
      body: wargaRows.length ? wargaRows : [["-", "-", "Belum ada data warga", "-", "Rp0"]],
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: mode === "lengkap" ? 8 : 8.8,
        cellPadding: 2.8,
        textColor: INK,
        lineColor: HAIR,
        lineWidth: 0.2
      },
      headStyles: {
        fillColor: PINE,
        textColor: [251, 248, 241],
        fontStyle: "bold"
      },
      alternateRowStyles: { fillColor: [250, 247, 241] },
      columnStyles: mode === "lengkap"
        ? {
            0: { cellWidth: 9, halign: "center" },
            1: { cellWidth: 16 },
            2: { cellWidth: 42 },
            3: { cellWidth: "auto" },
            4: { cellWidth: 26, halign: "right", fontStyle: "bold" }
          }
        : {
            0: { cellWidth: 10, halign: "center" },
            1: { cellWidth: 20 },
            2: { cellWidth: "auto" },
            3: { cellWidth: 24, halign: "center" },
            4: { cellWidth: 32, halign: "right", fontStyle: "bold" }
          }
    });

    y = doc.lastAutoTable.finalY + 8;

    // 2. Pemasukan Tambahan (jika ada)
    const tambahan = m.pemasukan
      .filter(function (i) { return i.jenis !== "iuran"; })
      .sort(function (a, b) { return String(a.tanggal).localeCompare(String(b.tanggal)); });

    if (tambahan.length > 0) {
      sectionHeading("2. Pemasukan Tambahan (Tunai)", "Subtotal: " + JJN.rupiah(m.subtotalTambahan));
      doc.autoTable({
        startY: y,
        margin: { left: margin, right: margin },
        head: [["Tanggal", "Sumber Pemasukan", "Catatan", "Nominal"]],
        body: tambahan.map(function (t) {
          return [
            safePdfText(JJN.tglIndo(t.tanggal)),
            safePdfText(t.sumber || "Pemasukan Lain"),
            safePdfText(t.catatan || "-"),
            safePdfText(JJN.rupiah(t.nominal))
          ];
        }),
        theme: "grid",
        styles: { font: "helvetica", fontSize: 8.6, cellPadding: 2.6, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
        headStyles: { fillColor: SAGE_INK, textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [246, 250, 247] },
        columnStyles: {
          0: { cellWidth: 25 },
          3: { cellWidth: 30, halign: "right", fontStyle: "bold" }
        }
      });
      y = doc.lastAutoTable.finalY + 8;
    }

    // 3. Rencana Biaya Perjalanan
    const secIdxBudget = tambahan.length > 0 ? "3" : "2";
    sectionHeading(secIdxBudget + ". Rencana Biaya Vs Realisasi", "");
    const budgetRows = m.anggaran.map(function (a) {
      const status = !a.pagu ? "-" : a.pakai > a.pagu
        ? "Lebih " + JJN.rupiah(a.pakai - a.pagu)
        : Math.round((a.pakai / a.pagu) * 100) + "% terpakai";
      return [safePdfText(a.label), safePdfText(JJN.rupiah(a.pakai)), safePdfText(JJN.rupiah(a.pagu)), safePdfText(status)];
    });

    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin },
      head: [["Pos Anggaran", "Realisasi", "Rencana", "Status"]],
      body: budgetRows.length ? budgetRows : [["Belum ada pos anggaran", "-", "-", "-"]],
      theme: "grid",
      styles: { font: "helvetica", fontSize: 8.6, cellPadding: 2.6, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: [74, 83, 76], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [250, 247, 241] },
      columnStyles: {
        1: { cellWidth: 29, halign: "right" },
        2: { cellWidth: 29, halign: "right" },
        3: { cellWidth: 34, halign: "right" }
      }
    });

    y = doc.lastAutoTable.finalY + 8;

    // 4. Catatan Pengeluaran Tunai
    const secIdxOut = tambahan.length > 0 ? "4" : "3";
    sectionHeading(secIdxOut + ". Catatan Pengeluaran Tunai", "Total: " + JJN.rupiah(m.totalKeluar));
    const outSorted = m.pengeluaran.slice().sort(function (a, b) {
      return String(a.tanggal).localeCompare(String(b.tanggal));
    });

    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin },
      head: [["Tanggal", "Kategori", "Uraian", "Nota", "Nominal"]],
      body: outSorted.length
        ? outSorted.map(function (k) {
            return [
              safePdfText(JJN.tglIndo(k.tanggal)),
              safePdfText(k.kategori),
              safePdfText(k.uraian + (k.catatan ? " (" + k.catatan + ")" : "")),
              k.link_nota ? "Ada" : "Tidak",
              safePdfText(JJN.rupiah(k.nominal))
            ];
          })
        : [["-", "-", "Belum ada pengeluaran tercatat", "-", "Rp0"]],
      theme: "grid",
      styles: { font: "helvetica", fontSize: 8.4, cellPadding: 2.6, textColor: INK, lineColor: HAIR, lineWidth: 0.2 },
      headStyles: { fillColor: CLAY_INK, textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [252, 247, 245] },
      columnStyles: {
        0: { cellWidth: 24 },
        1: { cellWidth: 28 },
        3: { cellWidth: 13, halign: "center" },
        4: { cellWidth: 28, halign: "right", fontStyle: "bold" }
      }
    });

    y = doc.lastAutoTable.finalY + 8;

    // Catatan panitia (opsional)
    if (p.catatan_panitia) {
      if (y > pageH - 42) { doc.addPage(); y = 20; }
      const noteLines = doc.splitTextToSize("Catatan Panitia: " + safePdfText(p.catatan_panitia), contentW - 10);
      const boxNoteH = Math.max(12, noteLines.length * 4.5 + 6);
      doc.setFillColor(239, 233, 220);
      doc.roundedRect(margin, y, contentW, boxNoteH, 2, 2, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.6);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      doc.text(noteLines, margin + 5, y + 6.5);
      y += boxNoteH + 8;
    }

    // Kolom tanda tangan
    if (y > pageH - 36) { doc.addPage(); y = 24; }
    const sigTop = y + 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text("Mengetahui,", margin + 24, sigTop, { align: "center" });
    doc.text("Dibuat Oleh,", pageW - margin - 24, sigTop, { align: "center" });

    doc.setDrawColor(HAIR[0], HAIR[1], HAIR[2]);
    doc.line(margin + 4, sigTop + 18, margin + 44, sigTop + 18);
    doc.line(pageW - margin - 44, sigTop + 18, pageW - margin - 4, sigTop + 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(safePdfText(p.nama_ketua || "Ketua RT / Panitia"), margin + 24, sigTop + 23, { align: "center" });
    doc.text(safePdfText(p.nama_bendahara || "Bendahara"), pageW - margin - 24, sigTop + 23, { align: "center" });

    // Footer nomor halaman di setiap halaman
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.8);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(
        safePdfText((p.judul_proyek || "Jalan-Jalan November") + "  |  Transparansi Tunai  |  Halaman " + i + " dari " + totalPages),
        pageW / 2,
        pageH - 8,
        { align: "center" }
      );
    }

    const filename = makeFilename(data, mode);
    const blob = doc.output("blob");
    return { blob: blob, filename: filename };
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  async function sharePdf(data, mode) {
    const result = buildPdfBlob(data, mode);
    const p = data.pengaturan || {};
    let file = null;
    try {
      file = new File([result.blob], result.filename, { type: "application/pdf" });
    } catch (e) {}

    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: "Laporan " + (p.judul_proyek || "Jalan-Jalan November"),
        text: "Laporan terbaru tabungan tunai " + (p.judul_proyek || "Jalan-Jalan November") + " (" + (p.diperbarui || JJN.tglIndo(JJN.todayIso())) + ").",
        files: [file]
      });
      return { action: "shared", filename: result.filename };
    }

    downloadBlob(result.blob, result.filename);
    return { action: "downloaded", filename: result.filename };
  }

  function downloadPdf(data, mode) {
    const result = buildPdfBlob(data, mode);
    downloadBlob(result.blob, result.filename);
    return { action: "downloaded", filename: result.filename };
  }

  window.JJN_PDF = {
    buildPdfBlob: buildPdfBlob,
    sharePdf: sharePdf,
    downloadPdf: downloadPdf
  };
})();
