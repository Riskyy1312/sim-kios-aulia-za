import { ikon } from "./ikon.js";
import { statusKoneksi } from "./db.js";

const BANTUAN_HALAMAN = {
  Beranda: [
    "Periksa Penjualan hari ini dan Untung hari ini untuk melihat kondisi kios.",
    "Lihat Stok hampir habis; buka Kelola stok bila perlu menambah stok.",
    "Periksa Segera kedaluwarsa agar stok yang mendekati tanggal tidak terbuang.",
    "Tekan Lihat semua untuk membuka Riwayat penjualan di Kasir.",
  ],
  Kasir: [
    "Di desktop, ketik nama barang; panah atas/bawah memilih hasil, lalu Enter menambahkannya.",
    "Setelah barang masuk, panah atas/bawah mengatur jumlah; Enter kembali ke kolom pencarian.",
    "Isi Uang dibayar atau gunakan panah atas/bawah untuk menambah/mengurangi Rp1.000.",
    "Periksa total dan kembalian, lalu tekan Enter di kolom uang atau tombol Simpan penjualan.",
    "Buka tab Riwayat untuk membatalkan penjualan hari ini, atau tab Pakai pribadi untuk mencatat pemakaian sendiri.",
  ],
  "Stok Barang": [
    "Tekan Tambah barang untuk mengisi nama, harga jual, supplier, dan stok awal.",
    "Gunakan Tambah stok setiap kali barang masuk agar harga beli dan tanggal kedaluwarsa tercatat.",
    "Buka Ubah pada barang untuk melihat stok masuk yang bersisa dan mengubah tanggal kedaluwarsanya.",
    "Gunakan Koreksi bila hasil hitung fisik berbeda; barang yang tidak dijual dapat diarsipkan dan dipulihkan dari tab Arsip.",
  ],
  Laporan: [
    "Pilih periode Hari ini, Bulan ini, atau Rentang tanggal.",
    "Buka tab Penjualan, Untung per barang, atau Perlu dibeli sesuai kebutuhan.",
    "Isi jumlah beli di tab Perlu dibeli, lalu tekan Salin teks untuk mengirim pesanan.",
    "Tekan Simpan laporan untuk mengunduh CSV atau mencetak PDF.",
  ],
  "Analisis ABC": [
    "Pilih periode 7, 30, atau 90 hari, atau atur rentang tanggal.",
    "Baca kelompok Laku, Kurang laku, dan Nggak laku.",
    "Gunakan tombol Jangan dipesan lagi pada barang Nggak laku; buka dengan Boleh dipesan lagi.",
  ],
};

let urutanBantuan = 0;

const BULAN_PENDEK = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

/* Fallback untuk Safari iOS 15.0-15.3 yang belum punya <dialog> native. */
function siapkanDialog(dialog) {
  if (typeof dialog.showModal === "function") return dialog;
  if (dialog.dataset.dialogFallback === "1") return dialog;
  dialog.dataset.dialogFallback = "1";

  if (!("open" in dialog)) {
    Object.defineProperty(dialog, "open", {
      configurable: true,
      get() {
        return this.hasAttribute("open");
      },
    });
  }

  dialog.showModal = function () {
    if (this.hasAttribute("open")) return;
    this._fokusSebelumDialog = document.activeElement;
    this.setAttribute("open", "");
    this.setAttribute("role", "dialog");
    this.setAttribute("aria-modal", "true");
    this.classList.add("dialog-fallback");
    document.body.classList.add("dialog-terbuka");

    this._tombolEscDialog = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        this.close();
      }
    };
    document.addEventListener("keydown", this._tombolEscDialog);

    const fokus = this.querySelector(
      "input:not([type=hidden]):not([disabled]), textarea:not([disabled]), " +
        "button:not([disabled]), [tabindex]:not([tabindex='-1'])"
    );
    fokus?.focus();
  };

  dialog.close = function () {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.classList.remove("dialog-fallback");
    document.body.classList.remove("dialog-terbuka");
    if (this._tombolEscDialog) {
      document.removeEventListener("keydown", this._tombolEscDialog);
      this._tombolEscDialog = null;
    }
    this._fokusSebelumDialog?.focus?.();
    this.dispatchEvent(new Event("close"));
  };

  return dialog;
}

/** ID operasi untuk RPC stok yang idempoten. */
export function uuidOperasi() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const byte = new Uint8Array(16);
  globalThis.crypto?.getRandomValues?.(byte);
  byte[6] = (byte[6] & 0x0f) | 0x40;
  byte[8] = (byte[8] & 0x3f) | 0x80;
  const hex = Array.from(byte, (nilai) => nilai.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex
    .slice(6, 8)
    .join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
}

/** Membuat elemen DOM dengan aman. Semua teks masuk lewat textContent. */
export function el(tag, opsi = {}, ...isi) {
  const node = document.createElement(tag);
  if (tag === "dialog") siapkanDialog(node);

  if (opsi.kelas) node.className = opsi.kelas;
  if (opsi.teks !== undefined && opsi.teks !== null) node.textContent = String(opsi.teks);
  if (opsi.atribut) {
    for (const [kunci, nilai] of Object.entries(opsi.atribut)) {
      if (nilai !== undefined && nilai !== null && nilai !== false) {
        node.setAttribute(kunci, String(nilai));
      }
    }
  }

  for (const bagian of isi.flat(Infinity)) {
    if (bagian === undefined || bagian === null || bagian === false) continue;
    node.append(bagian instanceof Node ? bagian : document.createTextNode(String(bagian)));
  }

  return node;
}

