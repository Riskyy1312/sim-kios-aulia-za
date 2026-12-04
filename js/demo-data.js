/**
 * Data contoh untuk mode demo SIM Kios AULIA ZA.
 *
 * Seluruh data dibuat di peramban dan disimpan di localStorage (lihat
 * demo-db.js). Tidak ada koneksi ke database atau layanan luar.
 *
 * Data dibuat ulang setiap hari supaya "hari ini", laporan, dan peringatan
 * kedaluwarsa selalu relevan saat demo dibuka. Isi data sepenuhnya fiktif.
 */

const OFFSET_WIT = 9 * 60 * 60 * 1000;
const HARI_RIWAYAT = 70;

const SUPPLIER = [
  { id: "sup-1", nama: "Agen Rokok Jayapura" },
  { id: "sup-2", nama: "CV Mitra Sejahtera" },
  { id: "sup-3", nama: "Toko Sumber Jaya" },
  { id: "sup-4", nama: "UD Sinar Abadi" },
  { id: "sup-5", nama: "Grosir Nusantara" },
];

/**
 * Katalog contoh. `minat` menentukan peluang barang terjual, `stok` adalah
 * sisa stok saat demo dimulai, dan `kedaluwarsa` mengatur tanggal stok masuk:
 * "lewat" (sudah lewat), "cepat" (dalam 14 hari), "panjang" (berbulan-bulan),
 * atau null (tanpa tanggal).
 */
const KATALOG = [
  { nama: "Sampoerna Mild 16", jual: 32000, beli: 29000, supplier: 1, batas: 5, minat: 0.95, stok: 30, umur: 400 },
  { nama: "Gudang Garam Surya 12", jual: 30000, beli: 27200, supplier: 1, batas: 5, minat: 0.8, stok: 24, umur: 380 },
  { nama: "Djarum Super 12", jual: 28000, beli: 25500, supplier: 1, batas: 5, minat: 0.6, stok: 4, umur: 350 },
  { nama: "Marlboro Merah 20", jual: 35000, beli: 32000, supplier: 1, batas: 3, minat: 0.5, stok: 0, umur: 300 },
  { nama: "Apache Filter 12", jual: 21000, beli: 19000, supplier: 1, batas: 3, minat: 0.35, stok: 18, umur: 260 },
  { nama: "Beras Ramos 5 kg", jual: 75000, beli: 68000, supplier: 2, batas: 5, minat: 0.55, stok: 22, umur: 300, kedaluwarsa: "panjang" },
  { nama: "Beras Sentani 5 kg", jual: 72000, beli: 65000, supplier: 2, batas: 5, minat: 0.4, stok: 14, umur: 280 },
  { nama: "Gula Pasir 1 kg", jual: 18000, beli: 16000, supplier: 3, batas: 5, minat: 0.7, stok: 26, umur: 290, kedaluwarsa: "panjang" },
  { nama: "Minyak Goreng 1 L", jual: 20000, beli: 18000, supplier: 3, batas: 5, minat: 0.75, stok: 32, umur: 310, kedaluwarsa: "panjang" },
  { nama: "Tepung Terigu 1 kg", jual: 14000, beli: 12500, supplier: 3, batas: 3, minat: 0.4, stok: 12, umur: 270 },
  { nama: "Telur Ayam", jual: 3000, beli: 2500, supplier: 2, batas: 5, minat: 0.85, stok: 60, umur: 250 },
  { nama: "Mie Instan Goreng", jual: 4000, beli: 3300, supplier: 5, batas: 5, minat: 0.95, stok: 40, umur: 330, kedaluwarsa: "cepat" },
  { nama: "Mie Instan Soto", jual: 4000, beli: 3300, supplier: 5, batas: 5, minat: 0.6, stok: 30, umur: 330 },
  { nama: "Kopi Kapal Api Sachet", jual: 2500, beli: 2000, supplier: 5, batas: 3, minat: 0.7, stok: 44, umur: 300 },
  { nama: "Teh Celup 10", jual: 8000, beli: 6800, supplier: 5, batas: 3, minat: 0.35, stok: 9, umur: 240 },
  { nama: "Sabun Cuci 800 g", jual: 16000, beli: 14000, supplier: 3, batas: 3, minat: 0.3, stok: 11, umur: 210 },
  { nama: "Shampo Sachet", jual: 2000, beli: 1600, supplier: 5, batas: 5, minat: 0.45, stok: 55, umur: 230 },
  { nama: "Pasta Gigi 120 g", jual: 12000, beli: 10000, supplier: 2, batas: 3, minat: 0, stok: 0, umur: 200 },
  { nama: "Sarden Kaleng", jual: 12000, beli: 10200, supplier: 2, batas: 3, minat: 0.3, stok: 3, umur: 190, kedaluwarsa: "lewat" },
  { nama: "Kecap Manis 275 ml", jual: 14000, beli: 12000, supplier: 3, batas: 3, minat: 0.3, stok: 8, umur: 220, kedaluwarsa: "cepat" },
  { nama: "Garam 500 g", jual: 4000, beli: 3200, supplier: 5, batas: 3, minat: 0.4, stok: 15, umur: 260 },
  { nama: "Aqua 600 ml", jual: 4000, beli: 3000, supplier: 5, batas: 5, minat: 0.9, stok: 48, umur: 340, kedaluwarsa: "panjang" },
  { nama: "Teh Botol 350 ml", jual: 5000, beli: 4000, supplier: 5, batas: 5, minat: 0.75, stok: 18, umur: 300, kedaluwarsa: "cepat" },
  { nama: "Coca Cola 425 ml", jual: 6000, beli: 5000, supplier: 5, batas: 3, minat: 0.5, stok: 16, umur: 280 },
  { nama: "Fanta 425 ml", jual: 6000, beli: 5000, supplier: 5, batas: 3, minat: 0.35, stok: 10, umur: 260 },
  { nama: "Sprite 425 ml", jual: 6000, beli: 5000, supplier: 5, batas: 3, minat: 0.25, stok: 0, umur: 250 },
  { nama: "Pocari Sweat 500 ml", jual: 9000, beli: 7500, supplier: 2, batas: 3, minat: 0, stok: 2, umur: 240 },
  { nama: "Roti Abon", jual: 5000, beli: 4000, supplier: 3, batas: 3, minat: 0.4, stok: 2, umur: 150, kedaluwarsa: "lewat" },
  { nama: "Kopi Kenangan Botol", jual: 10000, beli: 8000, supplier: 5, batas: 3, minat: 0.3, stok: 6, umur: 4 },
  { nama: "Pop Mie Cup", jual: 6000, beli: 5000, supplier: 5, batas: 3, minat: 0.3, stok: 12, umur: 9 },
];

