import {
  badgeHabis,
  badgeStatus,
  catatan,
  chipFilter,
  dropdown,
  el,
  kartu,
  kartuStatistik,
  keadaanGalat,
  keadaanKosong,
  kepalaHalaman,
  rupiah,
  sembunyikanWadah,
  skeletonGrafik,
  skeletonKartuStatistik,
  skeletonTabel,
  tabInteraktif,
  tabel,
  tanggalPendek,
  tombol,
  tutupDialogAnimasi,
} from "./komponen.js";
import { ikon } from "./ikon.js";
import {
  geserTanggal,
  hitungPeriode,
  muatBarang,
  muatItemPenjualan,
  muatKedaluwarsa,
  muatPemakaianPribadi,
  muatPengaturan,
  supplierUtama,
  tanggalDenganHari,
  tanggalJamWIT,
  tanggalPendekWIT,
  tanggalWIT,
  selisihHari,
  statusKedaluwarsa,
} from "./data.js";

const PILIHAN_PERIODE = [
  { id: "hari_ini", label: "Hari ini" },
  { id: "kemarin", label: "Kemarin" },
  { id: "bulan_ini", label: "Bulan ini" },
  { id: "bulan_lalu", label: "Bulan lalu" },
  { id: "rentang", label: "Rentang tanggal" },
];

const PILIHAN_SIMPAN = [
  { id: "ringkasan", label: "Ringkasan" },
  { id: "grafik", label: "Grafik penjualan", perluBanyakHari: true },
  { id: "harian", label: "Penjualan per hari" },
  { id: "produk", label: "Penjualan dan untung per barang" },
  { id: "rincian", label: "Rincian setiap penjualan" },
  { id: "belanja", label: "Daftar belanja per supplier" },
  { id: "pribadi", label: "Pemakaian pribadi" },
  { id: "kedaluwarsa", label: "Barang kedaluwarsa" },
];

const PILIHAN_SIMPAN_AWAL = ["ringkasan", "grafik", "harian", "produk"];
const KUNCI_PILIHAN_SIMPAN = "laporan-pilihan-simpan";

let urutanId = 0;
let bersihkanLaporan = null;
function idBaru(awalan) {
  urutanId += 1;
  return `${awalan}-${urutanId}`;
}

function unduhTeks(namaBerkas, isi, tipe = "text/plain;charset=utf-8") {
  const blob = new Blob([isi], { type: tipe });
  const alamat = URL.createObjectURL(blob);
  const tautan = el("a", {
    atribut: { href: alamat, download: namaBerkas, rel: "noopener" },
  });
  document.body.append(tautan);
  tautan.click();
  tautan.remove();
  window.setTimeout(() => URL.revokeObjectURL(alamat), 2000);
}

function selCsv(nilai) {
  const teks = String(nilai ?? "");
  // Cegah formula dieksekusi spreadsheet saat CSV dibuka.
  const aman = /^[\s]*[=+\-@]/.test(teks) ? `'${teks}` : teks;
  return `"${aman.replace(/"/g, '""')}"`;
}

function barisCsv(...nilai) {
  return nilai.map(selCsv).join(",");
}

