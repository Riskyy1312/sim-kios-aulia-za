/**
 * Pembacaan data bersama untuk halaman Kasir, Laporan, Analisis ABC, dan Beranda.
 * Semua perubahan stok tetap dilakukan melalui RPC di masing-masing halaman.
 */

import { jalankan } from "./db.js";

export const ZONA_WIT = "Asia/Jayapura";
export const BATAS_HALAMAN = 1000;

const KOLOM_BARANG =
  "id,nama,harga_jual,stok,aktif,batas_menipis,kunci_pesan_ulang,dibuat_pada," +
  "barang_supplier(is_utama,supplier:supplier_id(id,nama))";

const KOLOM_ITEM_TRANSAKSI =
  "id,nama_barang,barang_id,jumlah,harga_jual,harga_beli";

function ambilBagian(nilai, jenis) {
  return nilai.find((item) => item.type === jenis)?.value;
}

/** Bagian tanggal/jam WIT dari sebuah waktu. */
export function bagianWIT(nilai = new Date()) {
  const bagian = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_WIT,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(nilai);

  return {
    tahun: ambilBagian(bagian, "year"),
    bulan: ambilBagian(bagian, "month"),
    hari: ambilBagian(bagian, "day"),
    jam: ambilBagian(bagian, "hour"),
    menit: ambilBagian(bagian, "minute"),
  };
}

/** Tanggal WIT dalam bentuk YYYY-MM-DD. */
export function tanggalWIT(nilai = new Date()) {
  const { tahun, bulan, hari } = bagianWIT(nilai);
  return `${tahun}-${bulan}-${hari}`;
}

export function jamWIT(nilai) {
  if (!nilai) return "";
  const { jam, menit } = bagianWIT(new Date(nilai));
  return `${jam}.${menit}`;
}

export function tanggalJamWIT(nilai) {
  if (!nilai) return "";
  const tanggal = new Date(nilai);
  const { tahun, bulan, hari, jam, menit } = bagianWIT(tanggal);
  return `${Number(hari)} ${namaBulan(Number(bulan))} ${tahun}, ${jam}.${menit} WIT`;
}