export function rupiah(nilai) {
  return "Rp" + new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(nilai);
}

/** Benar bila pengguna meminta gerak dikurangi. */
export function kurangiGerak() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Angka naik dari 0 ke nilai akhir; langsung final saat gerak dikurangi. */
export function angkaNaik(node, nilaiAkhir, format = (nilai) => String(nilai), durasi = 1600) {
  const akhir = Number(nilaiAkhir) || 0;

  if (kurangiGerak() || durasi <= 0) {
    node.textContent = format(akhir);
    return;
  }

  const mulai = window.performance.now();
  node.textContent = format(0);

  function langkah(kini) {
    if (!node.isConnected) return;
    const bagian = Math.min(1, (kini - mulai) / durasi);
    const halus = 1 - (1 - bagian) ** 3;
    node.textContent = format(Math.round(akhir * halus));
    if (bagian < 1) window.requestAnimationFrame(langkah);
  }

  window.requestAnimationFrame(langkah);
}

/** Menutup dialog dengan animasi keluar sebelum dilepas dari DOM. */
export function tutupDialogAnimasi(dialog) {
  if (!dialog) return;
  if (!dialog.open) {
    dialog.remove();
    return;
  }
  if (dialog.dataset.sedangTutup === "1") return;
  dialog.dataset.sedangTutup = "1";

  const bantuan = dialog.classList.contains("dialog-bantuan");
  const durasi = kurangiGerak()
    ? 400
    : !bantuan && window.matchMedia("(max-width: 767px)").matches
      ? 800
      : 600;

  dialog.classList.add("dialog-keluar");
  window.setTimeout(() => {
    if (dialog.open) dialog.close();
    else dialog.remove();
  }, durasi);
}

/** Mengosongkan wadah pesan dengan animasi keluar; pesan baru tidak ikut hilang. */
export function sembunyikanWadah(wadah) {
  const anak = Array.from(wadah.children);
  if (anak.length === 0) return;

  for (const node of anak) node.classList.add("animasi-keluar");
  window.setTimeout(() => {
    for (const node of anak) {
      if (node.parentNode === wadah) node.remove();
    }
  }, kurangiGerak() ? 400 : 600);
}

/** ISO "2026-11-22" menjadi "22 Nov 2026". */
export function tanggalPendek(iso) {
  if (!iso) return "Tanpa tanggal";
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  if (!tahun || !bulan || !hari) return iso;
  return `${hari} ${BULAN_PENDEK[bulan - 1]} ${tahun}`;
}

export function badgeStatus(teks, jenis = "netral") {
  return el("span", { kelas: `badge badge-${jenis}`, teks });
}

/** Badge Habis: latar solid, teks gelap, tebal, dan selalu memakai ikon. */
export function badgeHabis() {
  return el(
    "span",
    { kelas: "badge badge-habis" },
    ikon("silang", 14),
    el("span", { teks: "Habis" })
  );
}

/** Ikon status koneksi khusus mobile; teksnya hanya lewat aria-label. */
function statusKoneksiIkon() {
  const terhubung = statusKoneksi();
  const status = el("span", {
    kelas: "status-koneksi-ikon",
    atribut: {
      "data-terhubung": terhubung ? "ya" : "tidak",
      role: "img",
      "aria-label": "Mode demo",
    },
  });
  const sambung = ikon("sambung", 20);
  sambung.classList.add("ikon-sambung");
  const putus = ikon("sambung-putus", 20);
  putus.classList.add("ikon-putus");
  status.append(sambung, putus);
  return status;
}

export function pillKoneksi(terhubung = statusKoneksi()) {
  return el(
    "p",
    {
      kelas: "pill-koneksi",
      atribut: {
        "data-terhubung": terhubung ? "ya" : "tidak",
        role: "status",
        "aria-live": "polite",
      },
    },
    el("span", { kelas: "titik", atribut: { "aria-hidden": "true" } }),
    "Mode demo"
  );
}

export function tombol(label, opsi = {}) {
  const jenis = opsi.jenis || "utama";
  const kelas = ["tombol", `tombol-${jenis}`];
  if (opsi.kecil) kelas.push("tombol-kecil");
  if (opsi.lebar) kelas.push("tombol-lebar-mobile");
  if (!label && opsi.ikonNama) kelas.push("tombol-ikon");

  const node = el("button", {
    kelas: kelas.join(" "),
    atribut: { type: "button", ...(opsi.atribut || {}) },
  });

  if (opsi.ikonNama) node.append(ikon(opsi.ikonNama, opsi.kecil ? 16 : 18));
  if (label) node.append(document.createTextNode(label));

  return node;
}

export function kartu(opsi = {}, ...isi) {
  const bagian = [];

  if (opsi.judul || opsi.aksi) {
    bagian.push(
      el(
        "div",
        { kelas: "kartu-kepala" },
        el(
          "div",
          {},
          opsi.judul ? el("h2", { kelas: "kartu-judul", teks: opsi.judul }) : null,
          opsi.subjudul
            ? el("p", { kelas: "kartu-subjudul", teks: opsi.subjudul })
            : null
        ),
        opsi.aksi || null
      )
    );
  }

  bagian.push(el("div", { kelas: "kartu-isi" }, ...isi));

  return el("section", { kelas: ["kartu", opsi.kelas || ""].join(" ").trim() }, ...bagian);
}