function persen(nilai, total) {
  if (!total) return "0%";
  return `${new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 1,
  }).format((nilai / total) * 100)}%`;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(nama, atribut = {}) {
  const node = document.createElementNS(SVG_NS, nama);
  for (const [kunci, nilai] of Object.entries(atribut)) {
    if (nilai !== undefined && nilai !== null) {
      node.setAttribute(kunci, String(nilai));
    }
  }
  return node;
}

function formatSumbuRupiah(nilai) {
  if (nilai === 0) return "0";
  if (nilai >= 1_000_000) {
    return `${new Intl.NumberFormat("id-ID", {
      maximumFractionDigits: 2,
    }).format(nilai / 1_000_000)}jt`;
  }
  return `${new Intl.NumberFormat("id-ID").format(nilai / 1_000)}rb`;
}

function labelTanggalSumbu(tanggal) {
  return tanggalPendek(tanggal).split(" ").slice(0, 2).join(" ");
}

function buatGrafikGaris(seri, labelAkses, animasiAwal = true) {
  const wadah = el("div", { kelas: "grafik-garis" });
  if (seri.length < 2) return wadah;
  let lebarTerakhir = 0;
  let bingkai = 0;
  let balon = null;
  let lepasLuar = null;
  let pernahGambar = !animasiAwal;

  function tutupBalon() {
    if (balon) {
      balon.style.display = "none";
      balon.classList.remove("balon-muncul");
    }
    if (lepasLuar) {
      document.removeEventListener("pointerdown", lepasLuar);
      lepasLuar = null;
    }
  }

  function gambar(lebar) {
    tutupBalon();
    const pertama = !pernahGambar;
    pernahGambar = true;

    const sempit =
      lebar < 520 || window.matchMedia("(max-width: 767px)").matches;
    const tinggi = sempit ? 200 : 340;
    const kiri = sempit ? 48 : 64;
    const kanan = 20;
    const atas = sempit ? 16 : 20;
    const bawah = sempit ? 34 : 44;
    const lebarPlot = lebar - kiri - kanan;
    const tinggiPlot = tinggi - atas - bawah;

    const maksData = Math.max(0, ...seri.map((hari) => hari.nilai));
    const batas = Math.max(50_000, Math.ceil(maksData / 50_000) * 50_000);
    const jumlahTick = batas / 50_000 + 1;

    let langkahLabelY = jumlahTick > 12 ? 2 : 1;
    if (lebar < 520 && jumlahTick / langkahLabelY > 8) langkahLabelY *= 2;

    const posisiY = (nilai) => atas + tinggiPlot - (nilai / batas) * tinggiPlot;
    const posisiX = (indeks) =>
      kiri + (indeks / Math.max(1, seri.length - 1)) * lebarPlot;

    const svg = svgEl("svg", {
      class: "grafik-garis-svg",
      viewBox: `0 0 ${lebar} ${tinggi}`,
      width: "100%",
      height: tinggi,
      role: "group",
      "aria-label": labelAkses,
    });
    // Dipasang lebih dahulu agar lebar teks label bisa diukur.
    wadah.replaceChildren(svg);

    // Garis bantu dan label sumbu rupiah.
    const langkahGaris = 50_000 * langkahLabelY;
    for (let nilai = 0; nilai <= batas; nilai += langkahGaris) {
      const y = posisiY(nilai);
      svg.append(
        svgEl("line", {
          class: "grafik-garis-bantu",
          x1: kiri,
          x2: lebar - kanan,
          y1: y,
          y2: y,
        })
      );

      const label = svgEl("text", {
        class: "grafik-garis-label",
        x: kiri - 10,
        y: y + 4,
        "text-anchor": "end",
      });
      label.textContent = formatSumbuRupiah(nilai);
      svg.append(label);
    }

    // Label tanggal: langkah hari terkecil yang menjaga jarak antar label.
    // Lebar tiap label diukur dari teks sebenarnya (getComputedTextLength).
    const JARAK_MIN_LABEL = 12;
    const LANGKAH_LABEL = [1, 2, 3, 5, 7, 10, 14];
    const indeksTerakhir = seri.length - 1;
    const anchorLabel = (indeks) =>
      indeks === 0 ? "start" : indeks === indeksTerakhir ? "end" : "middle";

    const ukuranLabel = seri.map((hari, indeks) => {
      const label = svgEl("text", {
        class: "grafik-garis-label grafik-garis-label-x",
        x: posisiX(indeks),
        y: tinggi - 14,
        "text-anchor": anchorLabel(indeks),
      });
      label.textContent = labelTanggalSumbu(hari.tanggal);
      svg.append(label);

      let lebarLabel = 0;
      try {
        lebarLabel =
          typeof label.getComputedTextLength === "function"
            ? label.getComputedTextLength()
            : label.getBBox().width;
      } catch {
        lebarLabel = 0;
      }
      if (!lebarLabel) lebarLabel = labelTanggalSumbu(hari.tanggal).length * 6.6;
      return { node: label, lebar: lebarLabel };
    });

    function tepiLabel(indeks) {
      const x = posisiX(indeks);
      const lebarLabel = ukuranLabel[indeks].lebar;
      const anchor = anchorLabel(indeks);
      const kiri =
        anchor === "start" ? x : anchor === "end" ? x - lebarLabel : x - lebarLabel / 2;
      return { kiri, kanan: kiri + lebarLabel };
    }

    function indeksUntukLangkah(langkah) {
      const hasil = [];
      for (let i = 0; i < seri.length; i += langkah) hasil.push(i);
      if (hasil[hasil.length - 1] !== indeksTerakhir) hasil.push(indeksTerakhir);
      return hasil;
    }

    function langkahMuat(langkah) {
      const daftar = indeksUntukLangkah(langkah);
      for (let i = 1; i < daftar.length; i += 1) {
        const sebelumnya = tepiLabel(daftar[i - 1]);
        const sekarang = tepiLabel(daftar[i]);
        if (sekarang.kiri - sebelumnya.kanan < JARAK_MIN_LABEL) return false;
      }
      return true;
    }

    let indeksLabel = null;
    for (const langkah of LANGKAH_LABEL) {
      if (langkahMuat(langkah)) {
        indeksLabel = indeksUntukLangkah(langkah);
        break;
      }
    }
    if (!indeksLabel) indeksLabel = indeksUntukLangkah(LANGKAH_LABEL[LANGKAH_LABEL.length - 1]);

    // Label pertama dan terakhir selalu tampil; label tengah yang terlalu
    // dekat dengan label terakhir disembunyikan.
    const tepiTerakhir = tepiLabel(indeksTerakhir);
    indeksLabel = indeksLabel.filter(
      (indeks) =>
        indeks === 0 ||
        indeks === indeksTerakhir ||
        tepiTerakhir.kiri - tepiLabel(indeks).kanan >= JARAK_MIN_LABEL
    );

    const labelTampil = new Set(indeksLabel);
    ukuranLabel.forEach((label, indeks) => {
      if (!labelTampil.has(indeks)) label.node.remove();
    });

    const titik = seri.map((hari, indeks) => ({
      ...hari,
      x: posisiX(indeks),
      y: posisiY(hari.nilai),
    }));

    const jalur = titik
      .map((hari, indeks) => `${indeks ? "L" : "M"}${hari.x} ${hari.y}`)
      .join(" ");
    const jalurNode = svgEl("path", {
      class: `grafik-garis-jalur ${pertama ? "jalur-muncul" : "garis-pindah"}`,
      d: jalur,
      pathLength: 1,
      "vector-effect": "non-scaling-stroke",
    });
    svg.append(jalurNode);

    titik.forEach((hari, indeks) => {
      const node = svgEl("circle", {
        class: `grafik-garis-titik ${pertama ? "titik-muncul" : "titik-pindah"}`,
        cx: hari.x,
        cy: hari.y,
        r: 3.5,
        "vector-effect": "non-scaling-stroke",
      });
      if (pertama) {
        const jeda = Math.round((indeks / Math.max(1, titik.length - 1)) * 2000);
        node.style.setProperty("--jeda", `${jeda}ms`);
      }
      svg.append(node);
    });

    const balonGrafik = svgEl("g", { class: "grafik-garis-balons" });
    const balonLatar = svgEl("rect", {
      class: "grafik-garis-balons-latar",
      rx: 8,
      ry: 8,
    });
    const balonTanggal = svgEl("text", {
      class: "grafik-garis-balons-tanggal",
    });
    const balonNilai = svgEl("text", {
      class: "grafik-garis-balons-nilai",
    });
    balonGrafik.append(balonLatar, balonTanggal, balonNilai);
    balonGrafik.style.display = "none";
    balon = balonGrafik;

    function tampilkanBalon(indeks) {
      const hari = titik[indeks];
      const lebarBalon = 148;
      const tinggiBalon = 48;
      const bx = Math.min(
        Math.max(hari.x - lebarBalon / 2, kiri),
        lebar - kanan - lebarBalon
      );
      let by = hari.y - tinggiBalon - 12;
      if (by < atas) {
        by = Math.min(hari.y + 12, tinggi - bawah - tinggiBalon);
      }
      by = Math.max(atas, by);

      balonLatar.setAttribute("x", bx);
      balonLatar.setAttribute("y", by);
      balonLatar.setAttribute("width", lebarBalon);
      balonLatar.setAttribute("height", tinggiBalon);
      balonTanggal.setAttribute("x", bx + 10);
      balonTanggal.setAttribute("y", by + 18);
      balonNilai.setAttribute("x", bx + 10);
      balonNilai.setAttribute("y", by + 36);
      balonTanggal.textContent = tanggalPendek(hari.tanggal);
      balonNilai.textContent = rupiah(hari.nilai);
      balon.style.display = "";
      balon.classList.remove("balon-muncul");
      void balon.getBoundingClientRect();
      balon.classList.add("balon-muncul");

      if (!lepasLuar) {
        lepasLuar = (event) => {
          const sasaran = event.target;
          if (
            !(sasaran instanceof Element) ||
            !wadah.contains(sasaran) ||
            !sasaran.closest(".grafik-garis-area")
          ) {
            tutupBalon();
          }
        };
        document.addEventListener("pointerdown", lepasLuar);
      }
    }

    const lebarSlot = lebarPlot / Math.max(1, seri.length - 1);
    titik.forEach((hari, indeks) => {
      const xAwal = indeks === 0 ? kiri : hari.x - lebarSlot / 2;
      const xAkhir = indeks === seri.length - 1 ? lebar - kanan : hari.x + lebarSlot / 2;
      const area = svgEl("rect", {
        class: "grafik-garis-area",
        x: xAwal,
        y: atas,
        width: Math.max(2, xAkhir - xAwal),
        height: tinggiPlot,
        tabindex: "0",
        role: "button",
        "aria-label": `${tanggalPendek(hari.tanggal)}, penjualan ${rupiah(hari.nilai)}`,
      });
      area.addEventListener("click", () => tampilkanBalon(indeks));
      area.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          tampilkanBalon(indeks);
        } else if (event.key === "Escape") {
          tutupBalon();
        }
      });
      svg.append(area);
    });

    svg.append(balonGrafik);
  }

  function ukur() {
    if (!wadah.isConnected) return;
    const lebar = Math.max(280, Math.round(wadah.getBoundingClientRect().width));
    if (lebar === lebarTerakhir) return;
    lebarTerakhir = lebar;
    gambar(lebar);
  }

  function jadwalkan() {
    window.cancelAnimationFrame(bingkai);
    bingkai = window.requestAnimationFrame(ukur);
  }

  jadwalkan();
  // Ukur ulang setelah font selesai dimuat agar lebar label tetap benar.
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!wadah.isConnected) return;
      lebarTerakhir = 0;
      jadwalkan();
    });
  }
  if (typeof ResizeObserver === "function") {
    const pengamat = new ResizeObserver(() => {
      if (!wadah.isConnected) {
        pengamat.disconnect();
        return;
      }
      jadwalkan();
    });
    pengamat.observe(wadah);
  } else {
    window.addEventListener("resize", jadwalkan);
  }

  return wadah;
}

function statusStok(stok, batas) {
  if (stok === 0) return "habis";
  if (stok <= batas) return "menipis";
  return null;
}

/** Bulatan kecil bernomor untuk jumlah produk yang perlu dibeli. */
function lencanaJumlah(jumlah) {
  return el("span", {
    kelas: "lencana-jumlah",
    teks: String(jumlah),
    atribut: { "aria-label": `${jumlah} produk perlu dibeli` },
  });
}

/** Satu baris padat hari pada Rekap per hari versi mobile. */
function kartuHarianMobile(hari) {
  return el(
    "article",
    { kelas: "harian-baris" },
    el(
      "div",
      { kelas: "harian-kiri" },
      el("span", {
        kelas: "harian-tanggal",
        teks: tanggalDenganHari(hari.tanggal),
      }),
      el("span", {
        kelas: "harian-jumlah",
        teks: `${hari.transaksi} penjualan`,
      })
    ),
    el(
      "div",
      { kelas: "harian-kanan" },
      el("strong", { kelas: "harian-omzet", teks: rupiah(hari.omzet) }),
      el("span", {
        kelas: "harian-untung",
        teks: `Untung ${rupiah(hari.laba)}`,
      })
    )
  );
}

/** Label kelompok 5 hari: 1–5 untuk periode bulan, tanggal untuk rentang. */
function labelKelompokHarian(mulaiIso, selesaiIso, jenisPeriode) {
  if (!mulaiIso || !selesaiIso) return "";

  const hariMulai = Number(mulaiIso.slice(8, 10));
  const hariSelesai = Number(selesaiIso.slice(8, 10));

  if (jenisPeriode === "bulan_ini" || jenisPeriode === "bulan_lalu") {
    return hariMulai === hariSelesai
      ? String(hariMulai)
      : `${hariMulai}–${hariSelesai}`;
  }

  const awal = tanggalPendek(mulaiIso).split(" ");
  const akhir = tanggalPendek(selesaiIso).split(" ");

  if (mulaiIso === selesaiIso) return `${awal[0]} ${awal[1]}`;
  if (awal[1] === akhir[1] && awal[2] === akhir[2]) {
    return `${awal[0]}–${akhir[0]} ${awal[1]}`;
  }
  return `${awal[0]} ${awal[1]} – ${akhir[0]} ${akhir[1]} ${akhir[2]}`;
}

