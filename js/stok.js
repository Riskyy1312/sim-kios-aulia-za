import {
  badgeHabis,
  badgeStatus,
  catatan,
  chipFilter,
  dropdown,
  el,
  keadaanGalat,
  keadaanKosong,
  kartu,
  kepalaHalaman,
  kolomCari,
  rupiah,
  kurangiGerak,
  sembunyikanWadah,
  skeletonTabel,
  tabInteraktif,
  tutupDialogAnimasi,
  tabel,
  tanggalPendek,
  tombol,
  uuidOperasi,
} from "./komponen.js";
import { jalankan, jalankanRpc } from "./db.js";
import { muatSemua, selisihHari, statusKedaluwarsa, tanggalWIT } from "./data.js";
import { ikon } from "./ikon.js";

const FILTER = [
  { id: "semua", label: "Semua" },
  { id: "menipis", label: "Hampir habis" },
  { id: "habis", label: "Habis" },
];

const PILIHAN_HARI = [7, 14, 30];
const BATAS_INT = 2147483647;
let urutanId = 0;

/* Tombol Tambah barang melayang: sembunyi saat menggulir ke bawah. */
let gulirTerakhirStok = 0;
let bingkaiGulirStok = 0;

function perbaruiTombolMelayangStok() {
  bingkaiGulirStok = 0;
  const melayang = document.querySelector(".tombol-tambah-melayang");
  if (!melayang) return;

  const posisi = window.scrollY || 0;
  const keBawah = posisi > gulirTerakhirStok + 4;
  const keAtas = posisi < gulirTerakhirStok - 4;

  if (posisi <= 96 || keAtas) melayang.classList.remove("tombol-tambah-sembunyi");
  else if (keBawah) melayang.classList.add("tombol-tambah-sembunyi");

  if (keBawah || keAtas || posisi <= 96) gulirTerakhirStok = posisi;
}

window.addEventListener(
  "scroll",
  () => {
    if (bingkaiGulirStok) return;
    bingkaiGulirStok = window.requestAnimationFrame(perbaruiTombolMelayangStok);
  },
  { passive: true }
);

function idBaru(awalan) {
  urutanId += 1;
  return `${awalan}-${urutanId}`;
}

/** Urutan stok masuk: kedaluwarsa terdekat dahulu, lalu tanpa tanggal terlama dahulu. */
function urutKedaluwarsa(a, b) {
  if (a.tanggal_kedaluwarsa && b.tanggal_kedaluwarsa) {
    return a.tanggal_kedaluwarsa.localeCompare(b.tanggal_kedaluwarsa);
  }
  if (a.tanggal_kedaluwarsa) return -1;
  if (b.tanggal_kedaluwarsa) return 1;
  return String(a.waktu).localeCompare(String(b.waktu));
}

function tanggalMasuk(waktu) {
  return tanggalPendek(tanggalWIT(new Date(waktu)));
}

function teksSisa(jumlah) {
  return jumlah === 0 ? "Habis" : `Sisa ${jumlah}`;
}

function bacaBilangan(nilai, min = 0, maks = BATAS_INT) {
  const teks = String(nilai ?? "").trim();
  if (!/^\d+$/.test(teks)) return null;
  const angka = Number(teks);
  if (!Number.isSafeInteger(angka) || angka < min || angka > maks) return null;
  return angka;
}

function tanggalValid(nilai) {
  const teks = String(nilai || "").trim();
  if (!teks) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) return false;
  const [tahun, bulan, hari] = teks.split("-").map(Number);
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  return (
    tanggal.getUTCFullYear() === tahun &&
    tanggal.getUTCMonth() === bulan - 1 &&
    tanggal.getUTCDate() === hari
  );
}

function bidang(label, kontrol, hint, id) {
  return el(
    "div",
    { kelas: "bidang" },
    el("label", {
      kelas: "label-bidang",
      teks: label,
      atribut: id ? { for: id } : {},
    }),
    kontrol,
    hint ? el("p", { kelas: "hint", teks: hint }) : null
  );
}

function inputTeks(id, nilai = "", placeholder = "") {
  return el("input", {
    kelas: "input",
    atribut: {
      id,
      type: "text",
      autocomplete: "off",
      value: nilai,
      placeholder,
    },
  });
}

function inputAngka(id, nilai = "", min = "0", placeholder = "") {
  return el("input", {
    kelas: "input",
    atribut: {
      id,
      type: "number",
      inputmode: "numeric",
      min,
      step: "1",
      value: nilai,
      placeholder,
    },
  });
}

/**
 * Isian tanggal kedaluwarsa: tampil seperti isian dengan placeholder dan ikon
 * kalender. Input date asli disembunyikan di belakang dan dipanggil dengan
 * showPicker(); bila tidak didukung, ketukan langsung membuka pemilih bawaan.
 */
function buatIsianTanggal(id, nilaiAwal = "", placeholder = "Pilih Tanggal Kedaluwarsa") {
  const input = el("input", {
    kelas: "isian-tanggal-asli",
    atribut: {
      type: "date",
      value: nilaiAwal,
      tabindex: "-1",
      "aria-hidden": "true",
    },
  });
  const teks = el("span", { kelas: "isian-tanggal-teks" });
  const tampil = el(
    "button",
    {
      kelas: "isian-tanggal-tampil",
      atribut: { type: "button", id, "aria-label": placeholder },
    },
    teks,
    ikon("kalender", 20)
  );
  const hapus = el(
    "button",
    {
      kelas: "isian-tanggal-hapus",
      atribut: {
        type: "button",
        "aria-label": "Kosongkan tanggal kedaluwarsa",
        hidden: "hidden",
      },
    },
    ikon("silang", 16)
  );
  const wadah = el("div", { kelas: "isian-tanggal" }, input, tampil, hapus);

  function segarkan() {
    const nilai = input.value;
    const labelTerpilih = nilai ? tanggalPendek(nilai) : placeholder;
    teks.textContent = labelTerpilih;
    teks.classList.toggle("isian-tanggal-kosong", !nilai);
    wadah.classList.toggle("ada-nilai", Boolean(nilai));
    tampil.setAttribute(
      "aria-label",
      nilai ? `Tanggal kedaluwarsa: ${labelTerpilih}` : placeholder
    );
    hapus.hidden = !nilai;
  }

  function bukaPemilih() {
    if (typeof input.showPicker === "function") {
      try {
        input.showPicker();
        return;
      } catch {
        /* Lanjut ke cadangan klik langsung. */
      }
    }
    // Cadangan: input date di belakang dibiarkan menerima ketukan langsung.
    input.style.pointerEvents = "auto";
    input.click();
    input.style.pointerEvents = "";
  }

  tampil.addEventListener("click", bukaPemilih);
  input.addEventListener("change", segarkan);
  input.addEventListener("input", segarkan);
  hapus.addEventListener("click", () => {
    input.value = "";
    segarkan();
    tampil.focus();
  });

  segarkan();

  return { wadah, input, fokus: () => tampil.focus(), segarkan };
}

/** Bagian Barang Kartonan: saklar iOS, isian isi, dan centang Jual Eceran. */
function buatBagianKartonan() {
  const saklarId = idBaru("kartonan");
  const isiId = idBaru("kartonan-isi");
  const eceranId = idBaru("kartonan-eceran");
  const hasilId = idBaru("kartonan-hasil");

  const saklar = el("input", {
    atribut: {
      type: "checkbox",
      id: saklarId,
      role: "switch",
      "aria-checked": "false",
    },
  });
  const isi = inputAngka(isiId, "", "2", "Masukkan Isi per Karton/Lusin");
  const eceran = el("input", { atribut: { type: "checkbox", id: eceranId } });

  const bidangSaklar = el(
    "div",
    { kelas: "bidang bidang-lebar bidang-kartonan-saklar" },
    el(
      "label",
      { kelas: "saklar", atribut: { for: saklarId } },
      saklar,
      el("span", { kelas: "saklar-jalur", atribut: { "aria-hidden": "true" } }),
      el("span", { kelas: "saklar-label", teks: "Barang Kartonan" })
    )
  );

  const bidangIsi = bidang("Isi per Karton/Lusin", isi, null, isiId);
  bidangIsi.classList.add("bidang-kartonan-isi");
  bidangIsi.hidden = true;

  const bidangEceran = el(
    "div",
    { kelas: "bidang bidang-eceran bidang-kartonan-eceran" },
    el(
      "label",
      { kelas: "centang", atribut: { for: eceranId } },
      eceran,
      el("span", { teks: "Jual Eceran" })
    )
  );
  bidangEceran.hidden = true;

  const hasil = el("p", {
    kelas: "hasil-hitung bidang-lebar bidang-kartonan-hasil",
    atribut: { id: hasilId, "aria-live": "polite" },
  });
  hasil.hidden = true;

  return { saklar, isi, eceran, bidangSaklar, bidangIsi, bidangEceran, hasil };
}

/** Jumlah dan harga beli yang dikirim: per barang bila Jual Eceran, per karton/lusin bila tidak. */
function konversiKartonan(jumlahKarton, isiKarton, hargaKarton, eceran) {
  if (!eceran) return { jumlah: jumlahKarton, harga: hargaKarton };
  return {
    jumlah: jumlahKarton * isiKarton,
    harga: Math.max(1, Math.round(hargaKarton / isiKarton)),
  };
}

function teksHasilKartonan(jumlahKarton, isiKarton, hargaKarton, eceran) {
  if (!eceran) {
    return `Masuk: ${jumlahKarton} karton/lusin, ${rupiah(hargaKarton)} per karton/lusin`;
  }
  const { jumlah, harga } = konversiKartonan(jumlahKarton, isiKarton, hargaKarton, true);
  return `Masuk: ${jumlah} barang, ${rupiah(harga)} per barang`;
}

function selTumpuk(...isi) {
  return el("div", { kelas: "sel-tumpuk" }, ...isi);
}

/**
 * Membuat satu halaman Stok Barang yang baru.
 * State disimpan di dalam closure agar tidak tercampur saat pindah halaman.
 */