export function kartuStatistik(opsi) {
  const nilai = el("p", { kelas: "statistik-nilai", teks: opsi.nilai });
  if (String(opsi.nilai).length >= 10) nilai.classList.add("statistik-nilai-panjang");
  if (opsi.nilaiAngka !== undefined) {
    const format = opsi.formatNilai || ((angka) => String(angka));
    nilai.textContent = format(0);
    angkaNaik(nilai, opsi.nilaiAngka, format);
  }

  return el(
    "article",
    { kelas: "kartu kartu-statistik" },
    el(
      "div",
      { kelas: "statistik-kepala" },
      el("span", {
        kelas: ["statistik-label", opsi.kelasLabel || ""].join(" ").trim(),
        teks: opsi.label,
      }),
      opsi.ikonNama
        ? el("span", { kelas: "statistik-ikon", atribut: { "aria-hidden": "true" } }, ikon(opsi.ikonNama, 16))
        : null
    ),
    nilai,
    el(
      "div",
      { kelas: "statistik-kaki" },
      opsi.catatan ? el("span", { kelas: "statistik-catatan", teks: opsi.catatan }) : null
    )
  );
}

/** Bagian Data demo di panel Bantuan: mengembalikan data contoh. */
function bagianDemo() {
  const ulang = tombol("Muat ulang data contoh", {
    jenis: "sekunder",
    atribut: { type: "button" },
  });

  ulang.addEventListener("click", async () => {
    const modul = await import("./db.js");
    modul.mulaiUlangDemo();
    window.location.hash = "#/beranda";
    window.location.reload();
  });

  return el(
    "details",
    { kelas: "bantuan-lanjutan" },
    el("summary", { kelas: "bantuan-lanjutan-judul", teks: "Data demo" }),
    el(
      "div",
      { kelas: "bantuan-lanjutan-isi" },
      ulang,
      el("p", {
        kelas: "baris-catatan",
        teks: "Data contoh disimpan di peramban ini dan dibuat ulang setiap hari.",
      })
    )
  );
}

function bukaBantuan(judul) {
  const langkah = BANTUAN_HALAMAN[judul];
  if (!langkah) return;

  const judulId = `judul-bantuan-${++urutanBantuan}`;
  const dialog = el("dialog", { kelas: "dialog dialog-bantuan" });
  const pembungkus = el("div", { kelas: "dialog-form" });
  const tombolTutup = el("button", {
    kelas: "dialog-tutup",
    teks: "×",
    atribut: { type: "button", "aria-label": "Tutup bantuan" },
  });
  const daftar = el(
    "div",
    { kelas: "daftar" },
    ...langkah.map((teks, indeks) =>
      el(
        "div",
        { kelas: "baris-daftar" },
        el("span", { kelas: "peringkat", teks: String(indeks + 1) }),
        el(
          "div",
          { kelas: "baris-utama" },
          el("p", { kelas: "baris-judul", teks })
        )
      )
    )
  );
  const kepalaDialog = el(
    "div",
    { kelas: "dialog-kepala" },
    el(
      "div",
      {},
      el("h2", {
        kelas: "dialog-judul",
        teks: `Bantuan ${judul}`,
        atribut: { id: judulId },
      }),
      el("p", {
        kelas: "dialog-subjudul",
        teks: "Panduan singkat untuk halaman ini.",
      })
    ),
    tombolTutup
  );
  const isiDialog = el("div", { kelas: "dialog-isi" }, daftar, bagianDemo());
  const tutupBawah = tombol("Tutup", {
    jenis: "sekunder",
    atribut: { type: "button" },
  });
  const aksiDialog = el("div", { kelas: "dialog-aksi" }, tutupBawah);

  function tutup() {
    tutupDialogAnimasi(dialog);
  }

  tombolTutup.addEventListener("click", tutup);
  tutupBawah.addEventListener("click", tutup);
  dialog.addEventListener("close", () => dialog.remove());
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    tutup();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) tutup();
  });

  pembungkus.append(kepalaDialog, isiDialog, aksiDialog);
  dialog.append(pembungkus);
  dialog.setAttribute("aria-labelledby", judulId);

  const wadah = document.getElementById("konten") || document.body;
  wadah.append(dialog);
  if (!dialog.open) dialog.showModal();
}

export function kepalaHalaman(judul, subteks) {
  const bantuan = tombol("Bantuan", {
    jenis: "sekunder",
    ikonNama: "bantuan",
    kecil: true,
    atribut: { "aria-haspopup": "dialog" },
  });
  bantuan.classList.add("bantuan-teks");
  bantuan.addEventListener("click", () => bukaBantuan(judul));

  const bantuanIkon = tombol("", {
    jenis: "sekunder",
    ikonNama: "bantuan",
    kecil: true,
    atribut: { "aria-label": "Bantuan", "aria-haspopup": "dialog" },
  });
  bantuanIkon.classList.add("bantuan-ikon");
  bantuanIkon.addEventListener("click", () => bukaBantuan(judul));

  return el(
    "header",
    { kelas: "kepala-halaman" },
    el(
      "div",
      { kelas: "kepala-teks" },
      el("h1", { kelas: "judul-halaman", teks: judul }),
      subteks ? el("p", { kelas: "subteks-halaman", teks: subteks }) : null
    ),
    el(
      "div",
      { kelas: "kepala-aksi" },
      pillKoneksi(),
      statusKoneksiIkon(),
      bantuan,
      bantuanIkon
    )
  );
}

export function tautanAksi(teks, href, ikonNama) {
  const tautan = el("a", { kelas: "tautan-kecil", atribut: { href } });
  tautan.append(document.createTextNode(teks));
  if (ikonNama) tautan.append(ikon(ikonNama, 14));
  return tautan;
}