function bacaPilihanSimpan() {
  try {
    const mentah = window.localStorage.getItem(KUNCI_PILIHAN_SIMPAN);
    if (mentah === null) return PILIHAN_SIMPAN_AWAL.slice();
    const nilai = JSON.parse(mentah);
    if (!Array.isArray(nilai)) return PILIHAN_SIMPAN_AWAL.slice();
    const sah = nilai.filter(
      (id) =>
        typeof id === "string" &&
        PILIHAN_SIMPAN.some((pilihan) => pilihan.id === id)
    );
    if (sah.length !== nilai.length) return PILIHAN_SIMPAN_AWAL.slice();
    return [...new Set(sah)];
  } catch {
    return PILIHAN_SIMPAN_AWAL.slice();
  }
}

function simpanPilihanSimpan(pilihan) {
  try {
    window.localStorage.setItem(KUNCI_PILIHAN_SIMPAN, JSON.stringify(pilihan));
  } catch {
    // Penyimpanan pilihan bersifat tambahan; kegagalan tidak menghalangi PDF.
  }
}

function keteranganPeriode(periode) {
  const tanggal =
    periode.mulaiTanggal === periode.selesaiTanggal
      ? tanggalPendekWIT(periode.mulaiTanggal)
      : `${tanggalPendekWIT(periode.mulaiTanggal)} – ${tanggalPendekWIT(
          periode.selesaiTanggal
        )}`;
  return `${periode.label} · ${tanggal} WIT`;
}

function namaBerkasPeriode(periode) {
  const label = String(periode.label || "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  return (
    label || `${periode.mulaiTanggal}_${periode.selesaiTanggal}`
  );
}

function selCetak(isi, kelas = "") {
  const td = el("td", { kelas });
  if (isi instanceof Node) td.append(isi);
  else if (isi !== undefined && isi !== null) td.textContent = String(isi);
  return td;
}

function tambahBarisCetak(tbody, daftarSel, kelas = "") {
  const baris = el("tr", { kelas });
  for (const sel of daftarSel) {
    const data =
      sel instanceof Node || typeof sel === "string" || typeof sel === "number"
        ? { isi: sel }
        : sel || {};
    baris.append(selCetak(data.isi, data.kelas || ""));
  }
  tbody.append(baris);
}

function tabelCetak({ kepala, baris = [], total = null, kelas = "" }) {
  const thead = el(
    "thead",
    {},
    el(
      "tr",
      {},
      ...kepala.map((judul) => {
        const data = typeof judul === "string" ? { teks: judul } : judul;
        return el("th", { kelas: data.kelas || "", teks: data.teks });
      })
    )
  );
  const tbody = el("tbody", {});

  if (baris.length === 0) {
    tbody.append(
      el(
        "tr",
        {},
        el("td", {
          kelas: "cetak-kosong",
          atribut: { colspan: String(kepala.length) },
          teks: "Tidak ada data",
        })
      )
    );
  } else {
    for (const isiBaris of baris) {
      const data = Array.isArray(isiBaris) ? { sel: isiBaris } : isiBaris;
      tambahBarisCetak(tbody, data.sel, data.kelas || "");
    }
    if (total) {
      const dataTotal = Array.isArray(total) ? { sel: total } : total;
      tambahBarisCetak(tbody, dataTotal.sel, "cetak-total");
    }
  }

  return el("table", { kelas: ["cetak-tabel", kelas].join(" ").trim() }, thead, tbody);
}

function bagianCetak(judul, ...isi) {
  return el(
    "section",
    { kelas: "cetak-bagian" },
    el("h2", { teks: judul }),
    ...isi
  );
}

function buatGrafikCetak(seri) {
  if (seri.length < 2) {
    return el("p", { kelas: "cetak-kosong", teks: "Tidak ada data" });
  }

  const lebar = 720;
  const tinggi = 280;
  const kiri = 72;
  const kanan = 20;
  const atas = 16;
  const bawah = 40;
  const lebarPlot = lebar - kiri - kanan;
  const tinggiPlot = tinggi - atas - bawah;
  const maksData = Math.max(0, ...seri.map((hari) => hari.nilai));
  const batas = Math.max(50_000, Math.ceil(maksData / 50_000) * 50_000);
  const jumlahTick = batas / 50_000 + 1;
  const langkahLabelY = jumlahTick > 12 ? 2 : 1;
  const posisiY = (nilai) => atas + tinggiPlot - (nilai / batas) * tinggiPlot;
  const posisiX = (indeks) =>
    kiri + (indeks / Math.max(1, seri.length - 1)) * lebarPlot;

  const svg = svgEl("svg", {
    class: "cetak-grafik-svg",
    viewBox: `0 0 ${lebar} ${tinggi}`,
    width: "100%",
    height: tinggi,
    role: "img",
    "aria-label": "Grafik penjualan",
  });

  for (let nilai = 0; nilai <= batas; nilai += 50_000 * langkahLabelY) {
    const y = posisiY(nilai);
    svg.append(
      svgEl("line", {
        class: "cetak-grafik-bantu",
        x1: kiri,
        x2: lebar - kanan,
        y1: y,
        y2: y,
      })
    );
    const label = svgEl("text", {
      class: "cetak-grafik-label",
      x: kiri - 10,
      y: y + 4,
      "text-anchor": "end",
    });
    label.textContent = formatSumbuRupiah(nilai);
    svg.append(label);
  }

  const maksLabelX = 12;
  const langkahX = Math.max(1, Math.ceil(seri.length / maksLabelX));
  const indeksLabel = [];
  for (let i = 0; i < seri.length; i += langkahX) indeksLabel.push(i);
  const indeksTerakhir = indeksLabel[indeksLabel.length - 1];
  if (indeksTerakhir !== seri.length - 1) {
    const terakhir = seri.length - 1;
    if (
      terakhir - indeksTerakhir >=
      Math.max(2, Math.ceil(langkahX * 0.75))
    ) {
      indeksLabel.push(terakhir);
    }
  }

  for (const indeks of indeksLabel) {
    const label = svgEl("text", {
      class: "cetak-grafik-label",
      x: posisiX(indeks),
      y: tinggi - 14,
      "text-anchor":
        indeks === 0 ? "start" : indeks === seri.length - 1 ? "end" : "middle",
    });
    label.textContent = labelTanggalSumbu(seri[indeks].tanggal);
    svg.append(label);
  }

  const titik = seri.map((hari, indeks) => ({
    ...hari,
    x: posisiX(indeks),
    y: posisiY(hari.nilai),
  }));
  svg.append(
    svgEl("path", {
      class: "cetak-grafik-jalur",
      d: titik
        .map((hari, indeks) => `${indeks ? "L" : "M"}${hari.x} ${hari.y}`)
        .join(" "),
    })
  );
  for (const hari of titik) {
    svg.append(
      svgEl("circle", {
        class: "cetak-grafik-titik",
        cx: hari.x,
        cy: hari.y,
        r: 2.8,
      })
    );
  }

  return el("div", { kelas: "cetak-grafik" }, svg);
}

function rincianTransaksi(data) {
  const peta = new Map();
  for (const item of data.items) {
    const trx = item.transaksi;
    if (!trx || trx.status !== "selesai") continue;
    let baris = peta.get(trx.id);
    if (!baris) {
      baris = {
        id: trx.id,
        nomor: trx.nomor,
        waktu: trx.waktu,
        total: Number(trx.total) || 0,
        barang: new Map(),
      };
      peta.set(trx.id, baris);
    }
    baris.barang.set(
      item.nama_barang,
      (baris.barang.get(item.nama_barang) || 0) + Number(item.jumlah || 0)
    );
  }

  return Array.from(peta.values()).sort((a, b) => {
    const waktu = String(a.waktu).localeCompare(String(b.waktu));
    if (waktu !== 0) return waktu;
    return Number(a.nomor) - Number(b.nomor);
  });
}