const NAMA_BULAN = [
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

const NAMA_BULAN_PANJANG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const NAMA_HARI = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

function namaBulan(bulan) {
  return NAMA_BULAN[bulan - 1] || "";
}

export function tanggalPendekWIT(iso) {
  if (!iso) return "Tanpa tanggal";
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  if (!tahun || !bulan || !hari) return iso;
  return `${hari} ${namaBulan(bulan)} ${tahun}`;
}

export function tanggalPanjangWIT(iso) {
  if (!iso) return "";
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  if (!tahun || !bulan || !hari) return iso;
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  return `${NAMA_HARI[tanggal.getUTCDay()]}, ${hari} ${
    NAMA_BULAN_PANJANG[bulan - 1]
  } ${tahun}`;
}

export function tanggalDenganHari(iso) {
  if (!iso) return "";
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  if (!tahun || !bulan || !hari) return iso;
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  return `${NAMA_HARI[tanggal.getUTCDay()]}, ${hari} ${namaBulan(bulan)} ${tahun}`;
}

/** Menggeser tanggal ISO sebanyak jumlah hari. */
export function geserTanggal(iso, jumlahHari) {
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  tanggal.setUTCDate(tanggal.getUTCDate() + jumlahHari);
  return tanggal.toISOString().slice(0, 10);
}

/** Selisih hari tanggal ISO terhadap acuan WIT hari ini. */
export function selisihHari(iso, acuan = tanggalWIT()) {
  if (!iso) return null;
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  const [tahunKini, bulanKini, hariKini] = acuan.split("-").map(Number);
  return Math.round(
    (Date.UTC(tahun, bulan - 1, hari) -
      Date.UTC(tahunKini, bulanKini - 1, hariKini)) /
      86_400_000
  );
}

/** Status kedaluwarsa menurut WIT: Lewat, Segera (dalam N hari), atau Aman. */
export function statusKedaluwarsa(iso, hariKedaluwarsa) {
  const selisih = selisihHari(iso);
  if (selisih === null) return null;
  if (selisih < 0) return { label: "Lewat", jenis: "bahaya", selisih };
  if (selisih <= hariKedaluwarsa) {
    return { label: "Segera", jenis: "peringatan", selisih };
  }
  return { label: "Aman", jenis: "sukses", selisih };
}

/**
 * Memuat semua halaman query Supabase sampai habis. Query wajib memiliki
 * urutan yang stabil (termasuk id) agar batas halaman tidak melompati baris.
 */
export async function muatSemua(buatQuery, label) {
  const semua = [];
  let offset = 0;

  while (true) {
    const rows = await jalankan(
      (klien) => buatQuery(klien).range(offset, offset + BATAS_HALAMAN - 1),
      label
    );
    const bagian = rows || [];
    semua.push(...bagian);
    if (bagian.length < BATAS_HALAMAN) break;
    offset += BATAS_HALAMAN;
  }

  return semua;
}

/** Awal dan akhir eksklusif satu hari WIT, dalam ISO UTC. */
export function batasHariWIT(iso) {
  const mulai = new Date(`${iso}T00:00:00+09:00`);
  return {
    mulai: mulai.toISOString(),
    selesai: new Date(mulai.getTime() + 86_400_000).toISOString(),
  };
}

/** Rentang inklusif tanggal ISO menjadi batas waktu UTC. */
export function batasRentangWIT(isoMulai, isoSelesai = isoMulai) {
  return {
    mulai: batasHariWIT(isoMulai).mulai,
    selesai: batasHariWIT(isoSelesai).selesai,
  };
}

export function awalBulanWIT(iso = tanggalWIT()) {
  return `${iso.slice(0, 7)}-01`;
}

export function akhirBulanWIT(iso = tanggalWIT()) {
  const [tahun, bulan] = iso.split("-").map(Number);
  return new Date(Date.UTC(tahun, bulan, 0)).toISOString().slice(0, 10);
}

export function bulanLaluWIT(iso = tanggalWIT()) {
  const [tahun, bulan] = iso.split("-").map(Number);
  const tanggal = new Date(Date.UTC(tahun, bulan - 2, 1));
  return tanggal.toISOString().slice(0, 7);
}

export function labelBulan(iso) {
  const [tahun, bulan] = iso.split("-").map(Number);
  return `${NAMA_BULAN_PANJANG[bulan - 1]} ${tahun}`;
}

/** Rentang tanggal ISO untuk pilihan periode laporan. */
export function hitungPeriode(jenis, opsi = {}) {
  const hariIni = tanggalWIT();

  if (jenis === "kemarin") {
    const kemarin = geserTanggal(hariIni, -1);
    return {
      mulaiTanggal: kemarin,
      selesaiTanggal: kemarin,
      label: tanggalPanjangWIT(kemarin),
    };
  }

  if (jenis === "bulan_ini") {
    return {
      mulaiTanggal: awalBulanWIT(hariIni),
      selesaiTanggal: hariIni,
      label: labelBulan(hariIni),
    };
  }

  if (jenis === "bulan_lalu") {
    const bulan = bulanLaluWIT(hariIni);
    return {
      mulaiTanggal: `${bulan}-01`,
      selesaiTanggal: akhirBulanWIT(`${bulan}-01`),
      label: labelBulan(`${bulan}-01`),
    };
  }

  if (jenis === "rentang") {
    let mulaiTanggal = opsi.mulai || hariIni;
    let selesaiTanggal = opsi.selesai || hariIni;
    if (mulaiTanggal > selesaiTanggal) {
      [mulaiTanggal, selesaiTanggal] = [selesaiTanggal, mulaiTanggal];
    }
    return {
      mulaiTanggal,
      selesaiTanggal,
      label:
        mulaiTanggal === selesaiTanggal
          ? tanggalPanjangWIT(mulaiTanggal)
          : `${tanggalPendekWIT(mulaiTanggal)} – ${tanggalPendekWIT(
              selesaiTanggal
            )}`,
    };
  }

  if (jenis === "7" || jenis === "30" || jenis === "90") {
    const jumlah = Number(jenis);
    const mulaiTanggal = geserTanggal(hariIni, -(jumlah - 1));
    return {
      mulaiTanggal,
      selesaiTanggal: hariIni,
      label: `${jumlah} hari terakhir`,
    };
  }

  return {
    mulaiTanggal: hariIni,
    selesaiTanggal: hariIni,
    label: tanggalPanjangWIT(hariIni),
  };
}

function ubahRelasiBarang(item) {
  const hubungan = Array.isArray(item.barang_supplier)
    ? item.barang_supplier
    : item.barang_supplier
      ? [item.barang_supplier]
      : [];

  const supplier = hubungan
    .map((relasi) => {
      const data = Array.isArray(relasi.supplier)
        ? relasi.supplier[0]
        : relasi.supplier;
      if (!data) return null;
      return {
        id: data.id,
        nama: data.nama,
        is_utama: Boolean(relasi.is_utama),
      };
    })
    .filter(Boolean);

  return { ...item, supplier };
}

export function supplierUtama(item) {
  return item.supplier?.find((relasi) => relasi.is_utama) || item.supplier?.[0] || null;
}

export async function muatBarang({ aktifSaja = false } = {}) {
  const rows = await muatSemua(
    (klien) => {
      let query = klien
        .from("barang")
        .select(KOLOM_BARANG)
        .order("nama", { ascending: true })
        .order("id", { ascending: true });
      if (aktifSaja) query = query.eq("aktif", true);
      return query;
    },
    "memuat barang"
  );
  return rows.map(ubahRelasiBarang);
}

export async function muatBatchAktif() {
  return muatSemua(
    (klien) =>
      klien
        .from("restok")
        .select("id,barang_id,tanggal_kedaluwarsa,sisa,waktu")
        .gt("sisa", 0)
        .not("tanggal_kedaluwarsa", "is", null)
        .order("tanggal_kedaluwarsa", { ascending: true })
        .order("waktu", { ascending: true })
        .order("id", { ascending: true }),
    "memuat batch stok"
  );
}

export async function muatPengaturan() {
  const rows = await jalankan(
    (klien) => klien.from("pengaturan").select("kunci,nilai"),
    "memuat pengaturan"
  );
  const peta = new Map((rows || []).map((row) => [row.kunci, String(row.nilai)]));

  const baca = (kunci, cadangan, min = 1, maks = 100) => {
    const teks = peta.get(kunci);
    if (!/^\d+$/.test(teks || "")) return cadangan;
    const angka = Number(teks);
    return Number.isSafeInteger(angka) && angka >= min && angka <= maks
      ? angka
      : cadangan;
  };

  return {
    hariKedaluwarsa: baca("hari_kedaluwarsa", 14, 1, 365),
    batasA: baca("batas_a", 80),
    batasB: baca("batas_b", 95),
    hariBarangBaru: baca("hari_barang_baru", 14, 1, 365),
  };
}

export async function muatTransaksi({
  mulai,
  selesai,
  batas = 50,
  offset = 0,
  semuaStatus = false,
}) {
  const rows = await jalankan(
    (klien) => {
      let query = klien
        .from("transaksi")
        .select(
          `id,nomor,waktu,total,dibayar,kembalian,status,dibatalkan_pada,alasan_batal,transaksi_item(${KOLOM_ITEM_TRANSAKSI})`
        )
        .gte("waktu", mulai)
        .lt("waktu", selesai)
        .order("waktu", { ascending: false })
        .order("nomor", { ascending: false })
        .range(offset, offset + batas - 1);

      if (!semuaStatus) query = query.eq("status", "selesai");
      return query;
    },
    "memuat transaksi"
  );

  return (rows || []).map((row) => ({
    ...row,
    item: Array.isArray(row.transaksi_item)
      ? row.transaksi_item
      : row.transaksi_item
        ? [row.transaksi_item]
        : [],
  }));
}

/**
 * Item penjualan pada rentang tanggal WIT. Hanya transaksi selesai yang
 * disertakan, sehingga transaksi batal dan pemakaian pribadi tidak masuk.
 */
export async function muatItemPenjualan(mulaiTanggal, selesaiTanggal) {
  const batas = batasRentangWIT(mulaiTanggal, selesaiTanggal);
  const semua = [];
  let offset = 0;

  while (true) {
    const rows = await jalankan(
      (klien) =>
        klien
          .from("transaksi_item")
          .select(
            "id,transaksi_id,barang_id,nama_barang,jumlah,harga_jual,harga_beli," +
              "transaksi!inner(id,nomor,waktu,status,total)"
          )
          .eq("transaksi.status", "selesai")
          .gte("transaksi.waktu", batas.mulai)
          .lt("transaksi.waktu", batas.selesai)
          .order("id", { ascending: true })
          .range(offset, offset + BATAS_HALAMAN - 1),
      "memuat penjualan"
    );

    const bagian = rows || [];
    semua.push(...bagian);
    if (bagian.length < BATAS_HALAMAN) break;
    offset += BATAS_HALAMAN;
  }

  return semua.map((row) => {
    const transaksi = Array.isArray(row.transaksi)
      ? row.transaksi[0]
      : row.transaksi;
    return {
      ...row,
      transaksi,
    };
  });
}

export async function muatPemakaianPribadi(mulaiTanggal, selesaiTanggal) {
  const batas = batasRentangWIT(mulaiTanggal, selesaiTanggal);
  const rows = await muatSemua(
    (klien) =>
      klien
        .from("stok_keluar")
        .select(
          "id,barang_id,jenis,jumlah,harga_beli,restok_id,waktu,barang:barang_id(nama)"
        )
        .eq("jenis", "pribadi")
        .gte("waktu", batas.mulai)
        .lt("waktu", batas.selesai)
        .order("waktu", { ascending: false })
        .order("id", { ascending: true }),
    "memuat pemakaian pribadi"
  );

  return rows.map((row) => {
    const barang = Array.isArray(row.barang) ? row.barang[0] : row.barang;
    return {
      ...row,
      nama_barang: barang?.nama || "Barang",
    };
  });
}

export async function muatKedaluwarsa(sampaiTanggal) {
  const rows = await muatSemua(
    (klien) =>
      klien
        .from("restok")
        .select(
          "id,barang_id,jumlah,harga_beli,tanggal_kedaluwarsa,sisa,jenis,waktu,barang:barang_id(nama)"
        )
        .gt("sisa", 0)
        .not("tanggal_kedaluwarsa", "is", null)
        .lte("tanggal_kedaluwarsa", sampaiTanggal)
        .order("tanggal_kedaluwarsa", { ascending: true })
        .order("id", { ascending: true }),
    "memuat kedaluwarsa"
  );

  return rows.map((row) => {
    const barang = Array.isArray(row.barang) ? row.barang[0] : row.barang;
    return { ...row, nama_barang: barang?.nama || "Barang" };
  });
}