/** Sel tabel: string, Node, atau { isi, label, kelas }. */
function buatSel(sel) {
  const data = sel instanceof Node ? { isi: sel } : sel || {};
  const td = el("td", {
    kelas: data.kelas || "",
    atribut: {
      "data-label": data.label || "",
      ...(data.span ? { colspan: String(data.span) } : {}),
    },
  });
  const isi = data.isi;

  if (isi instanceof Node) td.append(isi);
  else if (isi !== undefined && isi !== null) td.textContent = String(isi);

  return td;
}

export function tabel(opsi) {
  const kepala = opsi.kepala.map((judul) => {
    const data = typeof judul === "string" ? { teks: judul } : judul;
    return el("th", {
      kelas: data.kelas || "",
      teks: data.teks,
      atribut: data.lebar ? { style: `width:${data.lebar}` } : {},
    });
  });

  const baris = opsi.baris.map((barisData) => {
    const data = Array.isArray(barisData) ? { sel: barisData } : barisData;
    return el(
      "tr",
      { kelas: data.kelas || "", atribut: data.atribut || {} },
      ...data.sel.map((sel) => buatSel(sel))
    );
  });

  return el(
    "div",
    { kelas: "tabel-wadah" },
    el(
      "table",
      { kelas: ["tabel", opsi.kelas || ""].join(" ").trim() },
      el("thead", {}, el("tr", {}, ...kepala)),
      el("tbody", {}, ...baris)
    )
  );
}

export function grafikBatang(seri, labelAkses = "Grafik penjualan") {
  const maks = Math.max(...seri.map((titik) => titik.nilai), 1);
  const grafik = el("div", {
    kelas: "grafik",
    atribut: { role: "img", "aria-label": labelAkses },
  });

  for (const titik of seri) {
    const tinggi = Math.max(3, Math.round((titik.nilai / maks) * 100));
    grafik.append(
      el(
        "div",
        {
          kelas: "grafik-kolom",
          atribut: { title: `${titik.label}: ${rupiah(titik.nilai)}` },
        },
        el("span", {
          kelas: "grafik-nilai",
          teks: titik.tampil || rupiah(titik.nilai),
        }),
        el(
          "div",
          { kelas: "grafik-rel" },
          el("div", {
            kelas: "grafik-isi",
            atribut: { style: `height:${tinggi}%` },
          })
        ),
        el("span", { kelas: "grafik-label", teks: titik.label })
      )
    );
  }

  return grafik;
}

export function skeletonDaftar(jumlah = 3) {
  const wadah = el("div", {
    kelas: "skeleton-daftar",
    atribut: { "aria-hidden": "true" },
  });

  for (let i = 0; i < jumlah; i += 1) {
    wadah.append(
      el(
        "div",
        { kelas: "skeleton-baris" },
        el("div", { kelas: "skeleton skeleton-lingkaran" }),
        el(
          "div",
          { kelas: "skeleton-teks" },
          el("div", { kelas: "skeleton skeleton-garis" }),
          el("div", { kelas: "skeleton skeleton-garis skeleton-garis-pendek" })
        )
      )
    );
  }

  return wadah;
}

/** Kerangka kartu angka yang bentuknya sama dengan kartu statistik. */
export function skeletonKartuStatistik(jumlah = 2, tiga = false) {
  return el(
    "div",
    {
      kelas: `grid-statistik ${tiga ? "grid-statistik-tiga" : "grid-statistik-dua"} skeleton-statistik`,
      atribut: { "aria-hidden": "true" },
    },
    ...Array.from({ length: jumlah }, () =>
      el(
        "article",
        { kelas: "kartu kartu-statistik skeleton-kartu-stat" },
        el("div", { kelas: "skeleton skeleton-garis skeleton-garis-pendek" }),
        el("div", { kelas: "skeleton skeleton-garis" })
      )
    )
  );
}

/** Kerangka tabel dan daftar kartu mobile. */
export function skeletonTabel(jumlah = 5, kolom = 4) {
  const wadah = el("div", {
    kelas: "skeleton-tabel",
    atribut: { "aria-hidden": "true", style: `--kolom:${kolom}` },
  });
  const lebar = [92, 58, 72, 44];

  wadah.append(
    el(
      "div",
      { kelas: "skeleton-tabel-kepala" },
      ...Array.from({ length: kolom }, (_, indeks) =>
        el("div", {
          kelas: "skeleton skeleton-garis",
          atribut: { style: `width:${lebar[indeks % lebar.length]}%` },
        })
      )
    )
  );

  for (let i = 0; i < jumlah; i += 1) {
    wadah.append(
      el(
        "div",
        { kelas: "skeleton-tabel-baris" },
        ...Array.from({ length: kolom }, (_, indeks) =>
          el("div", {
            kelas: "skeleton skeleton-garis",
            atribut: { style: `width:${lebar[(indeks + i) % lebar.length]}%` },
          })
        )
      )
    );
  }

  return wadah;
}

/** Kerangka grafik dengan tinggi sama seperti grafik asli. */
export function skeletonGrafik() {
  return el("div", {
    kelas: "skeleton skeleton-grafik",
    atribut: { "aria-hidden": "true" },
  });
}

export function keadaanKosong(opsi) {
  const aksi = opsi.aksi
    ? tombol(opsi.aksi.label, {
        jenis: opsi.aksi.jenis || "sekunder",
        ikonNama: opsi.aksi.ikonNama,
        kecil: true,
      })
    : null;

  if (aksi && typeof opsi.aksi.onKlik === "function") {
    aksi.addEventListener("click", opsi.aksi.onKlik);
  }

  return el(
    "div",
    { kelas: "keadaan" },
    el("span", { kelas: "keadaan-ikon", atribut: { "aria-hidden": "true" } }, ikon(opsi.ikonNama || "info", 20)),
    el("p", { kelas: "keadaan-judul", teks: opsi.judul }),
    opsi.pesan ? el("p", { kelas: "keadaan-pesan", teks: opsi.pesan }) : null,
    aksi
  );
}