function buatDokumenCetak(data, pilihan) {
  const terpilih = new Set(pilihan);
  const wadah = el("div", { kelas: "cetak-laporan" });

  wadah.append(
    el(
      "header",
      { kelas: "cetak-kop" },
      el("h1", { teks: "Laporan Penjualan" }),
      el("p", { kelas: "cetak-kop-kios", teks: "Kios AULIA ZA" }),
      el("p", { teks: `Periode: ${keteranganPeriode(data.periode)}` }),
      el("p", { teks: `Dicetak pada: ${tanggalJamWIT(new Date())}` })
    )
  );

  if (terpilih.has("ringkasan")) {
    wadah.append(
      bagianCetak(
        "Ringkasan",
        tabelCetak({
          kepala: ["Keterangan", { teks: "Nilai", kelas: "cetak-kanan" }],
          baris: [
            [
              "Penjualan",
              { isi: rupiah(data.omzet), kelas: "cetak-kanan" },
            ],
            ["Untung", { isi: rupiah(data.laba), kelas: "cetak-kanan" }],
            [
              "Jumlah penjualan",
              { isi: String(data.transaksi.length), kelas: "cetak-kanan" },
            ],
          ],
        })
      )
    );
  }

  if (terpilih.has("grafik") && data.harian.length > 1) {
    wadah.append(
      bagianCetak(
        "Grafik penjualan",
        buatGrafikCetak(
          data.harian.map((hari) => ({
            tanggal: hari.tanggal,
            nilai: hari.omzet,
          }))
        )
      )
    );
  }

  if (terpilih.has("harian")) {
    let jumlah = 0;
    let omzet = 0;
    let laba = 0;
    const baris =
      data.items.length === 0
        ? []
        : data.harian.map((hari) => {
            jumlah += hari.transaksi;
            omzet += hari.omzet;
            laba += hari.laba;
            return [
              tanggalDenganHari(hari.tanggal),
              { isi: String(hari.transaksi), kelas: "cetak-kanan" },
              { isi: rupiah(hari.omzet), kelas: "cetak-kanan" },
              { isi: rupiah(hari.laba), kelas: "cetak-kanan" },
            ];
          });

    wadah.append(
      bagianCetak(
        "Penjualan per hari",
        tabelCetak({
          kepala: [
            "Tanggal",
            { teks: "Jumlah penjualan", kelas: "cetak-kanan" },
            { teks: "Penjualan", kelas: "cetak-kanan" },
            { teks: "Untung", kelas: "cetak-kanan" },
          ],
          baris,
          total: [
            "Total",
            { isi: String(jumlah), kelas: "cetak-kanan" },
            { isi: rupiah(omzet), kelas: "cetak-kanan" },
            { isi: rupiah(laba), kelas: "cetak-kanan" },
          ],
        })
      )
    );
  }

  if (terpilih.has("produk")) {
    const produk = data.produk.slice().sort(
      (a, b) =>
        b.omzet - a.omzet ||
        b.terjual - a.terjual ||
        a.nama.localeCompare(b.nama, "id")
    );
    let terjual = 0;
    let omzet = 0;
    let laba = 0;
    const baris = produk.map((item) => {
      terjual += item.terjual;
      omzet += item.omzet;
      laba += item.laba;
      return [
        item.nama,
        { isi: String(item.terjual), kelas: "cetak-kanan" },
        { isi: rupiah(item.omzet), kelas: "cetak-kanan" },
        { isi: rupiah(item.laba), kelas: "cetak-kanan" },
      ];
    });

    wadah.append(
      bagianCetak(
        "Penjualan dan untung per barang",
        tabelCetak({
          kepala: [
            "Barang",
            { teks: "Terjual", kelas: "cetak-kanan" },
            { teks: "Penjualan", kelas: "cetak-kanan" },
            { teks: "Untung", kelas: "cetak-kanan" },
          ],
          baris,
          total: [
            "Total",
            { isi: String(terjual), kelas: "cetak-kanan" },
            { isi: rupiah(omzet), kelas: "cetak-kanan" },
            { isi: rupiah(laba), kelas: "cetak-kanan" },
          ],
        })
      )
    );
  }

  if (terpilih.has("rincian")) {
    const baris = rincianTransaksi(data).map((trx) => [
      String(trx.nomor),
      tanggalJamWIT(trx.waktu),
      Array.from(trx.barang.entries())
        .map(([nama, jumlah]) => `${nama} ×${jumlah}`)
        .join(", "),
      { isi: rupiah(trx.total), kelas: "cetak-kanan" },
    ]);

    wadah.append(
      bagianCetak(
        "Rincian setiap penjualan",
        tabelCetak({
          kepala: [
            "Nomor",
            "Tanggal dan jam",
            "Barang",
            { teks: "Total", kelas: "cetak-kanan" },
          ],
          baris,
        })
      )
    );
  }

  if (terpilih.has("belanja")) {
    const isi = [];
    if (data.belanja.length === 0) {
      isi.push(
        tabelCetak({
          kepala: [
            "Barang",
            { teks: "Stok sekarang", kelas: "cetak-kanan" },
            { teks: "Batas", kelas: "cetak-kanan" },
            "Jumlah beli",
          ],
          baris: [],
        })
      );
    } else {
      for (const grup of data.belanja) {
        isi.push(el("h3", { kelas: "cetak-subjudul", teks: grup.supplier }));
        isi.push(
          tabelCetak({
            kepala: [
              "Barang",
              { teks: "Stok sekarang", kelas: "cetak-kanan" },
              { teks: "Batas", kelas: "cetak-kanan" },
              "Jumlah beli",
            ],
            baris: grup.barang.map((barang) => {
              const status = statusStok(barang.stok, barang.batas_menipis) || "menipis";
              return [
                barang.nama,
                {
                  isi: el("strong", {
                    teks:
                      status === "habis" ? "Habis" : `${barang.stok} unit · Menipis`,
                  }),
                  kelas: "cetak-kanan",
                },
                {
                  isi: `${barang.batas_menipis} unit`,
                  kelas: "cetak-kanan",
                },
                "",
              ];
            }),
          })
        );
      }
    }

    wadah.append(bagianCetak("Daftar belanja per supplier", ...isi));
  }

  if (terpilih.has("pribadi")) {
    let jumlah = 0;
    let nilai = 0;
    const baris = data.pribadi.map((item) => {
      const subtotal = item.jumlah * item.harga_beli;
      jumlah += item.jumlah;
      nilai += subtotal;
      return [
        tanggalPendekWIT(tanggalWIT(new Date(item.waktu))),
        item.nama_barang,
        { isi: String(item.jumlah), kelas: "cetak-kanan" },
        { isi: rupiah(subtotal), kelas: "cetak-kanan" },
      ];
    });

    wadah.append(
      bagianCetak(
        "Pemakaian pribadi",
        tabelCetak({
          kepala: [
            "Tanggal",
            "Barang",
            { teks: "Jumlah", kelas: "cetak-kanan" },
            { teks: "Nilai", kelas: "cetak-kanan" },
          ],
          baris,
          total: [
            "Total",
            "",
            { isi: String(jumlah), kelas: "cetak-kanan" },
            { isi: rupiah(nilai), kelas: "cetak-kanan" },
          ],
        })
      )
    );
  }

  if (terpilih.has("kedaluwarsa")) {
    let sisa = 0;
    let nilaiKerugian = 0;
    const baris = data.kedaluwarsa.map((item) => {
      const subtotal = item.sisa * item.harga_beli;
      const status = statusKedaluwarsa(
        item.tanggal_kedaluwarsa,
        data.pengaturan.hariKedaluwarsa
      );
      sisa += item.sisa;
      if (status?.selisih < 0) nilaiKerugian += subtotal;
      return [
        item.nama_barang,
        tanggalPendekWIT(item.tanggal_kedaluwarsa),
        { isi: String(item.sisa), kelas: "cetak-kanan" },
        { isi: rupiah(subtotal), kelas: "cetak-kanan" },
        status?.label || "",
      ];
    });

    wadah.append(
      bagianCetak(
        "Barang kedaluwarsa",
        tabelCetak({
          kepala: [
            "Barang",
            "Tanggal kedaluwarsa",
            { teks: "Sisa", kelas: "cetak-kanan" },
            { teks: "Nilai", kelas: "cetak-kanan" },
            "Status",
          ],
          baris,
          total: [
            "Total",
            "",
            { isi: String(sisa), kelas: "cetak-kanan" },
            { isi: rupiah(nilaiKerugian), kelas: "cetak-kanan" },
            "",
          ],
        })
      )
    );
  }

  return wadah;
}

function cetakLaporan(data, pilihan) {
  const judulAsli = document.title;
  const lama = document.querySelector(".cetak-laporan");
  if (lama) lama.remove();

  const dokumen = buatDokumenCetak(data, pilihan);
  document.body.append(dokumen);
  document.body.classList.add("mencetak-laporan");
  document.title = `Laporan-Kios-AULIA-ZA_${namaBerkasPeriode(data.periode)}`;

  let selesai = false;
  let waktuCadangan = 0;
  const pulihkan = () => {
    if (selesai) return;
    selesai = true;
    document.title = judulAsli;
    dokumen.remove();
    document.body.classList.remove("mencetak-laporan");
    window.clearTimeout(waktuCadangan);
    window.removeEventListener("afterprint", pulihkan);
  };

  window.addEventListener("afterprint", pulihkan, { once: true });
  waktuCadangan = window.setTimeout(pulihkan, 60_000);

  try {
    window.print();
  } catch (galat) {
    pulihkan();
    throw galat;
  }
}

function salinTeks(teks) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(teks);
  }

  return new Promise((resolve, reject) => {
    const area = el("textarea", {
      atribut: { readonly: "readonly" },
      kelas: "sr-only",
    });
    area.value = teks;
    document.body.append(area);
    area.select();
    try {
      const berhasil = document.execCommand("copy");
      area.remove();
      if (berhasil) resolve();
      else reject(new Error("Salin tidak didukung browser ini."));
    } catch (galat) {
      area.remove();
      reject(galat);
    }
  });
}

