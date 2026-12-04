/**
 * Mesin data lokal untuk mode demo SIM Kios AULIA ZA.
 *
 * Meniru bagian kecil antarmuka supabase-js yang dipakai aplikasi
 * (select/insert/update, filter, urutan, range) dan fungsi RPC aslinya,
 * tetapi seluruh data hanya hidup di localStorage peramban. Tidak ada
 * permintaan jaringan, kunci API, atau database.
 *
 * Data contoh dibuat ulang setiap hari (lihat demo-data.js) agar demo selalu
 * memperlihatkan penjualan hari ini.
 */

import { buatDataDemo, tanggalHariIniWIT } from "./demo-data.js";

const KUNCI_SIMPAN = "sim-kios-aulia-za:demo:v1";
const VERSI_DATA = 1;
const NAMA_TABEL = [
  "supplier",
  "barang",
  "barang_supplier",
  "restok",
  "transaksi",
  "transaksi_item",
  "stok_keluar",
  "koreksi_stok",
  "pengaturan",
];

let dataDemo = null;

function simpanKePenyimpanan() {
  try {
    if (!dataDemo) return;
    window.localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(dataDemo));
  } catch {
    // Penyimpanan penuh atau diblokir: data tetap hidup di memori tab ini.
  }
}

function bacaPenyimpanan() {
  try {
    const mentah = window.localStorage.getItem(KUNCI_SIMPAN);
    if (!mentah) return null;
    const tersimpan = JSON.parse(mentah);
    if (!tersimpan || tersimpan.versi !== VERSI_DATA) return null;
    if (!tersimpan.tabel || !Array.isArray(tersimpan.tabel.barang)) return null;
    for (const nama of NAMA_TABEL) {
      if (!Array.isArray(tersimpan.tabel[nama])) return null;
    }
    return tersimpan;
  } catch {
    return null;
  }
}

function siapkanData() {
  const hariIni = tanggalHariIniWIT();

  if (dataDemo && dataDemo.seedTanggal === hariIni) return dataDemo;

  const tersimpan = bacaPenyimpanan();
  if (tersimpan && tersimpan.seedTanggal === hariIni) {
    dataDemo = tersimpan;
    return dataDemo;
  }

  dataDemo = {
    versi: VERSI_DATA,
    seedTanggal: hariIni,
    tabel: buatDataDemo(),
  };
  simpanKePenyimpanan();
  return dataDemo;
}

/** Mengosongkan penyimpanan lalu membuat ulang data contoh hari ini. */
export function mulaiUlangDemo() {
  try {
    window.localStorage.removeItem(KUNCI_SIMPAN);
  } catch {
    // Abaikan; data di memori tetap dibuat ulang di bawah.
  }
  dataDemo = null;
  siapkanData();
}

function klon(nilai) {
  if (nilai === undefined) return undefined;
  try {
    return structuredClone(nilai);
  } catch {
    return JSON.parse(JSON.stringify(nilai));
  }
}

function galat(pesan, kode = "P0001") {
  const kesalahan = new Error(pesan);
  kesalahan.code = kode;
  return kesalahan;
}

function idBaru() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function duaAngka(angka) {
  return String(angka).padStart(2, "0");
}

function tanggalWITDari(waktu) {
  const geser = new Date(new Date(waktu).getTime() + 9 * 60 * 60 * 1000);
  return `${geser.getUTCFullYear()}-${duaAngka(geser.getUTCMonth() + 1)}-${duaAngka(
    geser.getUTCDate()
  )}`;
}

function namaBersih(nama) {
  return String(nama || "").trim();
}

/* ------------------------------------------------------------------ */
/* Pemetaan relasi dan pembacaan kolom                                 */
/* ------------------------------------------------------------------ */

const RELASI_SATU = new Set(["supplier", "barang", "transaksi"]);

function infoRelasi(tabel, nama) {
  if (RELASI_SATU.has(nama)) {
    return { tabel: nama, banyak: false, kunci: `${nama}_id` };
  }
  return { tabel: nama, banyak: true, kunci: `${tabel}_id` };
}

function barisTabel(nama) {
  return siapkanData().tabel[nama] || [];
}