export function keadaanGalat(opsi = {}) {
  const aksi = tombol(opsi.aksiLabel || "Coba lagi", {
    jenis: "galat",
    ikonNama: "segarkan",
    kecil: true,
  });

  if (typeof opsi.onCobaLagi === "function") {
    aksi.addEventListener("click", opsi.onCobaLagi);
  }

  return el(
    "div",
    { kelas: "keadaan-galat", atribut: { role: "alert" } },
    el("span", { kelas: "keadaan-galat-ikon", atribut: { "aria-hidden": "true" } }, ikon("peringatan", 18)),
    el(
      "div",
      { kelas: "keadaan-galat-utama" },
      el("p", { kelas: "keadaan-galat-judul", teks: opsi.judul || "Data gagal dimuat" }),
      el("p", {
        kelas: "keadaan-galat-pesan",
        teks: opsi.pesan || "Koneksi terputus. Periksa internet lalu tekan Coba lagi.",
      })
    ),
    aksi
  );
}

export function tabInteraktif(daftar, label = "Bagian halaman", opsi = {}) {
  const wadah = el("div", { kelas: "tab-wadah" });
  const barisTab = el("div", {
    kelas: ["tab", opsi.kelas || ""].join(" ").trim(),
    atribut: { role: "tablist", "aria-label": label },
  });
  const wadahPanel = el("div", {});
  const semuaTombol = [];
  const semuaPanel = [];
  let indeksAwal = 0;

  if (Number.isInteger(opsi.awal)) {
    indeksAwal = Math.min(Math.max(opsi.awal, 0), daftar.length - 1);
  } else if (typeof opsi.awal === "string") {
    const ditemukan = daftar.findIndex((item) => item.id === opsi.awal);
    if (ditemukan >= 0) indeksAwal = ditemukan;
  }

  function pilihTab(indeks) {
    semuaTombol.forEach((lain, i) => {
      lain.setAttribute("aria-selected", i === indeks ? "true" : "false");
    });
    semuaPanel.forEach((lain, i) => {
      lain.hidden = i !== indeks;
    });
    if (typeof opsi.onGanti === "function") opsi.onGanti(indeks, daftar[indeks]);
  }

  daftar.forEach((item, indeks) => {
    const tombolTab = el("button", {
      kelas: "tab-tombol",
      teks: item.label,
      atribut: {
        type: "button",
        role: "tab",
        id: `tab-${item.id}`,
        "aria-controls": `panel-${item.id}`,
        "aria-selected": indeks === indeksAwal ? "true" : "false",
      },
    });

    const panel = el(
      "div",
      {
        kelas: "tab-panel",
        atribut: {
          role: "tabpanel",
          id: `panel-${item.id}`,
          "aria-labelledby": `tab-${item.id}`,
        },
      },
      ...item.isi
    );

    if (indeks !== indeksAwal) panel.hidden = true;

    tombolTab.addEventListener("click", () => pilihTab(indeks));

    semuaTombol.push(tombolTab);
    semuaPanel.push(panel);
    barisTab.append(tombolTab);
    wadahPanel.append(panel);
  });

  wadah.append(barisTab, wadahPanel);
  return wadah;
}

export function kolomCari(placeholder, label = "Cari barang") {
  return el(
    "div",
    { kelas: "cari" },
    el("span", { kelas: "cari-ikon", atribut: { "aria-hidden": "true" } }, ikon("cari", 18)),
    el("input", {
      kelas: "input",
      atribut: { type: "search", placeholder, "aria-label": label },    })
  );
}


export function chipFilter(label, aktif = false) {
  return el("button", {
    kelas: aktif ? "chip chip-aktif" : "chip",
    teks: label,
    atribut: { type: "button", "aria-pressed": aktif ? "true" : "false" },
  });
}

export function catatan(teks, jenis = "info") {
  return el(
    "div",
    { kelas: jenis === "peringatan" ? "catatan catatan-peringatan" : "catatan" },
    el(
      "span",
      { kelas: "catatan-ikon", atribut: { "aria-hidden": "true" } },
      ikon(jenis === "peringatan" ? "peringatan" : "info", 16)
    ),
    el("span", { teks })
  );
}

export function meter(persen) {
  return el(
    "div",
    { kelas: "meter", atribut: { "aria-hidden": "true" } },
    el("div", {
      kelas: "meter-isi",
      atribut: { style: `width:${Math.max(2, Math.min(100, persen))}%` },    })
  );
}

let urutanDropdown = 0;

/**
 * Dropdown bertema: tombol pemicu bergaya isian dan panel pilihan.
 * Panel memakai popover agar tampil di atas dialog dan tidak terpotong area gulir.
 * opsi: { label, placeholder, nilai, items, onPilih, kelas, tambah }
 * tambah: { label, labelKosong, placeholder, onSimpan(nama) }
 */