function buatHalamanStok() {
  const state = {
    barang: [],
    suppliers: [],
    batches: [],
    hargaTerakhir: new Map(),
    pengaturan: {
      hariKedaluwarsa: 14,
    },
    cari: "",
    filter: "semua",
    tab: "barang",
    memuat: true,
    galat: null,
    nomorMuat: 0,
  };

  let waktuPesan = null;
  let waktuCari = null;

  const fragmen = document.createDocumentFragment();
  const kepala = kepalaHalaman("Stok Barang", "Kelola barang, stok, dan kedaluwarsa.");

  const isi = el("div", { kelas: "isi-halaman isi-stok" });
  const pesanWadah = el("div", { kelas: "pesan-wadah" });

  const kolomPencarian = kolomCari("Cari nama barang", "Cari nama barang");
  const inputCari = kolomPencarian.querySelector("input");
  inputCari.disabled = true;

  const tombolPengaturan = tombol("Atur Kedaluwarsa", {
    jenis: "sekunder",
    ikonNama: "kalender",
  });
  // Label dipendekkan di mobile agar chip filter tetap punya ruang.
  tombolPengaturan.replaceChildren(
    tombolPengaturan.firstChild,
    el("span", { kelas: "desktop-saja", teks: "Atur Kedaluwarsa" }),
    el("span", { kelas: "mobile-saja", teks: "Atur" })
  );
  tombolPengaturan.setAttribute("aria-label", "Atur Kedaluwarsa");
  const tombolTambah = tombol("Tambah barang", { ikonNama: "tambah" });
  tombolPengaturan.disabled = true;
  tombolTambah.disabled = true;

  // Tombol Tambah barang versi melayang untuk mobile.
  const tombolTambahMelayang = tombol("Tambah barang", {
    ikonNama: "tambah",
    atribut: { type: "button", hidden: "hidden" },
  });
  tombolTambahMelayang.classList.add("tombol-tambah-melayang");
  tombolTambahMelayang.disabled = true;

  const tombolFilter = FILTER.map((item) => {
    const tombolFilterItem = chipFilter(item.label, item.id === "semua");
    tombolFilterItem.dataset.filter = item.id;
    tombolFilterItem.disabled = true;
    tombolFilterItem.addEventListener("click", () => {
      state.filter = item.id;
      renderDaftar();
    });
    return tombolFilterItem;
  });

  const toolbar = kartu(
    { kelas: "toolbar-stok" },
    el(
      "div",
      { kelas: "toolbar" },
      el("div", { kelas: "toolbar-kiri" }, kolomPencarian),
      el("div", { kelas: "toolbar-aksi" }, tombolPengaturan, tombolTambah)
    ),
    el("div", { kelas: "filter-baris" }, ...tombolFilter)
  );

  const tabWadah = el("div");
  const daftarWadah = el("div");
  const kedaluwarsaWadah = el("div");
  const arsipWadah = el("div");

  isi.append(pesanWadah, toolbar, tabWadah, tombolTambahMelayang);
  fragmen.append(kepala, isi);

  inputCari.addEventListener("input", () => {
    window.clearTimeout(waktuCari);
    waktuCari = window.setTimeout(() => {
      state.cari = inputCari.value.trim();
      renderDaftar();
    }, 120);
  });

  tombolTambah.addEventListener("click", () => bukaFormBarang());
  tombolTambahMelayang.addEventListener("click", () => bukaFormBarang());
  tombolPengaturan.addEventListener("click", () => bukaAturKedaluwarsa());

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

  function tampilkanGalatAksi(pesan, ulangi) {
    window.clearTimeout(waktuPesan);
    pesanWadah.replaceChildren(
      keadaanGalat({
        judul: "Aksi belum berhasil",
        pesan,
        onCobaLagi: ulangi,
      })
    );
  }

  function aktifkanFilter(nilai) {
    for (const tombolFilterItem of tombolFilter) {
      const aktif = tombolFilterItem.dataset.filter === nilai;
      tombolFilterItem.classList.toggle("chip-aktif", aktif);
      tombolFilterItem.setAttribute("aria-pressed", aktif ? "true" : "false");
    }
  }

  function tampilkanSkeleton() {
    inputCari.disabled = true;
    tombolTambah.disabled = true;
    tombolPengaturan.disabled = true;
    for (const tombolFilterItem of tombolFilter) tombolFilterItem.disabled = true;

    tabWadah.replaceChildren(
      kartu({ judul: "Daftar barang" }, skeletonTabel(5))
    );
    daftarWadah.replaceChildren();
    kedaluwarsaWadah.replaceChildren();
    arsipWadah.replaceChildren();
  }

  function tampilkanGalatHalaman(pesan) {
    inputCari.disabled = true;
    tombolTambah.disabled = true;
    tombolPengaturan.disabled = true;
    for (const tombolFilterItem of tombolFilter) tombolFilterItem.disabled = true;

    tabWadah.replaceChildren(
      kartu(
        { judul: "Daftar barang" },
        keadaanGalat({
          judul: "Data barang belum bisa dimuat",
          pesan,
          onCobaLagi: () => muatData(),
        })
      )
    );
    daftarWadah.replaceChildren();
    kedaluwarsaWadah.replaceChildren();
    arsipWadah.replaceChildren();
  }

  async function ambilData() {
    const [barangRows, supplierRows, batchRows, hargaRows, pengaturanRows] =
      await Promise.all([
        muatSemua(
          (klien) =>
            klien
              .from("barang")
              .select(
                "id,nama,harga_jual,stok,aktif,batas_menipis,kunci_pesan_ulang,dibuat_pada,barang_supplier(is_utama,supplier:supplier_id(id,nama))"
              )
              .order("nama", { ascending: true })
              .order("id", { ascending: true }),
          "memuat barang"
        ),
        muatSemua(
          (klien) =>
            klien
              .from("supplier")
              .select("id,nama")
              .order("nama", { ascending: true })
              .order("id", { ascending: true }),
          "memuat supplier"
        ),
        muatSemua(
          (klien) =>
            klien
              .from("restok")
              .select(
                "id,barang_id,jumlah,harga_beli,tanggal_kedaluwarsa,sisa,jenis,waktu"
              )
              .gt("sisa", 0)
              .order("tanggal_kedaluwarsa", { ascending: true, nullsFirst: false })
              .order("waktu", { ascending: true })
              .order("id", { ascending: true }),
          "memuat stok masuk"
        ),
        muatSemua(
          (klien) =>
            klien
              .from("restok")
              .select("barang_id,harga_beli,waktu,jenis")
              .order("waktu", { ascending: false })
              .order("id", { ascending: false }),
          "memuat harga beli terakhir"
        ),
        jalankan(
          (klien) => klien.from("pengaturan").select("kunci,nilai"),
          "memuat pengaturan"
        ),
      ]);

    const barang = (barangRows || []).map((item) => {
      const hubunganBarang = Array.isArray(item.barang_supplier)
        ? item.barang_supplier
        : item.barang_supplier
          ? [item.barang_supplier]
          : [];
      const relasi = hubunganBarang
        .map((hubungan) => {
          const supplier = Array.isArray(hubungan.supplier)
            ? hubungan.supplier[0]
            : hubungan.supplier;
          if (!supplier) return null;
          return {
            id: supplier.id,
            nama: supplier.nama,
            is_utama: Boolean(hubungan.is_utama),
          };
        })
        .filter(Boolean);

      return { ...item, supplier: relasi };
    });

    const petaBarang = new Map(barang.map((item) => [item.id, item]));
    const batches = (batchRows || []).map((batch) => ({
      ...batch,
      barang_nama: petaBarang.get(batch.barang_id)?.nama || "Barang",
    }));

    const hargaTerakhir = new Map();
    for (const row of hargaRows || []) {
      if (!hargaTerakhir.has(row.barang_id)) {
        hargaTerakhir.set(row.barang_id, row);
      }
    }

    const petaPengaturan = new Map(
      (pengaturanRows || []).map((row) => [row.kunci, String(row.nilai)])
    );
    const hariPengaturan = bacaBilangan(
      petaPengaturan.get("hari_kedaluwarsa"),
      1,
      365
    );

    return {
      barang,
      suppliers: supplierRows || [],
      batches,
      hargaTerakhir,
      pengaturan: {
        hariKedaluwarsa: hariPengaturan === null ? 14 : hariPengaturan,
      },
    };
  }

  function terapkanData(data) {
    state.barang = data.barang;
    state.suppliers = data.suppliers;
    state.batches = data.batches;
    state.hargaTerakhir = data.hargaTerakhir;
    state.pengaturan = data.pengaturan;
    state.memuat = false;
    state.galat = null;
  }

  async function muatData({ senyap = false } = {}) {
    const nomor = ++state.nomorMuat;

    if (!senyap) {
      state.memuat = true;
      state.galat = null;
      pesanWadah.replaceChildren();
      tampilkanSkeleton();
    }

    try {
      const data = await ambilData();
      if (nomor !== state.nomorMuat || !isi.isConnected) return;
      terapkanData(data);
      renderSemua();
    } catch (galat) {
      if (nomor !== state.nomorMuat || !isi.isConnected) return;
      state.memuat = false;

      if (senyap && state.barang.length) {
        tampilkanGalatAksi(galat.message, () => muatData());
        return;
      }

      state.galat = galat.message;
      renderSemua();
    }
  }

  function renderSemua() {
    if (state.memuat) {
      tampilkanSkeleton();
      return;
    }

    if (state.galat) {
      tampilkanGalatHalaman(state.galat);
      return;
    }

    inputCari.disabled = false;
    tombolTambah.disabled = false;
    tombolTambahMelayang.disabled = false;
    tombolPengaturan.disabled = false;
    for (const tombolFilterItem of tombolFilter) tombolFilterItem.disabled = false;

    renderTabs();
    renderDaftar();
    renderKedaluwarsa();
    renderArsip();
  }

  function batchKedaluwarsa() {
    return state.batches
      .filter((batch) => {
        if (!batch.tanggal_kedaluwarsa) return false;
        const selisih = selisihHari(batch.tanggal_kedaluwarsa);
        return selisih !== null && selisih <= state.pengaturan.hariKedaluwarsa;
      })
      .sort(
        (a, b) =>
          a.tanggal_kedaluwarsa.localeCompare(b.tanggal_kedaluwarsa) ||
          a.barang_nama.localeCompare(b.barang_nama)
      );
  }

  function renderTabs() {
    const jumlah = batchKedaluwarsa().length;
    const daftar = [
      { id: "barang", label: "Barang", isi: [daftarWadah] },
      {
        id: "kedaluwarsa",
        label: jumlah > 0 ? `Kedaluwarsa (${jumlah})` : "Kedaluwarsa",
        isi: [kedaluwarsaWadah],
      },
      { id: "arsip", label: "Arsip", isi: [arsipWadah] },
    ];
    const awal = Math.max(0, daftar.findIndex((item) => item.id === state.tab));
    toolbar.hidden = state.tab !== "barang";
    tombolTambahMelayang.hidden = state.tab !== "barang";

    tabWadah.replaceChildren(
      tabInteraktif(daftar, "Bagian stok barang", {
        awal,
        kelas: "tab-segmen tab-segmen-stok",
        onGanti: (indeks, item) => {
          state.tab = item.id;
          toolbar.hidden = item.id !== "barang";
          tombolTambahMelayang.hidden = item.id !== "barang";
        },
      })
    );
  }

  function petaKedaluwarsaTerdekat() {
    const peta = new Map();
    for (const batch of state.batches) {
      if (!batch.tanggal_kedaluwarsa) continue;
      const sekarang = peta.get(batch.barang_id);
      if (!sekarang || batch.tanggal_kedaluwarsa < sekarang.tanggal_kedaluwarsa) {
        peta.set(batch.barang_id, batch);
      }
    }
    return peta;
  }

  function filterBarang(aktif) {
    const cari = state.cari.toLowerCase();

    return aktif.filter((item) => {
      if (cari && !item.nama.toLowerCase().includes(cari)) return false;

      if (state.filter === "menipis") {
        return item.stok > 0 && item.stok <= item.batas_menipis;
      }
      if (state.filter === "habis") return item.stok === 0;
      return true;
    });
  }

  function daftarBatchBarang(barangId) {
    return state.batches
      .filter((batch) => batch.barang_id === barangId)
      .sort(urutKedaluwarsa);
  }

  function barisRincianBatch(batch) {
    const status = statusKedaluwarsa(
      batch.tanggal_kedaluwarsa,
      state.pengaturan.hariKedaluwarsa
    );

    return el(
      "div",
      { kelas: "rincian-baris" },
      el("span", { teks: `Masuk ${tanggalMasuk(batch.waktu)}` }),
      el("span", { teks: teksSisa(batch.sisa) }),
      el("span", {
        teks: batch.tanggal_kedaluwarsa
          ? tanggalPendek(batch.tanggal_kedaluwarsa)
          : "Tanpa tanggal",
      }),
      status ? badgeStatus(status.label, status.jenis) : null
    );
  }

  function barisBarang(item, petaKedaluwarsa) {
    const batch = petaKedaluwarsa.get(item.id);
    const statusBatch = batch
      ? statusKedaluwarsa(batch.tanggal_kedaluwarsa, state.pengaturan.hariKedaluwarsa)
      : null;

    const statusStok =
      item.stok === 0 ? "habis" : item.stok <= item.batas_menipis ? "menipis" : null;

    const rincianId = idBaru(`rincian-stok-${item.id}`);
    const batches = daftarBatchBarang(item.id);
    const rincian = el(
      "div",
      { kelas: "rincian-lipat", atribut: { id: rincianId } },
      el(
        "div",
        { kelas: "daftar-rincian" },
        ...(batches.length
          ? batches.map((batchItem) => barisRincianBatch(batchItem))
          : [el("p", { kelas: "tabel-sub", teks: "Belum ada stok masuk bersisa." })])
      )
    );

    const bukaTutup = el(
      "button",
      {
        kelas: "tombol-buka-rincian",
        atribut: {
          type: "button",
          "aria-expanded": "false",
          "aria-controls": rincianId,
          "aria-label": `Tampilkan stok masuk ${item.nama}`,
        },
      },
      ikon("panah-bawah", 18)
    );

    bukaTutup.addEventListener("click", () => {
      const lipat = document.getElementById(rincianId);
      const barisRincian = lipat?.closest("tr");
      if (!lipat || !barisRincian) return;
      const buka = !lipat.classList.contains("rincian-terbuka");

      if (buka) {
        barisRincian.hidden = false;
        window.requestAnimationFrame(() => lipat.classList.add("rincian-terbuka"));
      } else {
        lipat.classList.remove("rincian-terbuka");
        window.setTimeout(() => {
          if (!lipat.classList.contains("rincian-terbuka")) barisRincian.hidden = true;
        }, kurangiGerak() ? 0 : 900);
      }

      bukaTutup.setAttribute("aria-expanded", buka ? "true" : "false");
      bukaTutup.setAttribute(
        "aria-label",
        `${buka ? "Sembunyikan" : "Tampilkan"} stok masuk ${item.nama}`
      );
    });

    /* Fragmen, bukan div pembungkus: di mobile isi sel menjadi item grid langsung. */
    const nama = document.createDocumentFragment();
    nama.append(
      el(
        "div",
        { kelas: "baris-barang-kepala" },
        el("span", {
          kelas: statusStok ? "tabel-nama tabel-nama-status" : "tabel-nama",
          teks: item.nama,
        }),
        bukaTutup
      )
    );
    if (batch) {
      nama.append(
        el(
          "span",
          { kelas: "tabel-sub tabel-sub-kedaluwarsa" },
          `Kedaluwarsa terdekat: ${tanggalPendek(batch.tanggal_kedaluwarsa)}`,
          statusBatch ? badgeStatus(statusBatch.label, statusBatch.jenis) : null
        )
      );
    }

    const stok =
      statusStok === "habis"
        ? el("div", { kelas: "stok-sel stok-habis" }, badgeHabis())
        : el(
            "div",
            { kelas: statusStok ? `stok-sel stok-${statusStok}` : "stok-sel" },
            el("span", { kelas: "stok-angka", teks: `${item.stok} unit` }),
            statusStok
              ? el(
                  "span",
                  { kelas: `stok-status stok-status-${statusStok}` },
                  ikon("peringatan", 14),
                  el("span", { teks: "Menipis" })
                )
              : null
          );

    const aksi = el(
      "div",
      { kelas: "sel-aksi" },
      tombol("Ubah", {
        jenis: "sekunder",
        kecil: true,
        atribut: { "aria-label": `Ubah ${item.nama}` },
      }),
      tombol("Tambah stok", {
        jenis: "sekunder",
        kecil: true,
        atribut: { "aria-label": `Tambah stok ${item.nama}` },
      }),
      tombol("Koreksi", {
        jenis: "sekunder",
        kecil: true,
        atribut: { "aria-label": `Koreksi stok ${item.nama}` },
      })
    );

    const [tombolUbah, tombolTambahStok, tombolKoreksi] = aksi.children;
    tombolUbah.addEventListener("click", () => bukaFormBarang(item));
    tombolTambahStok.addEventListener("click", () => bukaFormRestok(item));
    tombolKoreksi.addEventListener("click", () => bukaFormKoreksi(item));

    return [
      {
        kelas: "baris-barang",
        sel: [
          { isi: nama, label: "Barang" },
          { isi: stok, label: "Stok", kelas: "kanan" },
          { isi: rupiah(item.harga_jual), label: "Harga", kelas: "kanan" },
          { isi: aksi, label: "Aksi" },
        ],
      },
      {
        kelas: "baris-rincian",
        atribut: { hidden: "hidden" },
        sel: [{ isi: rincian, label: "", span: 4 }],
      },
    ];
  }

  function renderDaftar() {
    if (state.memuat || state.galat) return;

    const aktif = state.barang.filter((item) => item.aktif);
    const petaKedaluwarsa = petaKedaluwarsaTerdekat();
    const hasil = filterBarang(aktif);

    aktifkanFilter(state.filter);

    let isiKartu;

    if (aktif.length === 0) {
      isiKartu = keadaanKosong({
        ikonNama: "stok",
        judul: "Belum ada barang",
        pesan:
          "Mulai dengan menekan Tambah barang di atas, lalu isi stok awal beserta harga belinya.",
      });
    } else if (hasil.length === 0) {
      const adaPencarian = state.cari.length > 0;
      isiKartu = keadaanKosong({
        ikonNama: "cari",
        judul: adaPencarian ? "Barang tidak ditemukan" : "Tidak ada barang pada filter ini",
        pesan: adaPencarian
          ? `Tidak ada barang yang namanya mengandung “${state.cari}”.`
          : "Ubah filter atau tampilkan semua barang.",
        aksi: {
          label: adaPencarian ? "Hapus pencarian" : "Tampilkan semua",
          ikonNama: "segarkan",
          onKlik: () => {
            state.cari = "";
            state.filter = "semua";
            inputCari.value = "";
            renderDaftar();
            inputCari.focus();
          },
        },
      });
    } else {
      isiKartu = tabel({
        kelas: "tabel-stok tabel-barang-stok",
        kepala: [
          "Barang",
          { teks: "Stok", kelas: "kanan" },
          { teks: "Harga", kelas: "kanan" },
          "Aksi",
        ],
        baris: hasil.flatMap((item) => barisBarang(item, petaKedaluwarsa)),
      });
    }

    daftarWadah.replaceChildren(kartu({ judul: "Daftar barang" }, isiKartu));
  }

  function renderKedaluwarsa() {
    if (state.memuat || state.galat) return;

    const kedaluwarsa = batchKedaluwarsa();

    const totalNilai = kedaluwarsa.reduce(
      (jumlah, batch) => jumlah + batch.sisa * batch.harga_beli,
      0
    );

    let isiKartu;
    if (kedaluwarsa.length === 0) {
      isiKartu = keadaanKosong({
        ikonNama: "centang",
        judul: "Tidak ada stok masuk kedaluwarsa",
        pesan: `Stok masuk yang sudah lewat atau akan kedaluwarsa dalam ${state.pengaturan.hariKedaluwarsa} hari akan muncul di sini.`,
      });
    } else {
      const baris = kedaluwarsa.map((batch) => {
        const status = statusKedaluwarsa(
          batch.tanggal_kedaluwarsa,
          state.pengaturan.hariKedaluwarsa
        );
        const lewat = status?.selisih < 0;
        const aksi = lewat
          ? el(
              "div",
              { kelas: "sel-aksi" },
              tombol("Buang", {
                jenis: "bahaya",
                kecil: true,
                atribut: { "aria-label": `Buang stok masuk ${batch.barang_nama}` },
              })
            )
          : el("span", { kelas: "teks-bantu", teks: "—" });
        if (lewat) {
          aksi.firstElementChild.addEventListener("click", () =>
            bukaKonfirmasiBuang(batch)
          );
        }

        return {
          sel: [
            { isi: batch.barang_nama, label: "Barang" },
            {
              isi: selTumpuk(
                el("span", { teks: tanggalPendek(batch.tanggal_kedaluwarsa) }),
                badgeStatus(status?.label || "—", status?.jenis || "peringatan")
              ),
              label: "Kedaluwarsa",
            },
            { isi: `${batch.sisa} unit`, label: "Sisa", kelas: "kanan" },
            { isi: rupiah(batch.sisa * batch.harga_beli), label: "Nilai", kelas: "kanan" },
            { isi: aksi, label: "Aksi" },
          ],
        };
      });

      isiKartu = el(
        "div",
        {},
        tabel({
          kelas: "tabel-kedaluwarsa",
          kepala: ["Barang", "Kedaluwarsa", "Sisa", "Nilai", "Aksi"],
          baris,
        }),
        el(
          "div",
          { kelas: "ringkasan" },
          el(
            "div",
            { kelas: "ringkasan-baris ringkasan-baris-besar" },
            el("span", { teks: "Total nilai sisa" }),
            el("strong", { teks: rupiah(totalNilai) })
          )
        )
      );
    }

    kedaluwarsaWadah.replaceChildren(
      kartu({ judul: "Stok kedaluwarsa" }, isiKartu)
    );
  }

  function renderArsip() {
    if (state.memuat || state.galat) return;

    const arsip = state.barang.filter((item) => !item.aktif);

    let isiKartu;
    if (arsip.length === 0) {
      isiKartu = keadaanKosong({
        ikonNama: "info",
        judul: "Belum ada barang arsip",
        pesan: "Barang yang diarsipkan tetap menyimpan riwayat dan bisa dipulihkan.",
      });
    } else {
      const baris = arsip.map((item) => {
        const aksi = el(
          "div",
          { kelas: "sel-aksi" },
          tombol("Ubah", { jenis: "sekunder", kecil: true }),
          tombol("Pulihkan", { jenis: "sekunder", kecil: true })
        );
        const [tombolUbah, tombolPulihkan] = aksi.children;
        tombolUbah.addEventListener("click", () => bukaFormBarang(item));
        tombolPulihkan.addEventListener("click", () => pulihkanBarang(item));

        return [
          { isi: item.nama, label: "Barang" },
          {
            isi: item.stok === 0 ? badgeHabis() : `${item.stok} unit`,
            label: "Stok",
          },
          { isi: rupiah(item.harga_jual), label: "Harga", kelas: "kanan" },
          { isi: aksi, label: "Aksi" },
        ];
      });

      isiKartu = tabel({
        kelas: "tabel-arsip",
        kepala: ["Barang", "Stok", "Harga", "Aksi"],
        baris,
      });
    }

    arsipWadah.replaceChildren(
      kartu({ judul: "Barang arsip" }, isiKartu)
    );
  }

  async function simpanNilaiPengaturan(kunci, nilai) {
    const hasil = await jalankan(
      (klien) =>
        klien
          .from("pengaturan")
          .update({ nilai: String(nilai) })
          .eq("kunci", kunci)
          .select("kunci"),
      "menyimpan pengaturan"
    );

    if (!hasil || hasil.length === 0) {
      await jalankan(
        (klien) =>
          klien.from("pengaturan").insert({ kunci, nilai: String(nilai) }),
        "menyimpan pengaturan"
      );
    }
  }

  function bukaAturKedaluwarsa() {
    if (state.memuat || state.galat) return;

    const terpilih = PILIHAN_HARI.includes(state.pengaturan.hariKedaluwarsa)
      ? state.pengaturan.hariKedaluwarsa
      : 14;

    const pilihan = dropdown({
      label: "Peringatan kedaluwarsa",
      placeholder: "Pilih peringatan",
      nilai: String(terpilih),
      items: PILIHAN_HARI.map((hari) => ({
        nilai: String(hari),
        label: `${hari} hari`,
      })),
    });

    const galatWadah = el("div", { kelas: "tumpuk-kecil" });
    const tombolBatal = tombol("Batal", { jenis: "sekunder", atribut: { type: "button" } });
    const tombolSimpan = tombol("Simpan", { atribut: { type: "submit" } });

    const { form, tutup } = buatDialog({
      judul: "Atur Kedaluwarsa",
      isi: [
        el(
          "div",
          { kelas: "bidang bidang-atur" },
          el("span", { kelas: "label-bidang", teks: "Peringatan kedaluwarsa" }),
          pilihan.wadah
        ),
        galatWadah,
      ],
      aksi: [tombolBatal, tombolSimpan],
      lebar: true,
      kelas: "dialog-stok",
    });

    tombolBatal.addEventListener("click", tutup);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.sibuk === "1") return;
      galatWadah.replaceChildren();

      const hari = bacaBilangan(pilihan.nilai(), 1, 365);

      if (hari === null) {
        galatWadah.replaceChildren(
          el("p", {
            kelas: "pesan-galat-bidang",
            teks: "Pilih jumlah hari peringatan.",
            atribut: { role: "alert" },
          })
        );
        return;
      }

      aturSibuk(form, true, "Menyimpan…");

      try {
        await simpanNilaiPengaturan("hari_kedaluwarsa", hari);
        state.pengaturan = { hariKedaluwarsa: hari };
        tutup();
        tampilkanPesan("Peringatan kedaluwarsa disimpan.");
        renderDaftar();
      } catch (galat) {
        aturSibuk(form, false);
        tampilkanGalatForm(galatWadah, galat.message, () => form.requestSubmit());
      }
    });
  }

  function buatDialog({ judul, subjudul, isi: isiDialog, aksi, lebar = false, kelas = "" }) {
    const dialog = el("dialog", {
      kelas: ["dialog", lebar ? "dialog-lebar" : "", kelas].join(" ").trim(),
    });
    const form = el("form", {
      kelas: "dialog-form",
      atribut: { novalidate: "novalidate" },
    });
    const tombolTutup = el("button", {
      kelas: "dialog-tutup",
      teks: "×",
      atribut: { type: "button", "aria-label": "Tutup" },
    });
    const judulId = idBaru("judul-dialog");
    const kepalaDialog = el(
      "div",
      { kelas: "dialog-kepala" },
      el(
        "div",
        {},
        el("h2", { kelas: "dialog-judul", teks: judul, atribut: { id: judulId } }),
        subjudul ? el("p", { kelas: "dialog-subjudul", teks: subjudul }) : null
      ),
      tombolTutup
    );
    const isiDialogNode = el(
      "div",
      { kelas: "dialog-isi" },
      ...(Array.isArray(isiDialog) ? isiDialog : [isiDialog])
    );
    const aksiDialog = el(
      "div",
      { kelas: "dialog-aksi" },
      ...(Array.isArray(aksi) ? aksi : [aksi])
    );

    form.append(kepalaDialog, isiDialogNode, aksiDialog);
    dialog.append(form);
    dialog.setAttribute("aria-labelledby", judulId);
    isi.append(dialog);

    function tutup() {
      tutupDialogAnimasi(dialog);
    }

    tombolTutup.addEventListener("click", tutup);
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (form.dataset.sibuk === "1") return;
      tutup();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog && form.dataset.sibuk !== "1") tutup();
    });

    dialog.showModal();

    const ponsel = window.matchMedia("(max-width: 767px)").matches;
    // Di mobile jangan autofokus isian pertama: label di atasnya ikut
    // tergulir ke luar area gulir. Desktop tetap seperti semula.
    if (!ponsel) {
      window.requestAnimationFrame(() => {
        const pertama = form.querySelector(
          "input:not([type=hidden]):not([disabled]), textarea:not([disabled]), " +
            "button.dropdown-pemicu:not([disabled])"
        );
        pertama?.focus();
      });
    } else {
      // Saat isian difokus, pusatkan bidangnya agar label dan isian utuh.
      form.addEventListener("focusin", (event) => {
        const sasaran = event.target;
        if (!(sasaran instanceof HTMLElement)) return;
        const bidangFokus = sasaran.closest(".bidang") || sasaran;
        bidangFokus.scrollIntoView({
          block: "center",
          behavior: kurangiGerak() ? "auto" : "smooth",
        });
      });
    }

    return { dialog, form, tutup, tombolTutup };
  }

  function aturSibuk(form, sibuk, labelSimpan = "") {
    form.dataset.sibuk = sibuk ? "1" : "0";
    const tombolForm = Array.from(form.querySelectorAll("button"));
    for (const item of tombolForm) {
      if (sibuk) {
        if (!item.dataset.labelAsli) item.dataset.labelAsli = item.textContent;
        item.disabled = true;
      } else {
        item.disabled = false;
      }
    }

    const kirim = form.querySelector('button[type="submit"]');
    if (kirim) {
      if (sibuk) {
        kirim.textContent = labelSimpan || "Menyimpan…";
      } else if (kirim.dataset.labelAsli) {
        kirim.textContent = kirim.dataset.labelAsli;
      }
    }
  }

  function tampilkanGalatForm(wadah, pesan, ulangi) {
    wadah.replaceChildren(
      keadaanGalat({
        judul: "Belum tersimpan",
        pesan,
        onCobaLagi: ulangi,
      })
    );
  }

  function daftarItemSupplier() {
    return state.suppliers.map((supplier) => ({
      nilai: supplier.id,
      label: supplier.nama,
    }));
  }

  function supplierUtamaBarang(barang) {
    return (
      barang?.supplier?.find((relasi) => relasi.is_utama) ||
      barang?.supplier?.[0] ||
      null
    );
  }

  function buatDropdownSupplier(nilaiAwal = "", label = "Nama supplier") {
    let komponen = null;
    let waktuStatus = null;
    let waktuTutupBaris = null;
    let sibukTambah = false;
    const status = el("p", {
      kelas: "dropdown-status",
      atribut: { role: "status", "aria-live": "polite" },
    });

    function tampilkanStatus(teks) {
      window.clearTimeout(waktuStatus);
      status.textContent = teks;
      waktuStatus = window.setTimeout(() => {
        status.textContent = "";
      }, 5000);
    }

    /* Baris tambah supplier di bawah isian, bukan panel melayang. */
    const inputNama = el("input", {
      kelas: "input",
      atribut: {
        type: "text",
        autocomplete: "off",
        maxlength: "60",
        placeholder: "Masukkan Nama Supplier",
        "aria-label": "Masukkan Nama Supplier",
      },
    });
    const galatBaris = el("p", {
      kelas: "pesan-galat-bidang",
      atribut: { role: "alert", hidden: "hidden" },
    });
    const tombolSimpanBaris = tombol("Simpan", { atribut: { type: "button" } });
    const tombolBatalBaris = tombol("Batal", {
      jenis: "sekunder",
      atribut: { type: "button" },
    });
    const barisTambah = el(
      "div",
      { kelas: "supplier-tambah-baris" },
      inputNama,
      galatBaris,
      el("div", { kelas: "supplier-tambah-aksi" }, tombolBatalBaris, tombolSimpanBaris)
    );
    const lipatTambah = el(
      "div",
      { kelas: "supplier-tambah-lipat", atribut: { hidden: "hidden" } },
      el("div", { kelas: "supplier-tambah-dalam" }, barisTambah)
    );

    function bukaBarisTambah() {
      window.clearTimeout(waktuTutupBaris);
      waktuTutupBaris = null;
      galatBaris.textContent = "";
      galatBaris.hidden = true;
      lipatTambah.hidden = false;
      if (kurangiGerak()) {
        lipatTambah.classList.add("terbuka");
      } else {
        window.requestAnimationFrame(() => lipatTambah.classList.add("terbuka"));
      }
      window.requestAnimationFrame(() => inputNama.focus());
    }

    function tutupBarisTambah({ fokus = false } = {}) {
      window.clearTimeout(waktuTutupBaris);
      lipatTambah.classList.remove("terbuka");
      const selesai = () => {
        lipatTambah.hidden = true;
        inputNama.value = "";
      };
      if (kurangiGerak()) selesai();
      else waktuTutupBaris = window.setTimeout(selesai, 250);
      if (fokus) komponen?.pemicu.focus();
    }

    async function simpanSupplier() {
      if (sibukTambah) return;
      const namaBersih = inputNama.value.trim();
      galatBaris.textContent = "";
      galatBaris.hidden = true;

      if (!namaBersih) {
        galatBaris.textContent = "Nama supplier wajib diisi.";
        galatBaris.hidden = false;
        inputNama.focus();
        return;
      }
      if (namaBersih.length > 60) {
        galatBaris.textContent = "Nama supplier maksimal 60 karakter.";
        galatBaris.hidden = false;
        inputNama.focus();
        return;
      }

      sibukTambah = true;
      inputNama.disabled = true;
      tombolSimpanBaris.disabled = true;
      tombolBatalBaris.disabled = true;
      tombolSimpanBaris.textContent = "Menyimpan…";

      try {
        let supplier = state.suppliers.find(
          (item) => item.nama.toLowerCase() === namaBersih.toLowerCase()
        );
        let duplikat = Boolean(supplier);

        if (!supplier) {
          try {
            supplier = await jalankan(
              (klien) =>
                klien
                  .from("supplier")
                  .insert({ nama: namaBersih })
                  .select("id,nama")
                  .single(),
              "menyimpan supplier"
            );
          } catch (galat) {
            if (galat?.kode !== "23505") throw galat;
            duplikat = true;

            const daftar = await jalankan(
              (klien) =>
                klien
                  .from("supplier")
                  .select("id,nama")
                  .order("nama", { ascending: true }),
              "memuat supplier"
            );
            supplier = (daftar || []).find(
              (item) => item.nama.toLowerCase() === namaBersih.toLowerCase()
            );
            if (!supplier) throw galat;
            state.suppliers = daftar || state.suppliers;
          }
        }

        if (!state.suppliers.some((item) => item.id === supplier.id)) {
          state.suppliers.push(supplier);
        }
        state.suppliers.sort((a, b) => a.nama.localeCompare(b.nama));
        komponen.setItems(daftarItemSupplier(), supplier.id);
        tampilkanStatus(
          duplikat
            ? "Supplier sudah ada, dipilih."
            : `Supplier ${supplier.nama} ditambahkan.`
        );
        tutupBarisTambah({ fokus: true });
      } catch (galat) {
        galatBaris.textContent = galat?.message || "Supplier belum tersimpan.";
        galatBaris.hidden = false;
        inputNama.focus();
      } finally {
        sibukTambah = false;
        inputNama.disabled = false;
        tombolSimpanBaris.disabled = false;
        tombolBatalBaris.disabled = false;
        tombolSimpanBaris.textContent = "Simpan";
      }
    }

    tombolSimpanBaris.addEventListener("click", () => void simpanSupplier());
    tombolBatalBaris.addEventListener("click", () => tutupBarisTambah({ fokus: true }));
    inputNama.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      void simpanSupplier();
    });

    komponen = dropdown({
      label,
      placeholder: "Pilih Supplier",
      nilai: nilaiAwal,
      items: daftarItemSupplier(),
      tambah: {
        label: "Tambahkan supplier",
        labelKosong: "Tambahkan supplier dulu",
        onBuka: bukaBarisTambah,
      },
    });

    komponen.wadah.append(lipatTambah, status);

    void (async () => {
      try {
        const daftar = await jalankan(
          (klien) =>
            klien
              .from("supplier")
              .select("id,nama")
              .order("nama", { ascending: true }),
          "memuat supplier"
        );
        if (!komponen.wadah.isConnected) return;
        state.suppliers = daftar || [];
        komponen.setItems(daftarItemSupplier());
      } catch {
        /* Daftar supplier dari halaman tetap dipakai. */
      }
    })();

    return komponen;
  }

  async function simpanRelasiSupplier(barangId, pilihan) {
    const lamaRows = await jalankan(
      (klien) =>
        klien
          .from("barang_supplier")
          .select("supplier_id,is_utama")
          .eq("barang_id", barangId),
      "memuat supplier barang"
    );
    const lama = new Set((lamaRows || []).map((row) => row.supplier_id));

    await jalankan(
      (klien) =>
        klien
          .from("barang_supplier")
          .update({ is_utama: false })
          .eq("barang_id", barangId),
      "memperbarui supplier barang"
    );

    const baru = pilihan.ids.filter((id) => !lama.has(id));
    if (baru.length > 0) {
      await jalankan(
        (klien) =>
          klien.from("barang_supplier").insert(
            baru.map((id) => ({
              barang_id: barangId,
              supplier_id: id,
              is_utama: id === pilihan.utama,
            }))
          ),
        "menyimpan supplier barang"
      );
    }

    if (pilihan.utama && lama.has(pilihan.utama)) {
      await jalankan(
        (klien) =>
          klien
            .from("barang_supplier")
            .update({ is_utama: true })
            .eq("barang_id", barangId)
            .eq("supplier_id", pilihan.utama),
        "menyimpan supplier utama"
      );
    }
  }

  function bukaUbahTanggal(batch, onSelesai) {
    const tanggalId = idBaru("ubah-tanggal");
    const tanggal = buatIsianTanggal(tanggalId, batch.tanggal_kedaluwarsa || "");
    const galatWadah = el("div", { kelas: "tumpuk-kecil" });
    const tombolBatal = tombol("Batal", { jenis: "sekunder", atribut: { type: "button" } });
    const tombolKosong = batch.tanggal_kedaluwarsa
      ? tombol("Kosongkan tanggal", { jenis: "sekunder", atribut: { type: "button" } })
      : null;
    const tombolSimpan = tombol("Simpan", { atribut: { type: "submit" } });

    const aksi = [tombolBatal];
    if (tombolKosong) aksi.push(tombolKosong);
    aksi.push(tombolSimpan);

    const { form, tutup } = buatDialog({
      judul: `Tanggal kedaluwarsa ${batch.barang_nama}`,
      isi: [bidang("Tanggal kedaluwarsa", tanggal.wadah, null, tanggalId), galatWadah],
      aksi,
    });

    tombolBatal.addEventListener("click", tutup);

    async function simpan(nilai) {
      if (form.dataset.sibuk === "1") return;
      galatWadah.replaceChildren();

      if (!tanggalValid(nilai)) {
        galatWadah.replaceChildren(
          el("p", {
            kelas: "pesan-galat-bidang",
            teks: "Tanggal kedaluwarsa tidak valid.",
            atribut: { role: "alert" },
          })
        );
        tanggal.fokus();
        return;
      }

      aturSibuk(form, true, "Menyimpan…");

      try {
        await jalankanRpc(
          "ubah_kedaluwarsa",
          {
            p_restok_id: batch.id,
            p_tanggal: nilai || null,
          },
          "menyimpan tanggal kedaluwarsa"
        );

        batch.tanggal_kedaluwarsa = nilai || null;
        tutup();
        tampilkanPesan("Tanggal kedaluwarsa disimpan.");
        onSelesai?.();
        await muatData({ senyap: true });
      } catch (galat) {
        aturSibuk(form, false);
        tampilkanGalatForm(galatWadah, galat.message, () => form.requestSubmit());
      }
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void simpan(tanggal.input.value);
    });

    tombolKosong?.addEventListener("click", () => void simpan(""));
  }

  function buatBagianStokMasuk(item) {
    const wadah = el("section", {
      kelas: "bagian-stok-masuk bidang-lebar",
      atribut: { "aria-label": "Stok masuk" },
    });
    const daftar = el("div", { kelas: "daftar-rincian" });

    function gambar() {
      const batches = daftarBatchBarang(item.id);

      if (batches.length === 0) {
        daftar.replaceChildren(
          el("p", { kelas: "tabel-sub", teks: "Belum ada stok masuk bersisa." })
        );
        return;
      }

      daftar.replaceChildren(
        ...batches.map((batch) => {
          const status = statusKedaluwarsa(
            batch.tanggal_kedaluwarsa,
            state.pengaturan.hariKedaluwarsa
          );
          const ubah = tombol("Ubah tanggal", {
            jenis: "sekunder",
            kecil: true,
            atribut: {
              type: "button",
              "aria-label": `Ubah tanggal kedaluwarsa stok masuk ${tanggalMasuk(
                batch.waktu
              )} ${batch.barang_nama}`,
            },
          });
          ubah.addEventListener("click", () => bukaUbahTanggal(batch, gambar));

          return el(
            "div",
            { kelas: "stok-masuk-baris" },
            el(
              "div",
              { kelas: "baris-utama" },
              el("p", {
                kelas: "baris-judul",
                teks: `Masuk ${tanggalMasuk(batch.waktu)}`,
              }),
              el("p", {
                kelas: "baris-catatan",
                teks: `${teksSisa(batch.sisa)} · ${
                  batch.tanggal_kedaluwarsa
                    ? tanggalPendek(batch.tanggal_kedaluwarsa)
                    : "Tanpa tanggal"
                }`,
              })
            ),
            el(
              "div",
              { kelas: "sel-aksi" },
              status ? badgeStatus(status.label, status.jenis) : null,
              ubah
            )
          );
        })
      );
    }

    gambar();
    wadah.append(
      el("h3", { kelas: "subjudul-bagian", teks: "Stok masuk" }),
      daftar
    );
    return wadah;
  }

  function bukaFormBarang(item = null) {
    const baru = !item;
    const idOperasiStokAwal = uuidOperasi();
    const namaId = idBaru("barang-nama");
    const hargaId = idBaru("barang-harga-jual");
    const stokId = idBaru("barang-stok-awal");
    const hargaBeliId = idBaru("barang-harga-beli");
    const kedaluwarsaId = idBaru("barang-kedaluwarsa");
    const namaBatas = idBaru("batas-menipis");

    const nama = inputTeks(namaId, item?.nama || "", "Masukkan Nama Barang");
    const harga = inputAngka(
      hargaId,
      item?.harga_jual ? String(item.harga_jual) : "",
      "1",
      "Masukkan Harga Jual"
    );
    const supplierId = idBaru("barang-supplier");
    const relasiUtama =
      item?.supplier?.find((relasi) => relasi.is_utama) || item?.supplier?.[0] || null;
    const supplier = buatDropdownSupplier(relasiUtama?.id || "");
    supplier.pemicu.id = supplierId;
    const galatNama = el("p", {
      kelas: "pesan-galat-bidang",
      atribut: { role: "alert", hidden: "hidden" },
    });

    const batas = [3, 5].map((jumlah) => {
      const radio = el("input", {
        atribut: {
          type: "radio",
          name: namaBatas,
          value: String(jumlah),
          ...((item?.batas_menipis || 5) === jumlah ? { checked: "checked" } : {}),
        },
      });
      const label = el(
        "label",
        { kelas: "radio-pil" },
        radio,
        `${jumlah}`,
        el("span", { kelas: "desktop-saja", teks: " barang" })
      );
      radio.addEventListener("change", () => {
        for (const pil of batas) {
          const isi = pil.querySelector("input");
          pil.classList.toggle("terpilih", Boolean(isi?.checked));
        }
      });
      return label;
    });
    for (const pil of batas) {
      pil.classList.toggle("terpilih", Boolean(pil.querySelector("input")?.checked));
    }

    const stokAwal = inputAngka(stokId, "", "0", "Masukkan Stok Awal");
    const hargaBeli = inputAngka(hargaBeliId, "", "1", "Masukkan Harga Beli");
    const tanggalAwal = buatIsianTanggal(kedaluwarsaId);
    const kartonan = buatBagianKartonan();

    const bidangNama = bidang("Nama barang", nama, null, namaId);
    bidangNama.classList.add("bidang-lebar", "bidang-nama");
    bidangNama.append(galatNama);

    const bidangHarga = bidang("Harga jual (Rp)", harga, null, hargaId);
    bidangHarga.classList.add("bidang-harga-jual");
    const bidangHargaBeli = bidang("Harga beli (Rp)", hargaBeli, null, hargaBeliId);
    bidangHargaBeli.classList.add("bidang-harga-beli");
    const bidangStok = bidang("Stok awal", stokAwal, null, stokId);
    bidangStok.classList.add("bidang-stok-awal");
    const bidangKedaluwarsa = bidang(
      "Tanggal kedaluwarsa",
      tanggalAwal.wadah,
      null,
      kedaluwarsaId
    );
    bidangKedaluwarsa.classList.add("bidang-kedaluwarsa");
    const bidangSupplier = bidang(
      "Nama supplier",
      supplier.wadah,
      null,
      supplierId
    );
    bidangSupplier.classList.add("bidang-supplier");
    const bidangBatas = el(
      "div",
      { kelas: "bidang bidang-lebar bidang-batas" },
      el("span", { kelas: "label-bidang", teks: "Batas stok" }),
      el("div", { kelas: "radio-baris" }, ...batas)
    );

    const isi = [bidangNama, bidangHarga];
    if (baru) {
      isi.push(
        kartonan.bidangSaklar,
        kartonan.bidangIsi,
        kartonan.bidangEceran,
        bidangHargaBeli,
        bidangStok,
        kartonan.hasil,
        bidangKedaluwarsa
      );
    }
    isi.push(bidangSupplier, bidangBatas);
    if (!baru) isi.push(buatBagianStokMasuk(item));

    const galatWadah = el("div", { kelas: "tumpuk-kecil" });

    if (!baru && item.aktif) {
      const arsip = tombol("Arsipkan barang", {
        jenis: "bahaya",
        kecil: true,
        atribut: { type: "button" },
      });
      arsip.addEventListener("click", () => bukaKonfirmasiArsip(item, tutup));
      isi.push(el("div", { kelas: "toolbar-aksi" }, arsip));
    }

    const tombolBatal = tombol("Batal", { jenis: "sekunder", atribut: { type: "button" } });
    const tombolSimpan = tombol(baru ? "Simpan barang" : "Simpan perubahan", {
      atribut: { type: "submit" },
    });

    let dialogAktif = null;
    let sinkronKartonan = null;

    if (baru) {
      const labelStok = bidangStok.querySelector(".label-bidang");
      const labelHargaBeli = bidangHargaBeli.querySelector(".label-bidang");

      sinkronKartonan = function () {
        const aktif = kartonan.saklar.checked;
        kartonan.saklar.setAttribute("aria-checked", aktif ? "true" : "false");
        kartonan.bidangIsi.hidden = !aktif;
        kartonan.bidangEceran.hidden = !aktif;
        labelStok.textContent = aktif ? "Jumlah Karton/Lusin" : "Stok awal";
        labelHargaBeli.textContent = aktif
          ? "Harga Beli per Karton/Lusin"
          : "Harga beli (Rp)";
        stokAwal.placeholder = aktif
          ? "Masukkan Jumlah Karton/Lusin"
          : "Masukkan Stok Awal";
        hargaBeli.placeholder = aktif
          ? "Masukkan Harga Beli per Karton/Lusin"
          : "Masukkan Harga Beli";
        dialogAktif?.classList.toggle("dialog-kartonan-aktif", aktif);

        const isiKarton = bacaBilangan(kartonan.isi.value, 2);
        const jumlahKarton = bacaBilangan(stokAwal.value, 1);
        const hargaKarton = bacaBilangan(hargaBeli.value, 1);
        const sah = aktif && isiKarton !== null && jumlahKarton !== null && hargaKarton !== null;

        kartonan.hasil.hidden = !sah;
        kartonan.hasil.textContent = sah
          ? teksHasilKartonan(jumlahKarton, isiKarton, hargaKarton, kartonan.eceran.checked)
          : "";
        tombolSimpan.disabled = aktif && !sah;
      };

      kartonan.saklar.addEventListener("change", () => {
        if (kartonan.saklar.checked) kartonan.eceran.checked = true;
        sinkronKartonan();
      });
      for (const kontrol of [kartonan.isi, stokAwal, hargaBeli, kartonan.eceran]) {
        kontrol.addEventListener("input", sinkronKartonan);
        kontrol.addEventListener("change", sinkronKartonan);
      }
      sinkronKartonan();
    }

    const { form, dialog, tutup } = buatDialog({
      judul: baru ? "Tambah barang" : `Ubah ${item.nama}`,
      isi: [...isi, galatWadah],
      aksi: [tombolBatal, tombolSimpan],
      lebar: true,
      kelas: "dialog-stok",
    });
    dialogAktif = dialog;
    sinkronKartonan?.();

    tombolBatal.addEventListener("click", tutup);

    let idBarang = item?.id || null;

    function periksaNamaKembar() {
      const namaBersih = nama.value.trim();
      const kembar =
        namaBersih &&
        state.barang.some(
          (lain) =>
            lain.id !== idBarang &&
            lain.nama.toLowerCase() === namaBersih.toLowerCase()
        );
      galatNama.textContent = kembar
        ? "Nama barang sudah dipakai. Gunakan nama lain."
        : "";
      galatNama.hidden = !kembar;
    }

    nama.addEventListener("input", periksaNamaKembar);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.sibuk === "1") return;
      galatWadah.replaceChildren();

      const namaBersih = nama.value.trim();
      const supplierDipilih = supplier.nilai() || null;
      const hargaJual = bacaBilangan(harga.value, 1);
      const batasDipilih =
        Number(form.querySelector(`input[name="${namaBatas}"]:checked`)?.value) || 5;
      const kartonanAktif = baru && kartonan.saklar.checked;
      const isiKarton = bacaBilangan(kartonan.isi.value, 2);
      const eceranAktif = kartonanAktif && kartonan.eceran.checked;
      const jumlahAwal = baru
        ? bacaBilangan(stokAwal.value || "0", kartonanAktif ? 1 : 0)
        : 0;
      const hargaBeliAwal = bacaBilangan(hargaBeli.value, 1);

      let pesan = "";
      if (!namaBersih) pesan = "Nama barang wajib diisi.";
      else if (hargaJual === null) pesan = "Harga jual harus bilangan bulat lebih dari 0.";
      else if (baru && kartonanAktif && isiKarton === null)
        pesan = "Isi per Karton/Lusin harus bilangan bulat minimal 2.";
      else if (baru && jumlahAwal === null)
        pesan = kartonanAktif
          ? "Jumlah Karton/Lusin harus bilangan bulat lebih dari 0."
          : "Stok awal harus bilangan bulat 0 atau lebih.";
      else if (baru && jumlahAwal > 0 && hargaBeliAwal === null)
        pesan = kartonanAktif
          ? "Harga Beli per Karton/Lusin harus bilangan bulat lebih dari 0."
          : "Harga beli stok awal wajib diisi bila stok awal lebih dari 0.";
      else if (baru && kartonanAktif && eceranAktif && jumlahAwal * isiKarton > BATAS_INT)
        pesan = "Jumlah barang melebihi batas.";
      else if (baru && !tanggalValid(tanggalAwal.input.value))
        pesan = "Tanggal kedaluwarsa tidak valid.";

      const namaKembar = state.barang.some(
        (lain) =>
          lain.id !== idBarang &&
          lain.nama.toLowerCase() === namaBersih.toLowerCase()
      );
      if (!pesan && namaKembar) pesan = "Nama barang sudah dipakai. Gunakan nama lain.";

      if (pesan) {
        galatWadah.replaceChildren(
          el("p", { kelas: "pesan-galat-bidang", teks: pesan, atribut: { role: "alert" } })
        );
        if (!namaBersih || namaKembar) nama.focus();
        else if (hargaJual === null) harga.focus();
        else if (baru && jumlahAwal === null) stokAwal.focus();
        else if (baru && jumlahAwal > 0 && hargaBeliAwal === null) hargaBeli.focus();
        else if (baru && !tanggalValid(tanggalAwal.input.value)) tanggalAwal.fokus();
        return;
      }

      galatWadah.replaceChildren();
      aturSibuk(form, true, "Menyimpan…");

      try {
        if (!idBarang) {
          const dibuat = await jalankan(
            (klien) =>
              klien
                .from("barang")
                .insert({
                  nama: namaBersih,
                  harga_jual: hargaJual,
                  batas_menipis: batasDipilih,
                })
                .select("id")
                .single(),
            "menyimpan barang"
          );
          idBarang = dibuat.id;
        } else {
          await jalankan(
            (klien) =>
              klien
                .from("barang")
                .update({
                  nama: namaBersih,
                  harga_jual: hargaJual,
                  batas_menipis: batasDipilih,
                })
                .eq("id", idBarang),
            "menyimpan barang"
          );
        }

        const pilihan = {
          ids: supplierDipilih ? [supplierDipilih] : [],
          utama: supplierDipilih,
        };
        await simpanRelasiSupplier(idBarang, pilihan);

        if (baru && jumlahAwal > 0) {
          const sudahAda = await jalankan(
            (klien) =>
              klien
                .from("restok")
                .select("id")
                .eq("barang_id", idBarang)
                .eq("jenis", "stok_awal")
                .limit(1),
            "memeriksa stok awal"
          );

          if (!sudahAda || sudahAda.length === 0) {
            const kirim = kartonanAktif
              ? konversiKartonan(jumlahAwal, isiKarton, hargaBeliAwal, eceranAktif)
              : { jumlah: jumlahAwal, harga: hargaBeliAwal };
            await jalankanRpc(
              "catat_restok",
              {
                p_barang_id: idBarang,
                p_jumlah: kirim.jumlah,
                p_harga_beli: kirim.harga,
                p_supplier_id: pilihan.utama || null,
                p_tanggal_kedaluwarsa: tanggalAwal.input.value || null,
                p_jenis: "stok_awal",
                p_id: idOperasiStokAwal,
              },
              "menyimpan stok awal"
            );
          }
        }

        tutup();
        tampilkanPesan(
          baru
            ? jumlahAwal > 0
              ? "Barang dan stok awal disimpan."
              : "Barang disimpan."
            : "Perubahan barang disimpan."
        );
        await muatData({ senyap: true });
      } catch (galat) {
        aturSibuk(form, false);
        tampilkanGalatForm(galatWadah, galat.message, () => form.requestSubmit());
      }
    });
  }

  async function pulihkanBarang(item) {
    try {
      await jalankan(
        (klien) =>
          klien.from("barang").update({ aktif: true }).eq("id", item.id),
        "memulihkan barang"
      );
      tampilkanPesan(`${item.nama} dipulihkan.`);
      await muatData({ senyap: true });
    } catch (galat) {
      tampilkanGalatAksi(galat.message, () => pulihkanBarang(item));
    }
  }

  function bukaKonfirmasiArsip(item, tutupForm) {
    const galatWadah = el("div", { kelas: "tumpuk-kecil" });
    const tombolBatal = tombol("Batal", { jenis: "sekunder", atribut: { type: "button" } });
    const tombolArsip = tombol("Ya, arsipkan", {
      jenis: "bahaya",
      atribut: { type: "submit" },
    });

    const { form, tutup } = buatDialog({
      judul: `Arsipkan ${item.nama}?`,
      subjudul:
        "Barang tidak akan muncul di Kasir dan daftar belanja. Riwayat dan stok tetap tersimpan.",
      isi: [
        catatan(
          item.stok === 0
            ? "Stok saat ini Habis. Barang dapat dipulihkan dari daftar Barang arsip."
            : `Stok saat ini ${item.stok} unit. Barang dapat dipulihkan dari daftar Barang arsip.`,
          "peringatan"
        ),
        galatWadah,
      ],
      aksi: [tombolBatal, tombolArsip],
    });

    tombolBatal.addEventListener("click", tutup);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.sibuk === "1") return;
      galatWadah.replaceChildren();
      aturSibuk(form, true, "Mengarsipkan…");

      try {
        await jalankan(
          (klien) =>
            klien.from("barang").update({ aktif: false }).eq("id", item.id),
          "mengarsipkan barang"
        );
        tutup();
        tutupForm();
        tampilkanPesan(`${item.nama} diarsipkan.`);
        await muatData({ senyap: true });
      } catch (galat) {
        aturSibuk(form, false);
        tampilkanGalatForm(galatWadah, galat.message, () => form.requestSubmit());
      }
    });
  }

  function bukaFormRestok(barangAwal = null) {
    const idOperasi = uuidOperasi();
    const aktif = state.barang.filter((item) => item.aktif);
    if (aktif.length === 0) {
      tampilkanPesan("Belum ada barang aktif. Tambah barang terlebih dahulu.");
      return;
    }

    const barangId = idBaru("restok-barang");
    const supplierId = idBaru("restok-supplier");
    const jumlahId = idBaru("restok-jumlah");
    const hargaId = idBaru("restok-harga");
    const kedaluwarsaId = idBaru("restok-kedaluwarsa");

    const barangAwalId = barangAwal?.id || aktif[0].id;
    const pilihBarang = dropdown({
      label: "Barang",
      placeholder: "Pilih Barang",
      nilai: barangAwalId,
      items: aktif.map((item) => ({
        nilai: item.id,
        label: `${item.nama} · ${item.stok === 0 ? "Habis" : `stok ${item.stok}`}`,
      })),
      onPilih: () => perbaruiSaran(),
    });
    pilihBarang.pemicu.id = barangId;

    const supplierAwal = supplierUtamaBarang(
      state.barang.find((item) => item.id === barangAwalId)
    );
    const pilihSupplier = buatDropdownSupplier(supplierAwal?.id || "", "Nama supplier");
    pilihSupplier.pemicu.id = supplierId;

    const jumlah = inputAngka(jumlahId, "", "1", "Masukkan Jumlah");
    const harga = inputAngka(hargaId, "", "1", "Masukkan Harga Beli per Satuan");
    const tanggal = buatIsianTanggal(kedaluwarsaId);
    const galatWadah = el("div", { kelas: "tumpuk-kecil" });

    function perbaruiSaran() {
      const barangIdDipilih = pilihBarang.nilai();
      const saran = state.hargaTerakhir.get(barangIdDipilih);
      harga.value = saran ? String(saran.harga_beli) : "";
      const utama = supplierUtamaBarang(
        state.barang.find((item) => item.id === barangIdDipilih)
      );
      pilihSupplier.setNilai(utama?.id || "");
    }

    const tombolBatal = tombol("Batal", { jenis: "sekunder", atribut: { type: "button" } });
    const tombolSimpan = tombol("Simpan", { atribut: { type: "submit" } });

    const bidangBarang = bidang("Barang", pilihBarang.wadah, null, barangId);
    bidangBarang.classList.add("bidang-lebar", "bidang-barang");
    const bidangSupplier = bidang("Nama supplier", pilihSupplier.wadah, null, supplierId);
    bidangSupplier.classList.add("bidang-lebar", "bidang-supplier-restok");
    const kartonan = buatBagianKartonan();
    const bidangJumlah = bidang("Jumlah", jumlah, null, jumlahId);
    bidangJumlah.classList.add("bidang-jumlah-stok");
    const bidangHarga = bidang("Harga beli per satuan (Rp)", harga, null, hargaId);
    bidangHarga.classList.add("bidang-harga-beli");
    const bidangKedaluwarsa = bidang(
      "Tanggal kedaluwarsa",
      tanggal.wadah,
      null,
      kedaluwarsaId
    );
    bidangKedaluwarsa.classList.add("bidang-kedaluwarsa");

    const { form, dialog, tutup } = buatDialog({
      judul: "Tambah stok",
      isi: [
        bidangBarang,
        bidangSupplier,
        kartonan.bidangSaklar,
        kartonan.bidangIsi,
        kartonan.bidangEceran,
        bidangJumlah,
        bidangHarga,
        kartonan.hasil,
        bidangKedaluwarsa,
        galatWadah,
      ],
      aksi: [tombolBatal, tombolSimpan],
      lebar: true,
      kelas: "dialog-stok dialog-restok",
    });

    tombolBatal.addEventListener("click", tutup);

    const labelJumlah = bidangJumlah.querySelector(".label-bidang");
    const labelHarga = bidangHarga.querySelector(".label-bidang");

    function sinkronKartonan() {
      const aktifKartonan = kartonan.saklar.checked;
      kartonan.saklar.setAttribute("aria-checked", aktifKartonan ? "true" : "false");
      kartonan.bidangIsi.hidden = !aktifKartonan;
      kartonan.bidangEceran.hidden = !aktifKartonan;
      labelJumlah.textContent = aktifKartonan ? "Jumlah Karton/Lusin" : "Jumlah";
      labelHarga.textContent = aktifKartonan
        ? "Harga Beli per Karton/Lusin"
        : "Harga beli per satuan (Rp)";
      jumlah.placeholder = aktifKartonan
        ? "Masukkan Jumlah Karton/Lusin"
        : "Masukkan Jumlah";
      harga.placeholder = aktifKartonan
        ? "Masukkan Harga Beli per Karton/Lusin"
        : "Masukkan Harga Beli per Satuan";
      dialog.classList.toggle("dialog-kartonan-aktif", aktifKartonan);

      const isiKarton = bacaBilangan(kartonan.isi.value, 2);
      const jumlahKarton = bacaBilangan(jumlah.value, 1);
      const hargaKarton = bacaBilangan(harga.value, 1);
      const sah =
        aktifKartonan && isiKarton !== null && jumlahKarton !== null && hargaKarton !== null;

      kartonan.hasil.hidden = !sah;
      kartonan.hasil.textContent = sah
        ? teksHasilKartonan(jumlahKarton, isiKarton, hargaKarton, kartonan.eceran.checked)
        : "";
      tombolSimpan.disabled = aktifKartonan && !sah;
    }

    kartonan.saklar.addEventListener("change", () => {
      if (kartonan.saklar.checked) kartonan.eceran.checked = true;
      sinkronKartonan();
    });
    for (const kontrol of [kartonan.isi, jumlah, harga, kartonan.eceran]) {
      kontrol.addEventListener("input", sinkronKartonan);
      kontrol.addEventListener("change", sinkronKartonan);
    }
    perbaruiSaran();
    sinkronKartonan();

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.sibuk === "1") return;
      galatWadah.replaceChildren();

      const kartonanAktif = kartonan.saklar.checked;
      const isiKarton = bacaBilangan(kartonan.isi.value, 2);
      const eceranAktif = kartonanAktif && kartonan.eceran.checked;
      const jumlahBeli = bacaBilangan(jumlah.value, 1);
      const hargaBeli = bacaBilangan(harga.value, 1);
      let pesan = "";

      if (!pilihBarang.nilai()) pesan = "Pilih barang yang akan ditambah stoknya.";
      else if (kartonanAktif && isiKarton === null)
        pesan = "Isi per Karton/Lusin harus bilangan bulat minimal 2.";
      else if (jumlahBeli === null)
        pesan = kartonanAktif
          ? "Jumlah Karton/Lusin harus bilangan bulat lebih dari 0."
          : "Jumlah tambah stok harus bilangan bulat lebih dari 0.";
      else if (hargaBeli === null)
        pesan = kartonanAktif
          ? "Harga Beli per Karton/Lusin harus bilangan bulat lebih dari 0."
          : "Harga beli harus bilangan bulat lebih dari 0.";
      else if (kartonanAktif && eceranAktif && jumlahBeli * isiKarton > BATAS_INT)
        pesan = "Jumlah barang melebihi batas.";
      else if (!tanggalValid(tanggal.input.value)) pesan = "Tanggal kedaluwarsa tidak valid.";
      else if (!pilihSupplier.nilai()) pesan = "Pilih supplier untuk stok masuk ini.";

      if (pesan) {
        galatWadah.replaceChildren(
          el("p", { kelas: "pesan-galat-bidang", teks: pesan, atribut: { role: "alert" } })
        );
        if (!pilihSupplier.nilai()) pilihSupplier.pemicu.focus();
        return;
      }

      aturSibuk(form, true, "Menyimpan…");

      try {
        const kirim = kartonanAktif
          ? konversiKartonan(jumlahBeli, isiKarton, hargaBeli, eceranAktif)
          : { jumlah: jumlahBeli, harga: hargaBeli };
        const hasil = await jalankanRpc(
          "catat_restok",
          {
            p_barang_id: pilihBarang.nilai(),
            p_jumlah: kirim.jumlah,
            p_harga_beli: kirim.harga,
            p_supplier_id: pilihSupplier.nilai() || null,
            p_tanggal_kedaluwarsa: tanggal.input.value || null,
            p_jenis: "restok",
            p_id: idOperasi,
          },
          "menyimpan tambah stok"
        );

        tutup();
        tampilkanPesan(
          hasil?.stok !== undefined
            ? `Stok masuk tercatat. Stok sekarang ${hasil.stok} unit.`
            : "Stok masuk tercatat."
        );
        await muatData({ senyap: true });
      } catch (galat) {
        aturSibuk(form, false);
        tampilkanGalatForm(galatWadah, galat.message, () => form.requestSubmit());
      }
    });
  }

  function bukaFormKoreksi(item) {
    const stokId = idBaru("koreksi-stok");
    const stok = inputAngka(stokId, String(item.stok), "0", "Masukkan Stok Sebenarnya");
    const galatWadah = el("div", { kelas: "tumpuk-kecil" });
    const konfirmasiWadah = el("div", { kelas: "tumpuk-kecil" });
    let dikonfirmasi = false;

    const tombolBatal = tombol("Batal", { jenis: "sekunder", atribut: { type: "button" } });
    const tombolSimpan = tombol("Tinjau koreksi", { atribut: { type: "submit" } });

    const bidangStok = bidang("Stok sebenarnya", stok, null, stokId);
    bidangStok.classList.add("bidang-koreksi");

    const { form, tutup } = buatDialog({
      judul: `Koreksi stok ${item.nama}`,
      isi: [bidangStok, galatWadah, konfirmasiWadah],
      aksi: [tombolBatal, tombolSimpan],
      lebar: true,
      kelas: "dialog-stok",
    });

    tombolBatal.addEventListener("click", tutup);

    function bersihkanKonfirmasi() {
      if (!dikonfirmasi) return;
      dikonfirmasi = false;
      konfirmasiWadah.replaceChildren();
      stok.disabled = false;
      tombolSimpan.textContent = "Tinjau koreksi";
    }

    stok.addEventListener("input", bersihkanKonfirmasi);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.sibuk === "1") return;
      galatWadah.replaceChildren();

      const stokBaru = bacaBilangan(stok.value, 0);
      let pesan = "";

      if (stokBaru === null) pesan = "Stok sebenarnya harus bilangan bulat 0 atau lebih.";
      else if (stokBaru === item.stok) pesan = "Stok sebenarnya sama dengan stok tercatat.";

      if (pesan) {
        galatWadah.replaceChildren(
          el("p", { kelas: "pesan-galat-bidang", teks: pesan, atribut: { role: "alert" } })
        );
        if (stokBaru === null) stok.focus();
        return;
      }

      if (!dikonfirmasi) {
        const selisih = stokBaru - item.stok;
        const arah = selisih > 0 ? "bertambah" : "berkurang";
        konfirmasiWadah.replaceChildren(
          catatan(
            `Stok akan berubah dari ${
              item.stok === 0 ? "Habis" : `${item.stok} unit`
            } menjadi ${stokBaru} unit (${arah} ${Math.abs(
              selisih
            )}). Koreksi tidak bisa diurungkan.`,
            "peringatan"
          )
        );
        stok.disabled = true;
        dikonfirmasi = true;
        tombolSimpan.textContent = "Ya, simpan koreksi";
        return;
      }

      aturSibuk(form, true, "Menyimpan…");

      try {
        await jalankanRpc(
          "koreksi_stok",
          {
            p_barang_id: item.id,
            p_stok_sesudah: stokBaru,
          },
          "menyimpan koreksi stok"
        );

        tutup();
        tampilkanPesan(`Koreksi stok ${item.nama} disimpan.`);
        await muatData({ senyap: true });
      } catch (galat) {
        aturSibuk(form, false);
        tampilkanGalatForm(galatWadah, galat.message, () => form.requestSubmit());
      }
    });
  }

  function bukaKonfirmasiBuang(batch) {
    const galatWadah = el("div", { kelas: "tumpuk-kecil" });
    const tombolBatal = tombol("Batal", { jenis: "sekunder", atribut: { type: "button" } });
    const tombolBuang = tombol("Ya, buang", {
      jenis: "bahaya",
      atribut: { type: "submit" },
    });

    const { form, tutup } = buatDialog({
      judul: `Buang stok masuk ${batch.barang_nama}?`,
      subjudul: "Sisa stok masuk akan dicatat sebagai stok keluar kedaluwarsa.",
      isi: [
        catatan(
          `Stok masuk kedaluwarsa ${tanggalPendek(
            batch.tanggal_kedaluwarsa
          )} masih memiliki ${batch.sisa} unit senilai ${rupiah(
            batch.sisa * batch.harga_beli
          )}. Stok akan berkurang dan tindakan ini tidak bisa diurungkan.`,
          "peringatan"
        ),
        galatWadah,
      ],
      aksi: [tombolBatal, tombolBuang],
    });

    tombolBatal.addEventListener("click", tutup);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.sibuk === "1") return;
      galatWadah.replaceChildren();
      aturSibuk(form, true, "Membuang…");

      try {
        await jalankanRpc(
          "buang_kedaluwarsa",
          { p_restok_id: batch.id },
          "membuang stok masuk kedaluwarsa"
        );
        tutup();
        tampilkanPesan(`Sisa ${batch.sisa} unit dibuang.`);
        await muatData({ senyap: true });
      } catch (galat) {
        aturSibuk(form, false);
        tampilkanGalatForm(galatWadah, galat.message, () => form.requestSubmit());
      }
    });
  }

  tampilkanSkeleton();
  window.setTimeout(() => {
    if (isi.isConnected) void muatData();
  }, 0);

  return fragmen;
}

export const stok = {
  rute: "#/stok",
  judul: "Stok Barang",

  render() {
    return buatHalamanStok();
  },
};