function bacaNilai(baris, kolom) {
  if (!baris) return null;
  if (!kolom.includes(".")) return baris[kolom];
  const [relasi, ...sisa] = kolom.split(".");
  const info = infoRelasi(null, relasi);
  const anak = barisTabel(info.tabel).find(
    (calon) => calon.id === baris[info.kunci]
  );
  return bacaNilai(anak, sisa.join("."));
}

/* ------------------------------------------------------------------ */
/* Pemilihan kolom (termasuk relasi tertanam)                          */
/* ------------------------------------------------------------------ */

function pisahDaftar(teks) {
  const hasil = [];
  let kedalaman = 0;
  let mulai = 0;

  for (let i = 0; i < teks.length; i += 1) {
    const huruf = teks[i];
    if (huruf === "(") kedalaman += 1;
    else if (huruf === ")") kedalaman -= 1;
    else if (huruf === "," && kedalaman === 0) {
      hasil.push(teks.slice(mulai, i).trim());
      mulai = i + 1;
    }
  }

  const sisa = teks.slice(mulai).trim();
  if (sisa) hasil.push(sisa);
  return hasil;
}

function parsePilihan(teks) {
  const isi = String(teks || "*").trim();
  if (isi === "*") return [{ jenis: "semua" }];

  return pisahDaftar(isi).map((bagian) => {
    const buka = bagian.indexOf("(");
    if (buka === -1) {
      const [awal, akhir] = bagian.includes(":")
        ? bagian.split(":")
        : [null, bagian];
      return {
        jenis: "kolom",
        nama: (akhir || bagian).trim(),
        alias: awal ? awal.trim() : null,
      };
    }

    let kepala = bagian.slice(0, buka).trim();
    const kolom = bagian.slice(buka + 1, bagian.lastIndexOf(")"));

    let alias = null;
    let sumber = null;
    if (kepala.includes(":")) {
      const [namaAlias, kolomSumber] = kepala.split(":");
      alias = namaAlias.trim();
      kepala = kolomSumber.trim();
      sumber = kepala;
    }

    let dalam = false;
    kepala = kepala.replace(/!inner/gi, () => {
      dalam = true;
      return "";
    });
    kepala = kepala.replace(/!left/gi, "");

    // "supplier:supplier_id" berarti kolom kunci supplier_id menuju tabel supplier.
    const relasi = (sumber || kepala.trim()).replace(/_id$/, "");

    return {
      jenis: "relasi",
      kunci: alias || relasi,
      relasi,
      sumber,
      dalam,
      kolom: parsePilihan(kolom),
    };
  });
}

function proyeksi(baris, pilihan, tabel) {
  const hasil = {};

  for (const bagian of pilihan) {
    if (bagian.jenis === "semua") {
      Object.assign(hasil, klon(baris));
      continue;
    }

    if (bagian.jenis === "kolom") {
      hasil[bagian.alias || bagian.nama] = klon(baris[bagian.nama] ?? null);
      continue;
    }

    if (bagian.sumber) {
      const anak = barisTabel(bagian.relasi).find(
        (calon) => calon.id === baris[bagian.sumber]
      );
      hasil[bagian.kunci] = anak
        ? proyeksi(anak, bagian.kolom, bagian.relasi)
        : null;
      continue;
    }

    const info = infoRelasi(tabel, bagian.relasi);
    if (info.banyak) {
      hasil[bagian.kunci] = barisTabel(info.tabel)
        .filter((calon) => calon[info.kunci] === baris.id)
        .map((calon) => proyeksi(calon, bagian.kolom, info.tabel));
    } else {
      const anak = barisTabel(info.tabel).find(
        (calon) => calon.id === baris[info.kunci]
      );
      hasil[bagian.kunci] = anak
        ? proyeksi(anak, bagian.kolom, info.tabel)
        : null;
    }
  }

  return hasil;
}

/* ------------------------------------------------------------------ */
/* Filter dan urutan                                                   */
/* ------------------------------------------------------------------ */

function angka(nilai) {
  const hasil = Number(nilai);
  return Number.isFinite(hasil) ? hasil : null;
}

function banding(a, b) {
  const angkaA = angka(a);
  const angkaB = angka(b);
  if (angkaA !== null && angkaB !== null) return angkaA - angkaB;
  const teksA = String(a);
  const teksB = String(b);
  if (teksA === teksB) return 0;
  return teksA < teksB ? -1 : 1;
}