function duaAngka(angka) {
  return String(angka).padStart(2, "0");
}

function tanggalWIT(nilai = new Date()) {
  const geser = new Date(nilai.getTime() + OFFSET_WIT);
  return `${geser.getUTCFullYear()}-${duaAngka(geser.getUTCMonth() + 1)}-${duaAngka(
    geser.getUTCDate()
  )}`;
}

function geserTanggal(iso, jumlahHari) {
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari + jumlahHari));
  return tanggal.toISOString().slice(0, 10);
}

/** Waktu ISO UTC dari tanggal dan jam WIT (UTC+9). */
function waktuWIT(iso, jam, menit) {
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  return new Date(
    Date.UTC(tahun, bulan - 1, hari, jam - 9, menit, 0)
  ).toISOString();
}

function hariMinggu(iso) {
  const [tahun, bulan, hari] = iso.split("-").map(Number);
  return new Date(Date.UTC(tahun, bulan - 1, hari)).getUTCDay();
}

/** Pembangkit angka acak berbenih agar isi demo stabil dalam satu hari. */
function buatAcak(benih) {
  let nilai = benih >>> 0;
  return function acak() {
    nilai += 0x6d2b79f5;
    let hasil = nilai;
    hasil = Math.imul(hasil ^ (hasil >>> 15), hasil | 1);
    hasil ^= hasil + Math.imul(hasil ^ (hasil >>> 7), hasil | 61);
    return ((hasil ^ (hasil >>> 14)) >>> 0) / 4294967296;
  };
}

function benihDari(teks) {
  let benih = 2166136261;
  for (let i = 0; i < teks.length; i += 1) {
    benih ^= teks.charCodeAt(i);
    benih = Math.imul(benih, 16777619);
  }
  return benih >>> 0;
}

function ambil(acak, daftar) {
  return daftar[Math.floor(acak() * daftar.length)];
}

function acakAntara(acak, min, maks) {
  return min + Math.floor(acak() * (maks - min + 1));
}

/** Membagi sisa stok ke satu atau dua stok masuk. */
function bagiStok(acak, stok, kedaluwarsa) {
  if (stok === 0) {
    return [{ sisa: 0, jumlah: acakAntara(acak, 8, 24), tanggal: null }];
  }

  const duaBatch = stok > 20 && acak() < 0.45;
  if (!duaBatch) {
    return [{ sisa: stok, jumlah: stok + acakAntara(acak, 0, 12), tanggal: null }];
  }

  const sisaPertama = Math.max(1, Math.round(stok * (0.3 + acak() * 0.3)));
  return [
    { sisa: sisaPertama, jumlah: sisaPertama + acakAntara(acak, 0, 10), tanggal: null },
    { sisa: stok - sisaPertama, jumlah: stok - sisaPertama + acakAntara(acak, 0, 14), tanggal: null },
  ];
}