export function dropdown(opsi = {}) {
  const id = `dropdown-${++urutanDropdown}`;
  const dukungPopover =
    typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;
  let items = Array.isArray(opsi.items) ? opsi.items.slice() : [];
  let nilai = opsi.nilai ?? "";
  let indeksSorot = -1;
  let opsiSorot = [];
  let terbuka = false;
  let modeTambah = false;
  let waktuTutup = null;
  let inputTambah = null;
  let bukaTambah = null;
  let sibukTambah = false;

  const teks = el("span", { kelas: "dropdown-teks" });
  const tambahan = el("span", { kelas: "dropdown-tambahan" });
  const panah = ikon("panah-bawah", 18);
  const pemicu = el(
    "button",
    {
      kelas: "dropdown-pemicu",
      atribut: {
        type: "button",
        role: "combobox",
        "aria-haspopup": "listbox",
        "aria-expanded": "false",
        "aria-controls": `${id}-daftar`,
        "aria-label": opsi.label || opsi.placeholder || "Pilih",
      },
    },
    teks,
    tambahan,
    panah
  );

  const tombolKosong = opsi.tambah
    ? tombol(opsi.tambah.labelKosong || opsi.tambah.label, {
        jenis: "sekunder",
        ikonNama: "tambah",
        atribut: { type: "button" },
      })
    : null;
  if (tombolKosong) tombolKosong.classList.add("dropdown-tombol-kosong");

  const pegangan = el("div", {
    kelas: "dropdown-pegangan",
    atribut: { "aria-hidden": "true" },
  });
  const daftar = el("div", {
    kelas: "dropdown-daftar",
    atribut: {
      id: `${id}-daftar`,
      role: "listbox",
      "aria-label": opsi.label || opsi.placeholder || "Pilihan",
    },
  });
  const panel = el(
    "div",
    {
      kelas: "dropdown-panel",
      atribut: dukungPopover ? { popover: "manual" } : {},
    },
    pegangan,
    daftar
  );
  if (!dukungPopover) {
    panel.classList.add("dropdown-panel-tetap");
    panel.hidden = true;
  }

  const wadah = el(
    "div",
    { kelas: ["dropdown", opsi.kelas || ""].join(" ").trim() },
    pemicu,
    panel,
    tombolKosong
  );

  function itemDipilih() {
    return items.find((item) => String(item.nilai) === String(nilai)) || null;
  }

  function segarkanPemicu() {
    const item = itemDipilih();
    const tampil = item ? item.label : opsi.placeholder || "Pilih";
    teks.textContent = tampil;
    teks.classList.toggle("dropdown-teks-kosong", !item);
    pemicu.setAttribute(
      "aria-label",
      `${opsi.label || "Pilihan"}: ${tampil}`
    );
    tambahan.replaceChildren();
    if (item?.tambahan) tambahan.append(item.tambahan.cloneNode(true));

    const kosong = items.length === 0 && Boolean(opsi.tambah);
    pemicu.hidden = kosong;
    if (tombolKosong) tombolKosong.hidden = !kosong;
  }

  function aturSorot(indeks) {
    if (indeksSorot >= 0 && opsiSorot[indeksSorot]) {
      opsiSorot[indeksSorot].classList.remove("dropdown-sorot");
    }
    if (opsiSorot.length === 0) {
      pemicu.removeAttribute("aria-activedescendant");
      indeksSorot = -1;
      return;
    }
    indeksSorot = (indeks + opsiSorot.length) % opsiSorot.length;
    const node = opsiSorot[indeksSorot];
    node.classList.add("dropdown-sorot");
    pemicu.setAttribute("aria-activedescendant", node.id);
    node.scrollIntoView({ block: "nearest" });
  }

  function pilih(nilaiBaru, { fokus = true } = {}) {
    nilai = nilaiBaru ?? "";
    segarkanPemicu();
    tutup({ fokus, segera: true });
    if (typeof opsi.onPilih === "function") opsi.onPilih(nilai);
  }

  function buatOpsi(item, indeks) {
    const node = el(
      "button",
      {
        kelas: "dropdown-opsi",
        atribut: {
          type: "button",
          role: "option",
          id: `${id}-opsi-${indeks}`,
          "aria-selected": String(item.nilai) === String(nilai) ? "true" : "false",
          tabindex: "-1",
        },
      },
      el("span", { kelas: "dropdown-opsi-teks", teks: item.label }),
      item.tambahan || null,
      el(
        "span",
        { kelas: "dropdown-centang", atribut: { "aria-hidden": "true" } },
        ikon("centang", 18)
      )
    );

    node.addEventListener("click", () => pilih(item.nilai));
    node.addEventListener("pointermove", () => {
      if (modeTambah) return;
      aturSorot(indeks);
    });
    return node;
  }

  function gambarTambah() {
    const tambah = opsi.tambah;
    if (!tambah) return;
    sibukTambah = false;
    daftar.removeAttribute("role");
    daftar.removeAttribute("aria-label");

    inputTambah = el("input", {
      kelas: "input",
      atribut: {
        type: "text",
        autocomplete: "off",
        maxlength: "60",
        placeholder: tambah.placeholder || "Masukkan Nama",
        "aria-label": tambah.placeholder || "Masukkan Nama",
      },
    });
    const galat = el("p", {
      kelas: "pesan-galat-bidang",
      atribut: { role: "alert", hidden: "hidden" },
    });
    const simpan = tombol("Simpan", { atribut: { type: "submit" } });
    const batal = tombol("Batal", {
      jenis: "sekunder",
      atribut: { type: "button" },
    });

    function tampilkanGalat(pesan) {
      galat.textContent = pesan;
      galat.hidden = !pesan;
    }

    async function simpanNama() {
      if (sibukTambah) return;
      const nama = inputTambah.value.trim();
      tampilkanGalat("");

      if (!nama) {
        tampilkanGalat("Nama supplier wajib diisi.");
        inputTambah.focus();
        return;
      }
      if (nama.length > 60) {
        tampilkanGalat("Nama supplier maksimal 60 karakter.");
        inputTambah.focus();
        return;
      }

      sibukTambah = true;
      inputTambah.disabled = true;
      simpan.disabled = true;
      batal.disabled = true;
      simpan.textContent = "Menyimpan…";

      try {
        const hasil = await tambah.onSimpan(nama);
        nilai = hasil ?? "";
        segarkanPemicu();
        tutup({ fokus: true, segera: true });
        if (typeof opsi.onPilih === "function") opsi.onPilih(nilai);
      } catch (galatSimpan) {
        sibukTambah = false;
        inputTambah.disabled = false;
        simpan.disabled = false;
        batal.disabled = false;
        simpan.textContent = "Simpan";
        tampilkanGalat(galatSimpan?.message || "Supplier belum tersimpan.");
        inputTambah.focus();
      }
    }

    const form = el("form", {
      kelas: "dropdown-tambah",
      atribut: { novalidate: "novalidate" },
    });
    form.append(
      inputTambah,
      galat,
      el("div", { kelas: "dropdown-tambah-aksi" }, batal, simpan)
    );

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      event.stopPropagation();
      void simpanNama();
    });
    batal.addEventListener("click", () => {
      modeTambah = false;
      if (items.length === 0) {
        tutup();
        return;
      }
      gambarDaftar();
      posisikan();
      pemicu.focus();
    });

    daftar.replaceChildren(form);
    opsiSorot = [];
    indeksSorot = -1;
    pemicu.removeAttribute("aria-activedescendant");
    window.requestAnimationFrame(() => inputTambah?.focus());
  }

  function gambarDaftar() {
    opsiSorot = [];
    indeksSorot = -1;
    pemicu.removeAttribute("aria-activedescendant");
    daftar.setAttribute("role", "listbox");
    daftar.setAttribute(
      "aria-label",
      opsi.label || opsi.placeholder || "Pilihan"
    );

    if (modeTambah) {
      gambarTambah();
      return;
    }

    const bagian = items.map((item, indeks) => buatOpsi(item, indeks));
    if (opsi.tambah) {
      bukaTambah = el(
        "button",
        {
          kelas: "dropdown-opsi dropdown-aksi-tambah",
          atribut: { type: "button", role: "option", "aria-selected": "false", tabindex: "-1" },
        },
        el(
          "span",
          { kelas: "dropdown-opsi-teks", atribut: { style: "display:flex;align-items:center;gap:8px" } },
          ikon("tambah", 18),
          el("span", { teks: opsi.tambah.label })
        )
      );
      bukaTambah.addEventListener("click", () => {
        if (typeof opsi.tambah.onBuka === "function") {
          tutup({ fokus: false, segera: true });
          opsi.tambah.onBuka();
          return;
        }
        modeTambah = true;
        gambarDaftar();
        posisikan();
      });
      bagian.push(bukaTambah);
    }

    if (bagian.length === 0) {
      bagian.push(
        el("p", { kelas: "dropdown-kosong-teks", teks: "Belum ada pilihan." })
      );
    }

    daftar.replaceChildren(...bagian);
    opsiSorot = items.map((item, indeks) => daftar.children[indeks]);
    if (opsi.tambah) opsiSorot = opsiSorot.slice(0, items.length);
  }

  function posisikan() {
    const ponsel = window.matchMedia("(max-width: 767px)").matches;
    const jangkar = pemicu.hidden && tombolKosong ? tombolKosong : pemicu;
    const kotak = jangkar.getBoundingClientRect();

    if (ponsel) {
      panel.classList.add("dropdown-panel-sheet");
      panel.style.removeProperty("width");
      panel.style.removeProperty("left");
      panel.style.removeProperty("top");
      panel.style.removeProperty("max-height");
      daftar.style.removeProperty("max-height");
      return;
    }

    panel.classList.remove("dropdown-panel-sheet");

    if (!dukungPopover) {
      const tinggiPanel = Math.min(280, panel.getBoundingClientRect().height || 280);
      const ruangBawah = window.innerHeight - kotak.bottom - 12;
      panel.classList.toggle(
        "dropdown-panel-atas",
        ruangBawah < tinggiPanel && kotak.top > ruangBawah
      );
      panel.style.removeProperty("width");
      panel.style.removeProperty("left");
      panel.style.removeProperty("top");
      return;
    }

    const lebar = Math.max(
      180,
      Math.min(
        window.innerWidth - 16,
        pemicu.hidden ? 280 : kotak.width
      )
    );
    panel.style.width = `${lebar}px`;

    const tinggi = Math.min(280, panel.getBoundingClientRect().height || 280);
    const ruangBawah = window.innerHeight - kotak.bottom - 12;
    const ruangAtas = kotak.top - 12;
    const bukaBawah = ruangBawah >= tinggi || ruangBawah >= ruangAtas;
    const tinggiMaks = Math.min(280, Math.max(120, bukaBawah ? ruangBawah : ruangAtas));
    panel.style.maxHeight = `${tinggiMaks}px`;
    daftar.style.maxHeight = `${Math.max(80, tinggiMaks - 12)}px`;
    const top = bukaBawah
      ? Math.max(8, Math.min(kotak.bottom + 6, window.innerHeight - tinggiMaks - 8))
      : Math.max(8, kotak.top - tinggiMaks - 6);
    const left = Math.min(
      Math.max(8, kotak.left),
      Math.max(8, window.innerWidth - lebar - 8)
    );

    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
  }

  function tekanDokumen(event) {
    if (!terbuka) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      tutup();
      return;
    }

    if (modeTambah) return;

    if (event.key === "Tab") {
      tutup({ fokus: false, segera: true });
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const langkah = event.key === "ArrowDown" ? 1 : -1;
      aturSorot(indeksSorot < 0 ? (langkah > 0 ? 0 : items.length - 1) : indeksSorot + langkah);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      aturSorot(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      aturSorot(items.length - 1);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const item = items[indeksSorot];
      if (item) pilih(item.nilai);
      return;
    }
    if (event.key.length === 1 && /\S/.test(event.key)) {
      const huruf = event.key.toLowerCase();
      const posisi = items.findIndex((item) =>
        String(item.label).toLowerCase().startsWith(huruf)
      );
      if (posisi >= 0) {
        event.preventDefault();
        aturSorot(posisi);
      }
    }
  }

  function tekanLuar(event) {
    if (!terbuka) return;
    // composedPath ikut memeriksa target di dalam panel popover/top layer.
    const jalur =
      typeof event.composedPath === "function" ? event.composedPath() : [];
    if (jalur.includes(wadah) || wadah.contains(event.target)) return;
    tutup({ fokus: false });
  }

  function tutupLayar() {
    if (terbuka) tutup({ fokus: false });
  }

  let lepasDialog = null;
  let waktuPasangLuar = null;

  function pasangPendengar() {
    // Pendengar klik-di-luar dipasang pada tick berikutnya agar ketukan yang
    // membuka panel tidak langsung menutupnya lagi.
    window.clearTimeout(waktuPasangLuar);
    waktuPasangLuar = window.setTimeout(() => {
      waktuPasangLuar = null;
      if (terbuka) document.addEventListener("pointerdown", tekanLuar, true);
    }, 0);
    document.addEventListener("keydown", tekanDokumen, true);

    const dialog = wadah.closest("dialog");
    if (dialog) {
      const isiDialog = dialog.querySelector(".dialog-isi");
      lepasDialog = () => {
        dialog.removeEventListener("close", tutupLayar);
        isiDialog?.removeEventListener("scroll", tutupLayar);
        lepasDialog = null;
      };
      dialog.addEventListener("close", tutupLayar);
      isiDialog?.addEventListener("scroll", tutupLayar, { passive: true });
    }
  }

  function lepasPendengar() {
    window.clearTimeout(waktuPasangLuar);
    waktuPasangLuar = null;
    document.removeEventListener("pointerdown", tekanLuar, true);
    document.removeEventListener("keydown", tekanDokumen, true);
    if (lepasDialog) lepasDialog();
  }

  function buka({ tambah = false, fokus = true } = {}) {
    if (waktuTutup) {
      window.clearTimeout(waktuTutup);
      waktuTutup = null;
    }
    panel.classList.remove("dropdown-panel-keluar");
    terbuka = true;
    modeTambah = Boolean(tambah && opsi.tambah);
    pemicu.setAttribute("aria-expanded", "true");
    gambarDaftar();

    if (dukungPopover) {
      if (!panel.matches(":popover-open")) {
        panel.style.visibility = "hidden";
        panel.showPopover();
      }
    } else {
      panel.hidden = false;
    }

    posisikan();
    panel.style.removeProperty("visibility");
    pasangPendengar();

    if (modeTambah) {
      inputTambah?.focus();
    } else if (fokus) {
      pemicu.focus();
      const terpilih = items.findIndex(
        (item) => String(item.nilai) === String(nilai)
      );
      aturSorot(terpilih >= 0 ? terpilih : 0);
    }
  }

  function tutup({ fokus = true, segera = false } = {}) {
    if (!terbuka) return;
    terbuka = false;
    pemicu.setAttribute("aria-expanded", "false");
    pemicu.removeAttribute("aria-activedescendant");
    lepasPendengar();

    const selesai = () => {
      panel.classList.remove("dropdown-panel-keluar");
      if (dukungPopover) {
        try {
          if (panel.isConnected && panel.matches(":popover-open")) panel.hidePopover();
        } catch {
          /* Panel sudah dilepas dari DOM. */
        }
      } else {
        panel.hidden = true;
      }
      waktuTutup = null;
    };

    if (segera || kurangiGerak()) {
      selesai();
    } else {
      panel.classList.add("dropdown-panel-keluar");
      waktuTutup = window.setTimeout(selesai, kurangiGerak() ? 400 : 500);
    }

    modeTambah = false;
    if (fokus && !pemicu.hidden) pemicu.focus();
    else if (fokus && tombolKosong) tombolKosong.focus();
  }

  pemicu.addEventListener("click", () => {
    if (terbuka) tutup();
    else buka();
  });
  pemicu.addEventListener("keydown", (event) => {
    if (terbuka) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === " ") {
      event.preventDefault();
      buka();
    }
  });
  tombolKosong?.addEventListener("click", () => {
    if (typeof opsi.tambah?.onBuka === "function") {
      opsi.tambah.onBuka();
      return;
    }
    buka({ tambah: true });
  });

  function setItems(daftarBaru, nilaiBaru) {
    items = Array.isArray(daftarBaru) ? daftarBaru.slice() : [];
    if (nilaiBaru !== undefined) nilai = nilaiBaru ?? "";
    else if (!items.some((item) => String(item.nilai) === String(nilai))) nilai = "";
    segarkanPemicu();
    if (terbuka && !modeTambah) {
      gambarDaftar();
      posisikan();
    }
  }

  function setNilai(nilaiBaru) {
    nilai = nilaiBaru ?? "";
    segarkanPemicu();
  }

  segarkanPemicu();

  return {
    wadah,
    pemicu,
    panel,
    setItems,
    setNilai,
    buka,
    tutup,
    nilai: () => nilai,
  };
}