function cocok(baris, filter) {
  const nilai = bacaNilai(baris, filter.kolom);

  switch (filter.jenis) {
    case "eq":
      if (typeof filter.nilai === "boolean") {
        return Boolean(nilai) === filter.nilai;
      }
      return nilai !== null && nilai !== undefined && banding(nilai, filter.nilai) === 0;
    case "gt":
      return nilai !== null && nilai !== undefined && banding(nilai, filter.nilai) > 0;
    case "gte":
      return nilai !== null && nilai !== undefined && banding(nilai, filter.nilai) >= 0;
    case "lt":
      return nilai !== null && nilai !== undefined && banding(nilai, filter.nilai) < 0;
    case "lte":
      return nilai !== null && nilai !== undefined && banding(nilai, filter.nilai) <= 0;
    case "in":
      return (filter.nilai || []).some(
        (pilihan) => nilai !== null && nilai !== undefined && banding(nilai, pilihan) === 0
      );
    case "bukan":
      if (filter.operator === "is") {
        return filter.nilai === null
          ? nilai !== null && nilai !== undefined
          : nilai !== filter.nilai;
      }
      return true;
    default:
      return true;
  }
}

function urutkan(daftar, pesanan) {
  if (pesanan.length === 0) return daftar;

  return daftar.slice().sort((a, b) => {
    for (const aturan of pesanan) {
      const naik = aturan.ascending !== false;
      const nilaiA = bacaNilai(a, aturan.kolom);
      const nilaiB = bacaNilai(b, aturan.kolom);
      const nullPertama = aturan.nullsFirst ?? !naik;

      if (nilaiA === null || nilaiA === undefined) {
        if (nilaiB === null || nilaiB === undefined) continue;
        return nullPertama ? -1 : 1;
      }
      if (nilaiB === null || nilaiB === undefined) {
        return nullPertama ? 1 : -1;
      }

      const hasil = banding(nilaiA, nilaiB);
      if (hasil !== 0) return naik ? hasil : -hasil;
    }
    return 0;
  });
}

/* ------------------------------------------------------------------ */
/* Kueri                                                               */
/* ------------------------------------------------------------------ */

class KueriDemo {
  constructor(tabel) {
    this.tabel = tabel;
    this.aksi = "select";
    this.pilihan = [{ jenis: "semua" }];
    this.filter = [];
    this.pesanan = [];
    this.dari = null;
    this.sampai = null;
    this.batas = null;
    this.tunggal = false;
  }

  select(kolom = "*") {
    this.pilihan = parsePilihan(kolom);
    return this;
  }

  insert(nilai) {
    this.aksi = "insert";
    this.nilai = nilai;
    return this;
  }

  update(nilai) {
    this.aksi = "update";
    this.nilai = nilai;
    return this;
  }

  delete() {
    this.aksi = "delete";
    return this;
  }

  eq(kolom, nilai) {
    this.filter.push({ jenis: "eq", kolom, nilai });
    return this;
  }

  gt(kolom, nilai) {
    this.filter.push({ jenis: "gt", kolom, nilai });
    return this;
  }

  gte(kolom, nilai) {
    this.filter.push({ jenis: "gte", kolom, nilai });
    return this;
  }

  lt(kolom, nilai) {
    this.filter.push({ jenis: "lt", kolom, nilai });
    return this;
  }

  lte(kolom, nilai) {
    this.filter.push({ jenis: "lte", kolom, nilai });
    return this;
  }

  in(kolom, nilai) {
    this.filter.push({ jenis: "in", kolom, nilai });
    return this;
  }

  not(kolom, operator, nilai) {
    this.filter.push({ jenis: "bukan", operator, kolom, nilai });
    return this;
  }

  order(kolom, opsi = {}) {
    this.pesanan.push({ kolom, ascending: opsi.ascending !== false, nullsFirst: opsi.nullsFirst });
    return this;
  }

  range(dari, sampai) {
    this.dari = dari;
    this.sampai = sampai;
    return this;
  }

  limit(jumlah) {
    this.batas = jumlah;
    return this;
  }

  single() {
    this.tunggal = true;
    return this;
  }

  maybeSingle() {
    this.tunggal = true;
    return this;
  }

  then(resolve) {
    resolve(this.jalankan());
  }