export function tanggalHariIniWIT() {
  return tanggalWIT();
}

/** Membuat seluruh tabel contoh dalam bentuk array objek. */
export function buatDataDemo() {
  const hariIni = tanggalHariIniWIT();
  const acak = buatAcak(benihDari(`kios-aulia-za-${hariIni}`));

  const supplier = SUPPLIER.map((item) => ({ ...item, no_wa: null }));
  const barang = [];
  const barangSupplier = [];
  const restok = [];
  const transaksi = [];
  const transaksiItem = [];
  const stokKeluar = [];
  const koreksiStok = [];

  let nomorRestok = 0;

  KATALOG.forEach((item, indeks) => {
    const idBarang = `brg-${duaAngka(indeks + 1)}`;
    const dibuatPada = waktuWIT(geserTanggal(hariIni, -item.umur), 8, 30);

    barang.push({
      id: idBarang,
      nama: item.nama,
      harga_jual: item.jual,
      stok: 0,
      aktif: true,
      kunci_pesan_ulang: false,
      batas_menipis: item.batas,
      dibuat_pada: dibuatPada,
      _hargaBeli: item.beli,
      _supplier: item.supplier,
      _minat: item.minat,
      _umur: item.umur,
    });

    const idSupplier = SUPPLIER[item.supplier - 1].id;
    barangSupplier.push({
      barang_id: idBarang,
      supplier_id: idSupplier,
      is_utama: true,
    });

    const potongan = bagiStok(acak, item.stok, item.kedaluwarsa);
    const waktuMasuk = geserTanggal(hariIni, -acakAntara(acak, 12, 45));

    potongan.forEach((bagian, urutanBagian) => {
      nomorRestok += 1;
      let tanggal = null;

      if (urutanBagian === 0 && item.kedaluwarsa === "lewat") {
        tanggal = geserTanggal(hariIni, -acakAntara(acak, 2, 14));
      } else if (urutanBagian === 0 && item.kedaluwarsa === "cepat") {
        tanggal = geserTanggal(hariIni, acakAntara(acak, 2, 13));
      } else if (urutanBagian === 0 && item.kedaluwarsa === "panjang") {
        tanggal = geserTanggal(hariIni, acakAntara(acak, 100, 220));
      } else if (urutanBagian === 1 && item.kedaluwarsa === "panjang") {
        tanggal = geserTanggal(hariIni, acakAntara(acak, 60, 120));
      }

      restok.push({
        id: `rst-${nomorRestok}`,
        barang_id: idBarang,
        supplier_id: urutanBagian === 0 ? idSupplier : null,
        jenis: urutanBagian === 0 ? "stok_awal" : "restok",
        jumlah: Math.max(bagian.jumlah, bagian.sisa, 1),
        sisa: bagian.sisa,
        harga_beli: item.beli,
        harga_beli_perkiraan: false,
        tanggal_kedaluwarsa: tanggal,
        waktu: waktuWIT(
          geserTanggal(waktuMasuk, -urutanBagian * acakAntara(acak, 3, 9)),
          9 + urutanBagian,
          15
        ),
        id_operasi: null,
      });
    });
  });

  // Stok barang = jumlah sisa stok masuk, sama seperti fungsi database asli.
  for (const item of barang) {
    item.stok = restok
      .filter((batch) => batch.barang_id === item.id)
      .reduce((jumlah, batch) => jumlah + batch.sisa, 0);
  }

  const barangAktif = barang.filter((item) => item._minat > 0);

  function pilihBarang(acakLokal) {
    const total = barangAktif.reduce((jumlah, item) => jumlah + item._minat, 0);
    let sasaran = acakLokal() * total;
    for (const item of barangAktif) {
      sasaran -= item._minat;
      if (sasaran <= 0) return item;
    }
    return barangAktif[barangAktif.length - 1];
  }

  const sekarang = Date.now();

  for (let selisihHari = HARI_RIWAYAT; selisihHari >= 0; selisihHari -= 1) {
    const tanggal = geserTanggal(hariIni, -selisihHari);
    const akhirPekan = [0, 6].includes(hariMinggu(tanggal));
    let jumlahTransaksi = acakAntara(acak, 3, 7) + (akhirPekan ? 2 : 0);
    if (selisihHari === 0) jumlahTransaksi = 5;

    for (let urutan = 0; urutan < jumlahTransaksi; urutan += 1) {
      let waktu;
      if (selisihHari === 0) {
        const batasAwal = new Date(`${tanggal}T00:00:00+09:00`).getTime() + 20 * 60 * 1000;
        waktu = new Date(
          Math.max(batasAwal, sekarang - acakAntara(acak, 20, 420) * 60 * 1000)
        ).toISOString();
      } else {
        waktu = waktuWIT(tanggal, acakAntara(acak, 7, 20), acakAntara(acak, 0, 59));
      }

      const dipilih = new Set();
      const jumlahBaris = acakAntara(acak, 1, 3);
      const baris = [];

      for (let ke = 0; ke < jumlahBaris; ke += 1) {
        const item = pilihBarang(acak);
        if (!item || dipilih.has(item.id)) continue;
        if (item._umur < selisihHari) continue;
        dipilih.add(item.id);

        let jumlah = 1;
        if (item.nama.startsWith("Telur")) jumlah = acakAntara(acak, 2, 6);
        else if (acak() < 0.35) jumlah = 2;
        else if (acak() < 0.12) jumlah = 3;

        const batch = restok.find((calon) => calon.barang_id === item.id);
        baris.push({
          barang_id: item.id,
          nama_barang: item.nama,
          restok_id: batch ? batch.id : null,
          jumlah,
          harga_jual: item.harga_jual,
          harga_beli: batch ? batch.harga_beli : item._hargaBeli,
        });
      }

      if (baris.length === 0) continue;

      const total = baris.reduce((jumlah, item) => jumlah + item.harga_jual * item.jumlah, 0);
      const pembulatan = total <= 25000 ? 5000 : total <= 100000 ? 10000 : 20000;
      const dibayar = Math.ceil((total + acakAntara(acak, 0, 2) * 1000) / pembulatan) * pembulatan;

      const trx = {
        id: `trx-${tanggal}-${urutan}`,
        nomor: 0,
        waktu,
        total,
        dibayar,
        kembalian: dibayar - total,
        status: "selesai",
        dibatalkan_pada: null,
        alasan_batal: null,
      };
      transaksi.push(trx);

      for (const item of baris) {
        transaksiItem.push({
          id: `itm-${transaksiItem.length + 1}`,
          transaksi_id: trx.id,
          barang_id: item.barang_id,
          nama_barang: item.nama_barang,
          restok_id: item.restok_id,
          jumlah: item.jumlah,
          harga_jual: item.harga_jual,
          harga_beli: item.harga_beli,
        });
      }
    }
  }

  transaksi.sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
  transaksi.forEach((item, indeks) => {
    item.nomor = 1001 + indeks;
  });

  const hariIniTrx = transaksi.filter(
    (item) => tanggalWIT(new Date(item.waktu)) === hariIni
  );
  if (hariIniTrx.length > 1) {
    const dibatalkan = hariIniTrx[0];
    dibatalkan.status = "dibatalkan";
    dibatalkan.dibatalkan_pada = new Date(
      new Date(dibatalkan.waktu).getTime() + 25 * 60 * 1000
    ).toISOString();
    dibatalkan.alasan_batal = "Salah input";
  }

  // Pemakaian pribadi: mengurangi stok, tidak masuk penjualan.
  const contohPribadi = ["Beras Ramos 5 kg", "Mie Instan Goreng", "Aqua 600 ml", "Gula Pasir 1 kg", "Telur Ayam"];
  contohPribadi.forEach((nama, indeks) => {
    const item = barang.find((calon) => calon.nama === nama);
    const batch = restok.find((calon) => calon.barang_id === item?.id);
    if (!item || !batch) return;

    const jumlah = nama === "Telur Ayam" ? 3 : 1;
    // Satu pemakaian selalu hari ini agar kartu "Pemakaian pribadi hari ini" terisi.
    const selisihHari = indeks === 0 ? 0 : acakAntara(acak, 1, 9);
    const waktu =
      selisihHari === 0
        ? new Date(
            Math.max(
              new Date(`${hariIni}T00:00:00+09:00`).getTime() + 20 * 60 * 1000,
              sekarang - acakAntara(acak, 20, 120) * 60 * 1000
            )
          ).toISOString()
        : waktuWIT(
            geserTanggal(hariIni, -selisihHari),
            acakAntara(acak, 12, 18),
            acakAntara(acak, 0, 59)
          );

    stokKeluar.push({
      id: `skl-${indeks + 1}`,
      barang_id: item.id,
      jenis: "pribadi",
      jumlah,
      harga_beli: item._hargaBeli,
      restok_id: batch.id,
      waktu,
      catatan: null,
      id_operasi: null,
    });
  });

  const data = {
    supplier,
    barang,
    barang_supplier: barangSupplier,
    restok,
    transaksi,
    transaksi_item: transaksiItem,
    stok_keluar: stokKeluar,
    koreksi_stok: koreksiStok,
    pengaturan: [
      { kunci: "hari_kedaluwarsa", nilai: "14" },
      { kunci: "batas_a", nilai: "80" },
      { kunci: "batas_b", nilai: "95" },
      { kunci: "hari_barang_baru", nilai: "14" },
    ],
  };

  for (const item of data.barang) {
    delete item._hargaBeli;
    delete item._supplier;
    delete item._minat;
    delete item._umur;
  }

  return data;
}