function buatHalamanLaporan() {
  const hariIni = tanggalWIT();
  const mediaMobile = window.matchMedia("(max-width: 767px)");
  const state = {
    periode: "hari_ini",
    mulaiRentang: hariIni,
    selesaiRentang: hariIni,
    memuat: true,
    data: null,
    jumlahBeli: new Map(),
    tab: "penjualan",
  };

  let waktuPesan = null;
  let sudahHitungAngka = false;
  let grafikSudahTampil = false;
  const fragmen = document.createDocumentFragment();
  const kepala = kepalaHalaman("Laporan", "Penjualan, untung, dan stok kios.");
  const isi = el("div", { kelas: "isi-halaman" });
  const pesanWadah = el("div", { kelas: "pesan-wadah" });
  const periodeWadah = el("div");
  const laporanWadah = el("div", { kelas: "tumpuk" });
  isi.append(pesanWadah, periodeWadah, laporanWadah);
  fragmen.append(kepala, isi);

  function tampilkanPesan(teks) {
    window.clearTimeout(waktuPesan);
    pesanWadah.replaceChildren(
      el(
        "div",
        { kelas: "pesan-sukses", atribut: { role: "status", "aria-live": "polite" } },
        teks
      )
    );
    waktuPesan = window.setTimeout(() => {
      sembunyikanWadah(pesanWadah);
    }, 3000);
  }

  function periodeAktif() {
    return hitungPeriode(state.periode, {
      mulai: state.mulaiRentang,
      selesai: state.selesaiRentang,
    });
  }

  function buatKartuPeriode() {
    const tombolPeriode = PILIHAN_PERIODE.map((item) => {
      const chip = chipFilter(item.label, item.id === state.periode);
      chip.dataset.periode = item.id;
      chip.addEventListener("click", () => {
        if (state.memuat) return;
        state.periode = item.id;
        if (item.id !== "rentang") {
          void muatLaporan();
        } else {
          gambarPeriode();
        }
      });
      return chip;
    });

    const wadahRentang = el("div", { kelas: "laporan-rentang" });
    if (state.periode === "rentang") {
      const mulaiId = idBaru("laporan-mulai");
      const selesaiId = idBaru("laporan-selesai");
      const mulai = el("input", {
        kelas: "input",
        atribut: { id: mulaiId, type: "date", value: state.mulaiRentang, max: hariIni },
      });
      const selesai = el("input", {
        kelas: "input",
        atribut: { id: selesaiId, type: "date", value: state.selesaiRentang, max: hariIni },
      });
      const terapkan = tombol("Terapkan", {
        jenis: "sekunder",
        kecil: true,
        atribut: { type: "button" },
      });
      terapkan.classList.add("tombol-terapkan");
      terapkan.addEventListener("click", () => {
        if (state.memuat) return;
        if (!mulai.value || !selesai.value) {
          tampilkanPesan("Isi tanggal mulai dan tanggal selesai.");
          return;
        }
        state.mulaiRentang = mulai.value;
        state.selesaiRentang = selesai.value;
        void muatLaporan();
      });
      wadahRentang.append(
        el(
          "div",
          { kelas: "bidang" },
          el("label", {
            kelas: "label-bidang",
            teks: "Mulai",
            atribut: { for: mulaiId },
          }),
          mulai
        ),
        el(
          "div",
          { kelas: "bidang" },
          el("label", {
            kelas: "label-bidang",
            teks: "Selesai",
            atribut: { for: selesaiId },
          }),
          selesai
        ),
        terapkan
      );
    }

    const tombolSimpan = tombol("Simpan laporan", {
      ikonNama: "unduh",
      atribut: { type: "button" },
    });
    tombolSimpan.disabled = !state.data;
    tombolSimpan.addEventListener("click", () => bukaPilihanSimpan());

    return kartu(
      { judul: "Periode laporan" },
      el(
        "div",
        { kelas: "laporan-periode" },
        el("div", { kelas: "filter-baris" }, ...tombolPeriode),
        el("div", { kelas: "toolbar-aksi" }, tombolSimpan)
      ),
      wadahRentang
    );
  }

  function gambarPeriode() {
    periodeWadah.replaceChildren(buatKartuPeriode());
  }

  function bukaPilihanSimpan() {
    if (!state.data) return;

    const opsiTampil = PILIHAN_SIMPAN.filter(
      (opsi) => !opsi.perluBanyakHari || state.data.harian.length > 1
    );
    const tersimpan = new Set(bacaPilihanSimpan());
    const judulId = idBaru("judul-simpan-laporan");
    const dialog = el("dialog", { kelas: "dialog dialog-simpan" });
    const pembungkus = el("div", { kelas: "dialog-form" });
    const tombolTutup = el("button", {
      kelas: "dialog-tutup",
      teks: "×",
      atribut: { type: "button", "aria-label": "Tutup" },
    });
    const tombolPdf = tombol("Buat PDF", {
      jenis: "utama",
      ikonNama: "cetak",
      atribut: { type: "button" },
    });
    const unduh = tombol("Unduh CSV", {
      jenis: "sekunder",
      ikonNama: "unduh",
      atribut: { type: "button" },
    });
    const batal = tombol("Batal", {
      jenis: "sekunder",
      atribut: { type: "button" },
    });
    const pilihSemua = el("button", {
      kelas: "tombol-teks",
      teks: "Pilih semua",
      atribut: { type: "button" },
    });
    const kosongkan = el("button", {
      kelas: "tombol-teks",
      teks: "Kosongkan",
      atribut: { type: "button" },
    });

    const kotakPilihan = [];
    const daftarPilihan = el("div", {
      kelas: "simpan-pilihan",
      atribut: { role: "group", "aria-label": "Pilihan laporan" },
    });

    for (const opsi of opsiTampil) {
      const inputId = idBaru(`simpan-${opsi.id}`);
      const input = el("input", {
        atribut: { id: inputId, type: "checkbox", value: opsi.id },
      });
      input.checked = tersimpan.has(opsi.id);
      input.addEventListener("change", () => perbaruiPilihan(true));
      kotakPilihan.push(input);
      daftarPilihan.append(
        el(
          "label",
          { kelas: "simpan-pilihan-baris", atribut: { for: inputId } },
          input,
          el("span", { teks: opsi.label })
        )
      );
    }

    function pilihanTerpilih() {
      return kotakPilihan.filter((input) => input.checked).map((input) => input.value);
    }

    function simpanPilihanSaatIni() {
      simpanPilihanSimpan(
        PILIHAN_SIMPAN.filter((opsi) => tersimpan.has(opsi.id)).map(
          (opsi) => opsi.id
        )
      );
    }

    function perbaruiPilihan(catat = false) {
      for (const input of kotakPilihan) {
        if (input.checked) tersimpan.add(input.value);
        else tersimpan.delete(input.value);
      }
      tombolPdf.disabled = pilihanTerpilih().length === 0;
      if (catat) simpanPilihanSaatIni();
    }

    pilihSemua.addEventListener("click", () => {
      for (const input of kotakPilihan) input.checked = true;
      for (const opsi of PILIHAN_SIMPAN) tersimpan.add(opsi.id);
      perbaruiPilihan(true);
    });
    kosongkan.addEventListener("click", () => {
      for (const input of kotakPilihan) input.checked = false;
      tersimpan.clear();
      perbaruiPilihan(true);
    });

    const kepalaDialog = el(
      "div",
      { kelas: "dialog-kepala" },
      el(
        "div",
        {},
        el("h2", {
          kelas: "dialog-judul",
          teks: "Simpan laporan",
          atribut: { id: judulId },
        })
      ),
      tombolTutup
    );
    const isiDialog = el(
      "div",
      { kelas: "dialog-isi" },
      el(
        "p",
        { kelas: "simpan-periode" },
        el("strong", { teks: "Periode:" }),
        ` ${keteranganPeriode(state.data.periode)}`
      ),
      el("div", { kelas: "simpan-pilihan-aksi" }, pilihSemua, kosongkan),
      daftarPilihan
    );
    const aksiDialog = el("div", { kelas: "dialog-aksi" }, batal, unduh, tombolPdf);

    function tutup() {
      tutupDialogAnimasi(dialog);
    }

    tombolTutup.addEventListener("click", tutup);
    batal.addEventListener("click", tutup);
    unduh.addEventListener("click", () => {
      tutup();
      unduhCsv();
    });
    tombolPdf.addEventListener("click", () => {
      const terpilih = pilihanTerpilih();
      if (terpilih.length === 0) return;
      perbaruiPilihan(true);
      // Tutup langsung agar dialog tidak ikut tercetak.
      if (dialog.open) dialog.close();
      cetakLaporan(state.data, terpilih);
    });
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      tutup();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) tutup();
    });

    perbaruiPilihan();
    pembungkus.append(kepalaDialog, isiDialog, aksiDialog);
    dialog.append(pembungkus);
    dialog.setAttribute("aria-labelledby", judulId);
    isi.append(dialog);
    dialog.showModal();
  }

  function transaksiDariItem(items) {
    const peta = new Map();
    for (const item of items) {
      const trx = item.transaksi;
      if (!trx) continue;
      peta.set(trx.id, trx);
    }
    return Array.from(peta.values());
  }

  function hitungHarian(items, periode) {
    const peta = new Map();
    let kursor = periode.mulaiTanggal;
    while (kursor <= periode.selesaiTanggal) {
      peta.set(kursor, { tanggal: kursor, transaksi: new Set(), omzet: 0, laba: 0 });
      kursor = geserTanggal(kursor, 1);
    }

    for (const item of items) {
      const tanggal = tanggalWIT(new Date(item.transaksi.waktu));
      const baris = peta.get(tanggal);
      if (!baris) continue;
      baris.transaksi.add(item.transaksi_id);
      baris.omzet += item.harga_jual * item.jumlah;
      baris.laba += (item.harga_jual - item.harga_beli) * item.jumlah;
    }

    return Array.from(peta.values()).map((baris) => ({
      ...baris,
      transaksi: baris.transaksi.size,
    }));
  }

  function hitungProduk(items) {
    const peta = new Map();
    for (const item of items) {
      const kunci = item.barang_id;
      const data = peta.get(kunci) || {
        barang_id: kunci,
        nama: item.nama_barang,
        terjual: 0,
        omzet: 0,
        laba: 0,
      };
      data.nama = item.nama_barang;
      data.terjual += item.jumlah;
      data.omzet += item.harga_jual * item.jumlah;
      data.laba += (item.harga_jual - item.harga_beli) * item.jumlah;
      peta.set(kunci, data);
    }
    return Array.from(peta.values()).sort(
      (a, b) => b.laba - a.laba || b.omzet - a.omzet || a.nama.localeCompare(b.nama)
    );
  }

  function kelompokBelanja(barang) {
    const kritis = barang.filter(
      (item) =>
        item.aktif &&
        !item.kunci_pesan_ulang &&
        item.stok <= item.batas_menipis
    );
    const grup = new Map();
    for (const item of kritis) {
      const supplier = supplierUtama(item);
      const kunci = supplier?.id || "tanpa";
      if (!grup.has(kunci)) {
        grup.set(kunci, {
          supplier: supplier?.nama || "Tanpa supplier",
          barang: [],
        });
      }
      grup.get(kunci).barang.push(item);
    }
    return Array.from(grup.values()).sort((a, b) => a.supplier.localeCompare(b.supplier));
  }

  function totalPemakaian(items) {
    return items.reduce((jumlah, item) => jumlah + item.jumlah * item.harga_beli, 0);
  }

  function totalKedaluwarsa(items) {
    return items.reduce(
      (jumlah, item) =>
        selisihHari(item.tanggal_kedaluwarsa) < 0
          ? jumlah + item.sisa * item.harga_beli
          : jumlah,
      0
    );
  }

  async function ambilData(periode) {
    const pengaturan = await muatPengaturan();
    const sampaiKedaluwarsa = geserTanggal(hariIni, pengaturan.hariKedaluwarsa);
    const [items, barang, pribadi, kedaluwarsa] = await Promise.all([
      muatItemPenjualan(periode.mulaiTanggal, periode.selesaiTanggal),
      muatBarang(),
      muatPemakaianPribadi(periode.mulaiTanggal, periode.selesaiTanggal),
      muatKedaluwarsa(sampaiKedaluwarsa),
    ]);

    const transaksi = transaksiDariItem(items);
    const omzet = items.reduce(
      (jumlah, item) => jumlah + item.harga_jual * item.jumlah,
      0
    );
    const laba = items.reduce(
      (jumlah, item) => jumlah + (item.harga_jual - item.harga_beli) * item.jumlah,
      0
    );

    return {
      periode,
      pengaturan,
      items,
      barang,
      pribadi,
      kedaluwarsa,
      transaksi,
      omzet,
      laba,
      harian: hitungHarian(items, periode),
      produk: hitungProduk(items),
      belanja: kelompokBelanja(barang),
    };
  }

  async function muatLaporan() {
    const periode = periodeAktif();
    state.memuat = true;
    state.data = null;
    gambarPeriode();
    laporanWadah.replaceChildren(
      skeletonKartuStatistik(3, true),
      kartu(
        { judul: "Rekap per hari" },
        el("div", { kelas: "tumpuk" }, skeletonGrafik(), skeletonTabel(5))
      )
    );

    try {
      const data = await ambilData(periode);
      if (!isi.isConnected) return;
      state.data = data;
      state.memuat = false;
      state.jumlahBeli = new Map();
      renderLaporan();
    } catch (galat) {
      if (!isi.isConnected) return;
      state.memuat = false;
      state.data = null;
      gambarPeriode();
      laporanWadah.replaceChildren(
        kartu(
          {},
          keadaanGalat({
            judul: "Laporan belum bisa dimuat",
            pesan: galat.message,
            onCobaLagi: () => muatLaporan(),
          })
        )
      );
    }
  }

  function kartuStatistikLaporan(data) {
    const jumlahPenjualan = data.transaksi.length;
    const animasi = !sudahHitungAngka;
    sudahHitungAngka = true;

    return el(
      "div",
      { kelas: "grid-statistik grid-statistik-tiga grid-statistik-laporan" },
      kartuStatistik({
        label: "Penjualan",
        nilai: rupiah(data.omzet),
        nilaiAngka: animasi ? data.omzet : undefined,
        formatNilai: rupiah,
        ikonNama: "kasir",
      }),
      kartuStatistik({
        label: "Untung",
        nilai: rupiah(data.laba),
        nilaiAngka: animasi ? data.laba : undefined,
        formatNilai: rupiah,
        ikonNama: "abc",
      }),
      kartuStatistik({
        label: "Jumlah penjualan",
        nilai: String(jumlahPenjualan),
        ikonNama: "laporan",
        catatan: "tanpa pembatalan",
      })
    );
  }

  function kartuPenjualan(data) {
    const seri = data.harian.map((hari) => ({
      tanggal: hari.tanggal,
      nilai: hari.omzet,
    }));
    // Tanpa satu pun penjualan di seluruh periode, grafik tidak ditampilkan.
    const adaGrafik = data.harian.length > 1 && data.items.length > 0;
    const animasiAwal = adaGrafik && !grafikSudahTampil;
    if (adaGrafik) grafikSudahTampil = true;
    const grafik = adaGrafik
      ? el(
          "div",
          { kelas: "laporan-grafik" },
          buatGrafikGaris(seri, `Grafik penjualan ${data.periode.label}`, animasiAwal)
        )
      : null;

    let isi;
    if (data.items.length === 0) {
      isi = el(
        "div",
        { kelas: "tumpuk" },
        grafik,
        keadaanKosong({
          ikonNama: "laporan",
          judul: "Belum ada penjualan pada periode ini",
          pesan: "Penjualan yang tersimpan akan muncul di tabel.",
        })
      );
    } else if (mediaMobile.matches) {
      const perHalaman = 5;
      const daftarHarian = el("div", { kelas: "harian-daftar" });
      const kontrol = el("div", { kelas: "harian-halaman" });
      const tombolKiri = tombol("", {
        jenis: "sekunder",
        kecil: true,
        ikonNama: "panah-kiri",
        atribut: { type: "button", "aria-label": "Hari sebelumnya" },
      });
      const tombolKanan = tombol("", {
        jenis: "sekunder",
        kecil: true,
        ikonNama: "panah",
        atribut: { type: "button", "aria-label": "Hari berikutnya" },
      });
      const labelHalaman = el("span", {
        kelas: "harian-halaman-label",
        atribut: { "aria-live": "polite" },
      });
      const totalHalaman = Math.max(
        1,
        Math.ceil(data.harian.length / perHalaman)
      );
      let halaman = 0;

      if (data.harian.length > perHalaman && state.periode === "bulan_ini") {
        const indeksHariIni = data.harian.findIndex(
          (hari) => hari.tanggal === hariIni
        );
        if (indeksHariIni >= 0) {
          halaman = Math.floor(indeksHariIni / perHalaman);
        }
      }

      function gambarHalaman() {
        const mulai = halaman * perHalaman;
        const potong = data.harian.slice(mulai, mulai + perHalaman);
        daftarHarian.replaceChildren(...potong.map(kartuHarianMobile));
        labelHalaman.textContent = labelKelompokHarian(
          potong[0]?.tanggal,
          potong[potong.length - 1]?.tanggal,
          state.periode
        );
        tombolKiri.disabled = halaman <= 0;
        tombolKanan.disabled = halaman >= totalHalaman - 1;
      }

      tombolKiri.addEventListener("click", () => {
        if (halaman <= 0) return;
        halaman -= 1;
        gambarHalaman();
      });
      tombolKanan.addEventListener("click", () => {
        if (halaman >= totalHalaman - 1) return;
        halaman += 1;
        gambarHalaman();
      });

      kontrol.hidden = data.harian.length <= perHalaman;
      kontrol.append(tombolKiri, labelHalaman, tombolKanan);
      gambarHalaman();

      isi = el("div", { kelas: "tumpuk" }, grafik, daftarHarian, kontrol);
    } else {
      const baris = data.harian.map((hari) => [
        { isi: tanggalDenganHari(hari.tanggal), label: "Tanggal" },
        { isi: String(hari.transaksi), label: "Jumlah penjualan", kelas: "kanan" },
        { isi: rupiah(hari.omzet), label: "Penjualan", kelas: "kanan" },
        { isi: rupiah(hari.laba), label: "Untung", kelas: "kanan" },
      ]);

      isi = el(
        "div",
        { kelas: "tumpuk" },
        grafik,
        tabel({
          kelas: "tabel-laporan tabel-laporan-harian",
          kepala: [
            "Tanggal",
            { teks: "Jumlah penjualan", kelas: "kanan" },
            { teks: "Penjualan", kelas: "kanan" },
            { teks: "Untung", kelas: "kanan" },
          ],
          baris,
        })
      );
    }

    return kartu({ judul: "Rekap per hari" }, isi);
  }

  function kartuLabaProduk(data) {
    let isi;
    if (data.items.length === 0) {
      isi = keadaanKosong({
        ikonNama: "abc",
        judul: "Belum ada untung pada periode ini",
        pesan: "Untung dihitung dari harga jual dikurangi harga beli stok masuk yang terjual.",
      });
    } else {
      const baris = data.produk.map((item) => [
        { isi: item.nama, label: "Barang" },
        { isi: String(item.terjual), label: "Terjual", kelas: "kanan" },
        { isi: rupiah(item.omzet), label: "Penjualan", kelas: "kanan" },
        {
          isi: el(
            "span",
            { kelas: "laba-sel" },
            el("strong", { teks: rupiah(item.laba) })
          ),
          label: "Untung",
          kelas: "kanan",
        },
      ]);

      isi = el(
        "div",
        {},
        tabel({
          kelas: "tabel-laporan tabel-laporan-untung",
          kepala: [
            "Barang",
            { teks: "Terjual", kelas: "kanan" },
            { teks: "Penjualan", kelas: "kanan" },
            { teks: "Untung", kelas: "kanan" },
          ],
          baris,
        }),
        el(
          "div",
          { kelas: "laba-total mobile-saja" },
          el("span", { kelas: "laba-total-label", teks: "Total" }),
          el(
            "div",
            { kelas: "laba-total-nilai" },
            el("strong", {
              teks: rupiah(data.produk.reduce((jumlah, item) => jumlah + item.laba, 0)),
            }),
            el("span", {
              teks: `Penjualan ${rupiah(
                data.produk.reduce((jumlah, item) => jumlah + item.omzet, 0)
              )}`,
            })
          )
        )
      );
    }

    return kartu(
      {
        judul: "Rincian untung",
        subjudul: "Hanya dari penjualan selesai; pemakaian pribadi tidak dihitung.",
      },
      isi
    );
  }

  function buatKartuBelanja(data) {
    if (data.belanja.length === 0) {
      return kartu(
        { judul: "Belanja per supplier" },
        keadaanKosong({
          ikonNama: "centang",
          judul: "Belum ada yang perlu dibeli",
          pesan: "Barang habis atau menipis akan muncul di sini, dikelompokkan per supplier.",
        })
      );
    }

    const grup = data.belanja.map((item) => {
      const isiBarang = item.barang.map((barang) => {
        const inputId = idBaru(`belanja-${barang.id}`);
        const input = el("input", {
          kelas: "input",
          atribut: {
            id: inputId,
            type: "number",
            inputmode: "numeric",
            min: "0",
            step: "1",
            placeholder: "Masukkan Jumlah Beli",
            "aria-label": `Jumlah beli ${barang.nama}`,
          },
        });
        input.value = state.jumlahBeli.get(barang.id) || "";
        input.addEventListener("input", () => {
          if (input.value) state.jumlahBeli.set(barang.id, input.value);
          else state.jumlahBeli.delete(barang.id);
        });

        const status = statusStok(barang.stok, barang.batas_menipis) || "menipis";
        const statusStokNode =
          status === "habis"
            ? badgeHabis()
            : el(
                "div",
                { kelas: `stok-sel stok-sel-baris stok-${status}` },
                el("span", {
                  kelas: "stok-angka",
                  teks: `${barang.stok} unit`,
                }),
                status === "menipis"
                  ? el(
                      "span",
                      { kelas: "stok-status stok-status-menipis" },
                      ikon("peringatan", 14),
                      el("span", { teks: "Menipis" })
                    )
                  : null
              );

        return el(
          "div",
          { kelas: "belanja-baris" },
          el(
            "div",
            { kelas: "baris-utama" },
            el("p", {
              kelas: "baris-judul",
              teks: barang.nama,
            }),
            statusStokNode,
            el(
              "p",
              { kelas: "baris-catatan" },
              el("span", {
                kelas: "desktop-saja",
                teks: `Batas menipis ${barang.batas_menipis} unit`,
              }),
              el("span", {
                kelas: "mobile-saja",
                teks: `Batas ${barang.batas_menipis} unit`,
              })
            )
          ),
          input
        );
      });

      const tombolSalin = tombol("Salin teks", {
        jenis: "sekunder",
        ikonNama: "salin",
        kecil: true,
        atribut: { type: "button", "aria-label": `Salin daftar belanja ${item.supplier}` },
      });
      tombolSalin.classList.add("tombol-salin-belanja");
      tombolSalin.addEventListener("click", async () => {
        const baris = item.barang.map((barang) => {
          const jumlah = state.jumlahBeli.get(barang.id);
          const stokTeks = barang.stok === 0 ? "Habis" : `stok ${barang.stok}`;
          return `- ${barang.nama} (${stokTeks}, batas ${barang.batas_menipis}) : ${
            jumlah ? `${jumlah} unit` : "isi jumlah"
          }`;
        });
        const teks = `Daftar belanja ${item.supplier}:\n${baris.join("\n")}`;
        try {
          await salinTeks(teks);
          tampilkanPesan(`Daftar belanja ${item.supplier} disalin.`);
        } catch (galat) {
          tampilkanPesan(`Daftar belum bisa disalin: ${galat.message}`);
        }
      });

      return el(
        "div",
        { kelas: "grup-belanja" },
        el(
          "div",
          { kelas: "grup-belanja-kepala" },
          el("p", { kelas: "grup-belanja-judul", teks: item.supplier }),
          tombolSalin
        ),
        ...isiBarang
      );
    });

    const stripTidakDipesan = catatan(
      "Barang yang tidak dipesan lagi tidak ikut."
    );
    stripTidakDipesan.classList.add("catatan-tidak-dipesan");

    return kartu(
      { judul: "Belanja per supplier" },
      ...grup,
      stripTidakDipesan
    );
  }

  function kartuPemakaian(data) {
    const total = totalPemakaian(data.pribadi);
    let isi;
    if (data.pribadi.length === 0) {
      isi = keadaanKosong({
        ikonNama: "info",
        judul: "Belum ada pemakaian pribadi",
        pesan: "Pemakaian yang dicatat lewat tab Pakai pribadi akan muncul di sini.",
        aksi: {
          label: "Buka Kasir",
          ikonNama: "kasir",
          onKlik: () => {
            window.location.hash = "#/kasir";
          },
        },
      });
    } else {
      isi = el(
        "div",
        {},
        tabel({
          kelas: "tabel-laporan tabel-laporan-pribadi",
          kepala: [
            "Waktu",
            "Barang",
            { teks: "Jumlah", kelas: "kanan" },
            { teks: "Nilai harga beli", kelas: "kanan" },
          ],
          baris: data.pribadi.map((item) => [
            { isi: tanggalPendekWIT(tanggalWIT(new Date(item.waktu))), label: "Tanggal" },
            { isi: item.nama_barang, label: "Barang" },
            { isi: String(item.jumlah), label: "Jumlah", kelas: "kanan" },
            {
              isi: rupiah(item.jumlah * item.harga_beli),
              label: "Nilai",
              kelas: "kanan",
            },
          ]),
        }),
        el(
          "div",
          { kelas: "ringkasan" },
          el(
            "div",
            { kelas: "ringkasan-baris ringkasan-baris-besar" },
            el(
              "span",
              {},
              el("span", { kelas: "desktop-saja", teks: "Total nilai" }),
              el("span", { kelas: "mobile-saja", teks: "Total" })
            ),
            el("strong", { teks: rupiah(total) })
          )
        )
      );
    }

    return kartu(
      {
        judul: "Pemakaian pribadi",
        subjudul: "Terpisah dari penjualan dan untung.",
      },
      isi
    );
  }

  function kartuKedaluwarsa(data) {
    const total = totalKedaluwarsa(data.kedaluwarsa);
    let isi;
    if (data.kedaluwarsa.length === 0) {
      isi = keadaanKosong({
        ikonNama: "centang",
        judul: "Tidak ada stok masuk yang perlu diperiksa",
        pesan: `Tidak ada sisa stok masuk yang kedaluwarsa dalam ${data.pengaturan.hariKedaluwarsa} hari ke depan.`,
      });
    } else {
      isi = el(
        "div",
        {},
        tabel({
          kelas: "tabel-laporan tabel-laporan-kedaluwarsa",
          kepala: [
            "Barang",
            "Kedaluwarsa",
            { teks: "Sisa", kelas: "kanan" },
            { teks: "Nilai", kelas: "kanan" },
            "Status",
          ],
          baris: data.kedaluwarsa.map((item) => {
            const status = statusKedaluwarsa(
              item.tanggal_kedaluwarsa,
              data.pengaturan.hariKedaluwarsa
            );
            return [
              { isi: item.nama_barang, label: "Barang" },
              {
                isi: tanggalPendekWIT(item.tanggal_kedaluwarsa),
                label: "Kedaluwarsa",
              },
              { isi: String(item.sisa), label: "Sisa", kelas: "kanan" },
              {
                isi: rupiah(item.sisa * item.harga_beli),
                label: "Nilai",
                kelas: "kanan",
              },
              {
                isi: badgeStatus(status?.label || "—", status?.jenis || "peringatan"),
                label: "Status",
              },
            ];
          }),
        }),
        el(
          "div",
          { kelas: "ringkasan" },
          el(
            "div",
            { kelas: "ringkasan-baris ringkasan-baris-besar" },
            el(
              "span",
              {},
              el("span", { kelas: "desktop-saja", teks: "Nilai berisiko" }),
              el("span", { kelas: "mobile-saja", teks: "Total" })
            ),
            el("strong", { teks: rupiah(total) })
          )
        )
      );
    }

    return kartu(
      {
        judul: "Kedaluwarsa",
        subjudul: `Sisa stok masuk sampai ${data.pengaturan.hariKedaluwarsa} hari ke depan · WIT.`,
      },
      isi
    );
  }

  function buatMenuLaporanMobile(daftarTab, aktifId, jumlahPerlu, onPilih) {
    const aktif =
      daftarTab.find((item) => item.id === aktifId) || daftarTab[0];

    const pilihan = dropdown({
      label: "Jenis laporan",
      placeholder: "Pilih laporan",
      nilai: aktif.id,
      kelas: "dropdown-laporan",
      items: daftarTab.map((item) => ({
        nilai: item.id,
        label: item.label,
        tambahan:
          item.id === "perlu-dibeli" && jumlahPerlu > 0
            ? lencanaJumlah(jumlahPerlu)
            : null,
      })),
      onPilih: (id) => onPilih(id),
    });

    const panel = el("div", { kelas: "menu-laporan-panel" }, ...aktif.isi);
    return el("div", { kelas: "menu-laporan-mobile" }, pilihan.wadah, panel);
  }

  function renderLaporan() {
    const data = state.data;
    if (!data) return;

    const daftarTab = [
      { id: "penjualan", label: "Penjualan", isi: [kartuPenjualan(data)] },
      { id: "untung", label: "Untung per barang", isi: [kartuLabaProduk(data)] },
      { id: "perlu-dibeli", label: "Perlu dibeli", isi: [buatKartuBelanja(data)] },
      { id: "pribadi", label: "Pemakaian pribadi", isi: [kartuPemakaian(data)] },
      { id: "kedaluwarsa", label: "Kedaluwarsa", isi: [kartuKedaluwarsa(data)] },
    ];
    const jumlahPerlu = data.belanja.reduce(
      (jumlah, grup) => jumlah + grup.barang.length,
      0
    );

    if (mediaMobile.matches) {
      laporanWadah.replaceChildren(
        kartuStatistikLaporan(data),
        buatMenuLaporanMobile(
          daftarTab,
          state.tab,
          jumlahPerlu,
          (id) => {
            state.tab = id;
            renderLaporan();
            window.requestAnimationFrame(() => {
              laporanWadah.querySelector(".dropdown-pemicu")?.focus();
            });
          }
        )
      );
    } else {
      const awal = Math.max(
        0,
        daftarTab.findIndex((item) => item.id === state.tab)
      );
      laporanWadah.replaceChildren(
        kartuStatistikLaporan(data),
        tabInteraktif(daftarTab, "Jenis laporan", {
          awal,
          onGanti: (indeks, item) => {
            state.tab = item.id;
          },
        })
      );
    }

    gambarPeriode();
  }

  function unduhCsv() {
    const data = state.data;
    if (!data) return;

    const tab = state.tab || "penjualan";
    const label = {
      penjualan: "Penjualan",
      untung: "Untung per barang",
      "perlu-dibeli": "Perlu dibeli",
      pribadi: "Pemakaian pribadi",
      kedaluwarsa: "Kedaluwarsa",
    }[tab] || "Penjualan";
    const bagian = [
      barisCsv("Laporan", data.periode.label),
      barisCsv("Bagian", label),
      "",
    ];

    if (tab === "penjualan") {
      bagian.push(barisCsv("Ringkasan"));
      bagian.push(barisCsv("Penjualan", data.omzet));
      bagian.push(barisCsv("Jumlah penjualan", data.transaksi.length));
      bagian.push(barisCsv("Untung", data.laba));
      bagian.push("");
      bagian.push(barisCsv("Penjualan per hari"));
      bagian.push(barisCsv("Tanggal", "Jumlah penjualan", "Penjualan", "Untung"));
      for (const hari of data.harian) {
        bagian.push(
          barisCsv(
            tanggalDenganHari(hari.tanggal),
            hari.transaksi,
            hari.omzet,
            hari.laba
          )
        );
      }
    } else if (tab === "untung") {
      bagian.push(barisCsv("Untung per barang"));
      bagian.push(barisCsv("Barang", "Terjual", "Penjualan", "Untung"));
      for (const produk of data.produk) {
        bagian.push(barisCsv(produk.nama, produk.terjual, produk.omzet, produk.laba));
      }
    } else if (tab === "perlu-dibeli") {
      bagian.push(barisCsv("Daftar belanja per supplier"));
      bagian.push(barisCsv("Supplier", "Barang", "Stok", "Batas", "Jumlah beli"));
      for (const grup of data.belanja) {
        for (const barang of grup.barang) {
          bagian.push(
            barisCsv(
              grup.supplier,
              barang.nama,
              barang.stok,
              barang.batas_menipis,
              state.jumlahBeli.get(barang.id) || ""
            )
          );
        }
      }
    } else if (tab === "pribadi") {
      bagian.push(barisCsv("Pemakaian pribadi"));
      bagian.push(barisCsv("Tanggal", "Barang", "Jumlah", "Nilai"));
      for (const item of data.pribadi) {
        bagian.push(
          barisCsv(
            tanggalPendekWIT(tanggalWIT(new Date(item.waktu))),
            item.nama_barang,
            item.jumlah,
            item.jumlah * item.harga_beli
          )
        );
      }
    } else if (tab === "kedaluwarsa") {
      bagian.push(barisCsv("Kedaluwarsa"));
      bagian.push(barisCsv("Barang", "Tanggal", "Sisa", "Nilai", "Status"));
      for (const item of data.kedaluwarsa) {
        const status = statusKedaluwarsa(
          item.tanggal_kedaluwarsa,
          data.pengaturan.hariKedaluwarsa
        );
        bagian.push(
          barisCsv(
            item.nama_barang,
            item.tanggal_kedaluwarsa,
            item.sisa,
            item.sisa * item.harga_beli,
            status?.label || ""
          )
        );
      }
    }

    unduhTeks(
      `laporan-${tab}-${data.periode.mulaiTanggal}-${data.periode.selesaiTanggal}.csv`,
      `\uFEFF${bagian.join("\r\n")}\r\n`,
      "text/csv;charset=utf-8"
    );
    tampilkanPesan("CSV diunduh.");
  }

  const pengendaliLayar = new AbortController();
  const tanganiUbahLayar = () => {
    if (!isi.isConnected || !state.data || state.memuat) return;
    renderLaporan();
  };
  if (typeof mediaMobile.addEventListener === "function") {
    mediaMobile.addEventListener("change", tanganiUbahLayar, {
      signal: pengendaliLayar.signal,
    });
    bersihkanLaporan = () => pengendaliLayar.abort();
  } else {
    mediaMobile.addListener(tanganiUbahLayar);
    bersihkanLaporan = () => mediaMobile.removeListener(tanganiUbahLayar);
  }

  gambarPeriode();
  laporanWadah.replaceChildren(
    skeletonKartuStatistik(3, true),
    kartu(
      { judul: "Laporan", subjudul: "Memuat laporan..." },
      el("div", { kelas: "tumpuk" }, skeletonGrafik(), skeletonTabel(5))
    )
  );

  window.setTimeout(() => {
    if (isi.isConnected) void muatLaporan();
  }, 0);

  return fragmen;
}

export const laporan = {
  rute: "#/laporan",
  judul: "Laporan",

  render() {
    bersihkanLaporan?.();
    bersihkanLaporan = null;
    return buatHalamanLaporan();
  },

  bersihkan() {
    bersihkanLaporan?.();
    bersihkanLaporan = null;
  },
};