  jalankan() {
    try {
      if (!NAMA_TABEL.includes(this.tabel)) {
        return {
          data: null,
          error: galat(`Tabel ${this.tabel} tidak dikenal.`, "42P01"),
        };
      }

      if (this.aksi === "insert") return this.jalankanInsert();
      if (this.aksi === "update") return this.jalankanUpdate();
      if (this.aksi === "delete") return this.jalankanHapus();

      return this.jalankanPilih();
    } catch (kesalahan) {
      return { data: null, error: kesalahan };
    }
  }

  jalankanPilih() {
    let rows = barisTabel(this.tabel).filter((baris) =>
      this.filter.every((aturan) => cocok(baris, aturan))
    );
    rows = urutkan(rows, this.pesanan);

    if (this.dari !== null) {
      const akhir = this.sampai === null ? undefined : this.sampai + 1;
      rows = rows.slice(this.dari, akhir);
    }
    if (this.batas !== null) rows = rows.slice(0, this.batas);

    let keluaran = rows.map((baris) => proyeksi(baris, this.pilihan, this.tabel));

    if (this.tunggal) {
      if (keluaran.length === 0) {
        return { data: null, error: galat("Data yang dicari tidak ditemukan.", "PGRST116") };
      }
      keluaran = keluaran[0];
    }

    return { data: klon(keluaran), error: null };
  }

  jalankanInsert() {
    const tabel = barisTabel(this.tabel);
    const masukan = Array.isArray(this.nilai) ? this.nilai : [this.nilai];
    const dibuat = [];

    for (const mentah of masukan) {
      const baris = this.siapkanBaris(this.tabel, mentah);
      this.periksaUnik(this.tabel, baris);
      tabel.push(baris);
      dibuat.push(baris);
    }

    simpanKePenyimpanan();

    if (!this.mintaKeluaran()) return { data: null, error: null };

    let keluaran = dibuat.map((baris) => proyeksi(baris, this.pilihan, this.tabel));
    if (this.tunggal) {
      if (keluaran.length === 0) {
        return { data: null, error: galat("Data yang dicari tidak ditemukan.", "PGRST116") };
      }
      keluaran = keluaran[0];
    }
    return { data: klon(keluaran), error: null };
  }

  jalankanUpdate() {
    const tabel = barisTabel(this.tabel);
    const diubah = [];

    for (const baris of tabel) {
      if (!this.filter.every((aturan) => cocok(baris, aturan))) continue;
      const tambalan = { ...baris, ...this.nilai };
      delete tambalan.id;
      if (this.tabel === "barang") {
        // Stok hanya boleh berubah lewat fungsi RPC di bawah.
        tambalan.stok = baris.stok;
        if (tambalan.nama !== baris.nama) {
          tambalan.nama = namaBersih(tambalan.nama);
          if (!tambalan.nama) throw galat("Nama barang tidak boleh kosong.", "23514");
          this.periksaNamaBarangUnik(tambalan.nama, baris.id);
        }
        if (![3, 5].includes(Number(tambalan.batas_menipis))) {
          throw galat("Batas stok harus 3 atau 5.", "23514");
        }
      }
      Object.assign(baris, tambalan);
      diubah.push(baris);
    }

    simpanKePenyimpanan();

    let keluaran = diubah.map((baris) => proyeksi(baris, this.pilihan, this.tabel));
    if (this.tunggal) {
      if (keluaran.length === 0) {
        return { data: null, error: galat("Data yang dicari tidak ditemukan.", "PGRST116") };
      }
      keluaran = keluaran[0];
    }
    return { data: klon(keluaran), error: null };
  }

  jalankanHapus() {
    const tabel = barisTabel(this.tabel);
    const sisa = tabel.filter(
      (baris) => !this.filter.every((aturan) => cocok(baris, aturan))
    );
    siapkanData().tabel[this.tabel] = sisa;
    simpanKePenyimpanan();
    return { data: null, error: null };
  }

  mintaKeluaran() {
    return (
      this.pilihan.length !== 1 || this.pilihan[0].jenis !== "semua" || this.tunggal
    );
  }

  siapkanBaris(tabel, mentah) {
    const baris = { ...(mentah || {}) };

    if (tabel === "supplier") {
      baris.id = baris.id || idBaru();
      baris.nama = namaBersih(baris.nama);
      if (!baris.nama) throw galat("Nama supplier tidak boleh kosong.", "23514");
      baris.no_wa = baris.no_wa ?? null;
      return baris;
    }

    if (tabel === "barang") {
      baris.id = baris.id || idBaru();
      baris.nama = namaBersih(baris.nama);
      if (!baris.nama) throw galat("Nama barang tidak boleh kosong.", "23514");
      if (!Number.isInteger(Number(baris.harga_jual)) || Number(baris.harga_jual) <= 0) {
        throw galat("Harga jual harus lebih dari 0.", "23514");
      }
      baris.harga_jual = Number(baris.harga_jual);
      baris.stok = 0;
      baris.aktif = baris.aktif ?? true;
      baris.kunci_pesan_ulang = baris.kunci_pesan_ulang ?? false;
      baris.batas_menipis = Number(baris.batas_menipis) || 5;
      if (![3, 5].includes(baris.batas_menipis)) {
        throw galat("Batas stok harus 3 atau 5.", "23514");
      }
      baris.dibuat_pada = baris.dibuat_pada || new Date().toISOString();
      return baris;
    }

    if (tabel === "barang_supplier") {
      baris.is_utama = Boolean(baris.is_utama);
      return baris;
    }

    if (tabel === "pengaturan") {
      if (!baris.kunci) throw galat("Kunci pengaturan wajib diisi.", "23514");
      return baris;
    }

    baris.id = baris.id || idBaru();
    return baris;
  }

  periksaUnik(tabel, baris) {
    if (tabel === "supplier") {
      const ada = barisTabel("supplier").some(
        (calon) =>
          calon.nama.toLowerCase() === String(baris.nama).toLowerCase() &&
          calon.id !== baris.id
      );
      if (ada) throw galat("Nama supplier sudah dipakai. Gunakan nama lain.", "23505");
    }

    if (tabel === "barang") {
      this.periksaNamaBarangUnik(baris.nama, baris.id);
    }

    if (tabel === "barang_supplier") {
      const ada = barisTabel("barang_supplier").some(
        (calon) =>
          calon.barang_id === baris.barang_id &&
          calon.supplier_id === baris.supplier_id
      );
      if (ada) throw galat("Supplier barang ini sudah tercatat.", "23505");
    }

    if (tabel === "pengaturan") {
      const ada = barisTabel("pengaturan").some((calon) => calon.kunci === baris.kunci);
      if (ada) throw galat("Pengaturan ini sudah ada.", "23505");
    }
  }

  periksaNamaBarangUnik(nama, idDikecualikan) {
    const ada = barisTabel("barang").some(
      (calon) =>
        String(calon.nama).toLowerCase() === String(nama).toLowerCase() &&
        calon.id !== idDikecualikan
    );
    if (ada) throw galat("Nama barang sudah dipakai. Gunakan nama lain.", "23505");
  }
}

/* ------------------------------------------------------------------ */
/* Fungsi RPC pengganti fungsi database                                */
/* ------------------------------------------------------------------ */

function cariBarang(id) {
  const barang = barisTabel("barang").find((calon) => calon.id === id);
  if (!barang) throw galat("Barang tidak ditemukan.", "P0002");
  return barang;
}

function urutBatch(a, b) {
  const tanggalA = a.tanggal_kedaluwarsa;
  const tanggalB = b.tanggal_kedaluwarsa;

  if (tanggalA && tanggalB && tanggalA !== tanggalB) {
    return tanggalA < tanggalB ? -1 : 1;
  }
  if (tanggalA && !tanggalB) return -1;
  if (!tanggalA && tanggalB) return 1;
  return (
    String(a.waktu).localeCompare(String(b.waktu)) ||
    String(a.id).localeCompare(String(b.id))
  );
}

function batchTersedia(barangId) {
  return barisTabel("restok")
    .filter((batch) => batch.barang_id === barangId && Number(batch.sisa) > 0)
    .slice()
    .sort(urutBatch);
}

/**
 * Mengurangi stok sebuah barang dari stok masuk berurutan. Mengembalikan
 * daftar potongan agar transaksi_item menyimpan asal batch.
 */
function ambilStok(barang, jumlah) {
  let sisaPerlu = jumlah;
  const potongan = [];

  for (const batch of batchTersedia(barang.id)) {
    if (sisaPerlu <= 0) break;
    const diambil = Math.min(Number(batch.sisa), sisaPerlu);
    if (diambil <= 0) continue;

    batch.sisa = Number(batch.sisa) - diambil;
    sisaPerlu -= diambil;
    potongan.push({ batch, jumlah: diambil });
  }

  if (sisaPerlu > 0) {
    // Kembalikan potongan sebelumnya bila stok ternyata kurang.
    for (const bagian of potongan) {
      bagian.batch.sisa += bagian.jumlah;
    }
    throw galat(
      `Stok ${barang.nama} tidak cukup. Sisa ${barang.stok}.`,
      "P0001"
    );
  }

  barang.stok = Number(barang.stok) - jumlah;
  return potongan;
}

function ringkasTransaksi(transaksi, sudahAda = false) {
  return {
    nomor: transaksi.nomor,
    total: transaksi.total,
    dibayar: transaksi.dibayar,
    kembalian: transaksi.kembalian,
    sudah_ada: sudahAda,
  };
}

function rpcSimpanTransaksi(argumen = {}) {
  const { p_id, p_items, p_dibayar } = argumen;
  if (!p_id) throw galat("ID penjualan tidak ada. Muat ulang halaman.");
  if (!Array.isArray(p_items) || p_items.length === 0) {
    throw galat("Tambahkan barang ke keranjang terlebih dahulu.");
  }

  const sudah = barisTabel("transaksi").find((item) => item.id === p_id);
  if (sudah) return ringkasTransaksi(sudah, true);

  const dibayar = Math.trunc(Number(p_dibayar));
  if (!Number.isInteger(dibayar) || dibayar < 0) {
    throw galat("Uang dibayar harus bilangan bulat 0 atau lebih.");
  }

  const diminta = new Map();
  const daftarBarang = new Map();
  let total = 0;

  for (const item of p_items) {
    const jumlah = Math.trunc(Number(item?.jumlah));
    if (!item?.barang_id || !Number.isInteger(jumlah) || jumlah <= 0) {
      throw galat("Jumlah barang belum valid. Periksa kembali keranjang.");
    }
    const barang = cariBarang(item.barang_id);
    if (!barang.aktif) throw galat(`${barang.nama} sedang diarsipkan.`);
    daftarBarang.set(barang.id, barang);
    diminta.set(barang.id, (diminta.get(barang.id) || 0) + jumlah);
    total += Number(barang.harga_jual) * jumlah;
  }

  for (const [barangId, jumlah] of diminta) {
    const barang = daftarBarang.get(barangId);
    if (Number(barang.stok) < jumlah) {
      throw galat(`Stok ${barang.nama} tidak cukup. Sisa ${barang.stok}.`);
    }
  }

  if (dibayar < total) {
    throw galat(
      `Uang dibayar masih kurang Rp${(total - dibayar).toLocaleString("id-ID")}.`
    );
  }

  const transaksi = {
    id: p_id,
    nomor:
      barisTabel("transaksi").reduce(
        (terbesar, item) => Math.max(terbesar, Number(item.nomor) || 0),
        1000
      ) + 1,
    waktu: new Date().toISOString(),
    total,
    dibayar,
    kembalian: dibayar - total,
    status: "selesai",
    dibatalkan_pada: null,
    alasan_batal: null,
  };

  for (const item of p_items) {
    const barang = daftarBarang.get(item.barang_id);
    const jumlah = Math.trunc(Number(item.jumlah));
    const potongan = ambilStok(barang, jumlah);

    for (const bagian of potongan) {
      barisTabel("transaksi_item").push({
        id: `itm-${idBaru()}`,
        transaksi_id: transaksi.id,
        barang_id: barang.id,
        nama_barang: barang.nama,
        restok_id: bagian.batch.id,
        jumlah: bagian.jumlah,
        harga_jual: Number(barang.harga_jual),
        harga_beli: Number(bagian.batch.harga_beli),
      });
    }
  }

  barisTabel("transaksi").push(transaksi);

  return ringkasTransaksi(transaksi);
}

function rpcBatalkanTransaksi(argumen = {}) {
  const transaksi = barisTabel("transaksi").find(
    (item) => item.id === argumen.p_id
  );
  if (!transaksi) throw galat("Penjualan tidak ditemukan.", "P0002");
  if (transaksi.status === "dibatalkan") return { berhasil: true };

  if (tanggalWITDari(transaksi.waktu) !== tanggalHariIniWIT()) {
    throw galat("Penjualan hanya bisa dibatalkan pada hari yang sama.");
  }

  const item = barisTabel("transaksi_item").filter(
    (calon) => calon.transaksi_id === transaksi.id
  );

  for (const baris of item) {
    const batch = barisTabel("restok").find(
      (calon) => calon.id === baris.restok_id
    );
    if (batch) batch.sisa = Number(batch.sisa) + Number(baris.jumlah);
    const barang = barisTabel("barang").find(
      (calon) => calon.id === baris.barang_id
    );
    if (barang) barang.stok = Number(barang.stok) + Number(baris.jumlah);
  }

  transaksi.status = "dibatalkan";
  transaksi.dibatalkan_pada = new Date().toISOString();
  transaksi.alasan_batal = argumen.p_alasan || null;

  return { berhasil: true };
}

function rpcCatatRestok(argumen = {}) {
  const barang = cariBarang(argumen.p_barang_id);
  const jumlah = Math.trunc(Number(argumen.p_jumlah));
  const hargaBeli = Math.trunc(Number(argumen.p_harga_beli));
  const jenis = argumen.p_jenis || "restok";

  if (!Number.isInteger(jumlah) || jumlah <= 0) {
    throw galat("Jumlah stok harus bilangan bulat lebih dari 0.");
  }
  if (!Number.isInteger(hargaBeli) || hargaBeli < 0) {
    throw galat("Harga beli harus bilangan bulat 0 atau lebih.");
  }
  if (!["stok_awal", "restok", "koreksi"].includes(jenis)) {
    throw galat("Jenis stok masuk tidak dikenal.");
  }

  if (argumen.p_id) {
    const sudah = barisTabel("restok").find(
      (calon) => calon.id_operasi === argumen.p_id
    );
    if (sudah) return { id: sudah.id, stok: barang.stok, sudah_ada: true };
  }

  const batch = {
    id: idBaru(),
    barang_id: barang.id,
    supplier_id: argumen.p_supplier_id || null,
    jenis,
    jumlah,
    sisa: jumlah,
    harga_beli: hargaBeli,
    harga_beli_perkiraan: false,
    tanggal_kedaluwarsa: argumen.p_tanggal_kedaluwarsa || null,
    waktu: new Date().toISOString(),
    id_operasi: argumen.p_id || null,
  };

  barisTabel("restok").push(batch);
  barang.stok = Number(barang.stok) + jumlah;

  return { id: batch.id, stok: barang.stok, sudah_ada: false };
}

function rpcCatatStokKeluar(argumen = {}) {
  const barang = cariBarang(argumen.p_barang_id);
  const jumlah = Math.trunc(Number(argumen.p_jumlah));
  const jenis = argumen.p_jenis || "pribadi";

  if (!Number.isInteger(jumlah) || jumlah <= 0) {
    throw galat("Jumlah harus bilangan bulat lebih dari 0.");
  }
  if (!["pribadi", "kedaluwarsa", "rusak"].includes(jenis)) {
    throw galat("Jenis stok keluar tidak dikenal.");
  }

  if (argumen.p_id) {
    const sudah = barisTabel("stok_keluar").some(
      (calon) => calon.id_operasi === argumen.p_id
    );
    if (sudah) return { berhasil: true, sudah_ada: true };
  }

  if (Number(barang.stok) < jumlah) {
    throw galat(`Stok ${barang.nama} hanya ${barang.stok}.`);
  }

  const waktu = new Date().toISOString();
  const potongan = ambilStok(barang, jumlah);

  for (const bagian of potongan) {
    barisTabel("stok_keluar").push({
      id: idBaru(),
      barang_id: barang.id,
      jenis,
      jumlah: bagian.jumlah,
      harga_beli: Number(bagian.batch.harga_beli),
      restok_id: bagian.batch.id,
      waktu,
      catatan: null,
      id_operasi: argumen.p_id || null,
    });
  }

  return { berhasil: true, jumlah };
}

function rpcKoreksiStok(argumen = {}) {
  const barang = cariBarang(argumen.p_barang_id);
  const stokSesudah = Math.trunc(Number(argumen.p_stok_sesudah));
  if (!Number.isInteger(stokSesudah) || stokSesudah < 0) {
    throw galat("Stok sebenarnya harus bilangan bulat 0 atau lebih.");
  }

  const stokSebelum = Number(barang.stok);
  const selisih = stokSesudah - stokSebelum;
  if (selisih === 0) return { berhasil: true, selisih: 0 };

  const waktu = new Date().toISOString();

  if (selisih > 0) {
    const terakhir = barisTabel("restok")
      .filter((batch) => batch.barang_id === barang.id)
      .slice()
      .sort(
        (a, b) =>
          String(b.waktu).localeCompare(String(a.waktu)) ||
          String(b.id).localeCompare(String(a.id))
      )[0];

    barisTabel("restok").push({
      id: idBaru(),
      barang_id: barang.id,
      supplier_id: null,
      jenis: "koreksi",
      jumlah: selisih,
      sisa: selisih,
      harga_beli: terakhir ? Number(terakhir.harga_beli) : 0,
      harga_beli_perkiraan: false,
      tanggal_kedaluwarsa: null,
      waktu,
      id_operasi: null,
    });
  } else {
    let sisa = -selisih;
    for (const batch of batchTersedia(barang.id)) {
      if (sisa <= 0) break;
      const diambil = Math.min(Number(batch.sisa), sisa);
      batch.sisa = Number(batch.sisa) - diambil;
      sisa -= diambil;
    }
  }

  barang.stok = stokSesudah;
  barisTabel("koreksi_stok").push({
    id: idBaru(),
    barang_id: barang.id,
    stok_sebelum: stokSebelum,
    stok_sesudah: stokSesudah,
    selisih,
    alasan: null,
    waktu,
  });

  return { berhasil: true, selisih };
}

function rpcBuangKedaluwarsa(argumen = {}) {
  const batch = barisTabel("restok").find((calon) => calon.id === argumen.p_restok_id);
  if (!batch) throw galat("Stok masuk tidak ditemukan.", "P0002");
  if (Number(batch.sisa) <= 0) throw galat("Stok masuk ini sudah tidak bersisa.");
  if (!batch.tanggal_kedaluwarsa || batch.tanggal_kedaluwarsa >= tanggalHariIniWIT()) {
    throw galat("Stok ini belum kedaluwarsa.");
  }

  const barang = cariBarang(batch.barang_id);
  const jumlah = Number(batch.sisa);

  batch.sisa = 0;
  barang.stok = Math.max(0, Number(barang.stok) - jumlah);

  barisTabel("stok_keluar").push({
    id: idBaru(),
    barang_id: barang.id,
    jenis: "kedaluwarsa",
    jumlah,
    harga_beli: Number(batch.harga_beli),
    restok_id: batch.id,
    waktu: new Date().toISOString(),
    catatan: null,
    id_operasi: null,
  });

  return { berhasil: true, jumlah };
}

function rpcUbahKedaluwarsa(argumen = {}) {
  const batch = barisTabel("restok").find((calon) => calon.id === argumen.p_restok_id);
  if (!batch) throw galat("Stok masuk tidak ditemukan.", "P0002");

  const tanggal = argumen.p_tanggal || null;
  if (tanggal !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(tanggal))) {
    throw galat("Tanggal kedaluwarsa tidak valid.");
  }
  if (Number(batch.sisa) <= 0) {
    throw galat("Tanggal hanya bisa diubah pada stok masuk yang masih bersisa.");
  }

  batch.tanggal_kedaluwarsa = tanggal;
  return { berhasil: true };
}

const FUNGSI_RPC = {
  simpan_transaksi: rpcSimpanTransaksi,
  batalkan_transaksi: rpcBatalkanTransaksi,
  catat_restok: rpcCatatRestok,
  catat_stok_keluar: rpcCatatStokKeluar,
  koreksi_stok: rpcKoreksiStok,
  buang_kedaluwarsa: rpcBuangKedaluwarsa,
  ubah_kedaluwarsa: rpcUbahKedaluwarsa,
};

/* ------------------------------------------------------------------ */
/* Klien demo                                                          */
/* ------------------------------------------------------------------ */

export const klienDemo = {
  from(tabel) {
    return new KueriDemo(tabel);
  },

  rpc(nama, argumen = {}) {
    try {
      const fungsi = FUNGSI_RPC[nama];
      if (!fungsi) throw galat(`Fungsi ${nama} tidak dikenal.`, "42883");
      const hasil = fungsi(argumen);
      simpanKePenyimpanan();
      return Promise.resolve({ data: hasil, error: null });
    } catch (kesalahan) {
      return Promise.resolve({ data: null, error: kesalahan });
    }
  },
};
