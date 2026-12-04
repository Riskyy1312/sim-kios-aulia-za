/**
 * Uji cepat mesin data demo tanpa peramban.
 * Jalankan: node scripts/uji-demo.mjs
 */

const penyimpanan = new Map();

globalThis.window = {
  localStorage: {
    getItem: (kunci) => (penyimpanan.has(kunci) ? penyimpanan.get(kunci) : null),
    setItem: (kunci, nilai) => penyimpanan.set(kunci, String(nilai)),
    removeItem: (kunci) => penyimpanan.delete(kunci),
  },
};

const { klienDemo, mulaiUlangDemo } = await import("../js/demo-db.js");

let gagal = 0;

function uji(nama, kondisi) {
  if (kondisi) {
    console.log(`  ok  ${nama}`);
  } else {
    gagal += 1;
    console.error(`GAGAL ${nama}`);
  }
}

function sama(nama, a, b) {
  uji(`${nama} (${JSON.stringify(a)} = ${JSON.stringify(b)})`, a === b);
}

/** Meniru pembungkus jalankan() di js/db.js. */
async function ambil(kueri) {
  const hasil = await kueri;
  if (hasil?.error) throw hasil.error;
  return hasil?.data ?? null;
}

function baca(tabel) {
  return {
    pilih: (kolom) => ambil(klienDemo.from(tabel).select(kolom)),
    kueri: () => ambil(klienDemo.from(tabel).select("*")),
  };
}

const KOLOM_BARANG =
  "id,nama,harga_jual,stok,aktif,batas_menipis,kunci_pesan_ulang,dibuat_pada," +
  "barang_supplier(is_utama,supplier:supplier_id(id,nama))";

console.log("Pembacaan data");
const barang = await ambil(
  klienDemo
    .from("barang")
    .select(KOLOM_BARANG)
    .order("nama", { ascending: true })
    .order("id", { ascending: true })
);

uji("barang termuat", Array.isArray(barang) && barang.length === 30);
uji(
  "relasi supplier tertanam",
  barang.every(
    (item) =>
      Array.isArray(item.barang_supplier) &&
      item.barang_supplier.length >= 1 &&
      item.barang_supplier[0].supplier?.nama
  )
);

const pengaturan = await ambil(klienDemo.from("pengaturan").select("kunci,nilai"));
sama("jumlah pengaturan", pengaturan.length, 4);

const restok = await ambil(
  klienDemo
    .from("restok")
    .select("id,barang_id,tanggal_kedaluwarsa,sisa,waktu")
    .gt("sisa", 0)
    .not("tanggal_kedaluwarsa", "is", null)
);

uji("stok masuk bertanggal ada", restok.length > 0);

const transaksi = await ambil(
  klienDemo
    .from("transaksi")
    .select(
      "id,nomor,waktu,total,dibayar,kembalian,status,transaksi_item(id,nama_barang,barang_id,jumlah,harga_jual,harga_beli)"
    )
    .order("waktu", { ascending: false })
    .order("nomor", { ascending: false })
    .range(0, 4)
);

sama("riwayat 5 baris", transaksi.length, 5);
uji(
  "item transaksi tertanam",
  transaksi.every(
    (item) => Array.isArray(item.transaksi_item) && item.transaksi_item.length > 0
  )
);
sama(
  "total sama dengan jumlah item",
  transaksi[0].total,
  transaksi[0].transaksi_item.reduce(
    (jumlah, item) => jumlah + item.harga_jual * item.jumlah,
    0
  )
);

const item = await ambil(
  klienDemo
    .from("transaksi_item")
    .select("id,barang_id,jumlah,harga_jual,harga_beli,transaksi!inner(id,status,waktu)")
    .eq("transaksi.status", "selesai")
    .order("id", { ascending: true })
    .limit(3)
);

sama("item penjualan selesai", item.length, 3);
uji(
  "relasi transaksi!inner",
  item.every((baris) => baris.transaksi?.status === "selesai")
);

const pribadi = await ambil(
  klienDemo.from("stok_keluar").select("id,jenis,jumlah,barang:barang_id(nama)").eq("jenis", "pribadi")
);

uji("pemakaian pribadi ada", pribadi.length > 0 && pribadi.every((b) => b.barang?.nama));

console.log("Invarian stok");
async function cekStok(pesan) {
  const semuaBarang = await ambil(klienDemo.from("barang").select("id,stok"));
  const semuaBatch = await ambil(klienDemo.from("restok").select("barang_id,sisa"));
  for (const b of semuaBarang) {
    const total = semuaBatch
      .filter((batch) => batch.barang_id === b.id)
      .reduce((jumlah, batch) => jumlah + batch.sisa, 0);
    if (total !== b.stok) {
      console.error(`  stok ${b.id}: ${b.stok} vs batch ${total}`);
      return false;
    }
  }
  console.log(`  ok  ${pesan}`);
  return true;
}

uji("stok = jumlah sisa batch (awal)", await cekStok("stok awal konsisten"));

console.log("Penjualan");
const target = (
  await ambil(klienDemo.from("barang").select("id,nama,stok,harga_jual").eq("aktif", true))
).find((b) => b.stok >= 5 && b.nama.startsWith("Aqua"));
const stokAwal = target.stok;

const idPenjualan = "uji-penjualan-1";
const hasil = await klienDemo.rpc("simpan_transaksi", {
  p_id: idPenjualan,
  p_items: [{ barang_id: target.id, jumlah: 2 }],
  p_dibayar: 10000,
});
sama("nomor penjualan", typeof hasil.data.nomor, "number");
sama("total penjualan", hasil.data.total, target.harga_jual * 2);
sama("kembalian", hasil.data.kembalian, 10000 - target.harga_jual * 2);

const setelahJual = await ambil(
  klienDemo.from("barang").select("stok").eq("id", target.id).single()
);
sama("stok berkurang", setelahJual.stok, stokAwal - 2);
uji("stok tetap konsisten setelah jual", await cekStok("stok setelah jual"));

const ulang = await klienDemo.rpc("simpan_transaksi", {
  p_id: idPenjualan,
  p_items: [{ barang_id: target.id, jumlah: 2 }],
  p_dibayar: 10000,
});
sama("idempoten", ulang.data.sudah_ada, true);
const stokIdem = await ambil(
  klienDemo.from("barang").select("stok").eq("id", target.id).single()
);
sama("stok tidak dobel", stokIdem.stok, stokAwal - 2);

const kurang = await klienDemo.rpc("simpan_transaksi", {
  p_id: "uji-kurang",
  p_items: [{ barang_id: target.id, jumlah: 1 }],
  p_dibayar: 1000,
});
uji("uang kurang ditolak", Boolean(kurang.error));
const stokGagal = await ambil(
  klienDemo.from("barang").select("stok").eq("id", target.id).single()
);
sama("stok tidak berubah saat gagal", stokGagal.stok, stokAwal - 2);

console.log("Pembatalan");
const batal = await klienDemo.rpc("batalkan_transaksi", {
  p_id: idPenjualan,
  p_alasan: null,
});
uji("batalkan berhasil", batal.data.berhasil === true);
const stokBatal = await ambil(
  klienDemo.from("barang").select("stok").eq("id", target.id).single()
);
sama("stok kembali", stokBatal.stok, stokAwal);
const trxBatal = await ambil(
  klienDemo.from("transaksi").select("status").eq("id", idPenjualan).single()
);
sama("status dibatalkan", trxBatal.status, "dibatalkan");

console.log("Stok masuk, koreksi, pemakaian, kedaluwarsa");
const restokBaru = await klienDemo.rpc("catat_restok", {
  p_barang_id: target.id,
  p_jumlah: 12,
  p_harga_beli: 3000,
  p_supplier_id: null,
  p_tanggal_kedaluwarsa: null,
  p_jenis: "restok",
  p_id: "uji-restok-1",
});
sama("stok setelah restok", restokBaru.data.stok, stokAwal + 12);

const koreksi = await klienDemo.rpc("koreksi_stok", {
  p_barang_id: target.id,
  p_stok_sesudah: stokAwal + 10,
});
sama("selisih koreksi", koreksi.data.selisih, -2);
uji("stok konsisten setelah koreksi", await cekStok("stok setelah koreksi"));

const keluar = await klienDemo.rpc("catat_stok_keluar", {
  p_barang_id: target.id,
  p_jenis: "pribadi",
  p_jumlah: 1,
  p_catatan: null,
  p_id: "uji-pribadi-1",
});
uji("pemakaian tersimpan", keluar.data.berhasil === true);
const stokPribadi = await ambil(
  klienDemo.from("barang").select("stok").eq("id", target.id).single()
);
sama("stok setelah pemakaian", stokPribadi.stok, stokAwal + 9);

const hariIniWIT = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const lewat = await ambil(
  klienDemo
    .from("restok")
    .select("id,barang_id,sisa,tanggal_kedaluwarsa")
    .gt("sisa", 0)
    .not("tanggal_kedaluwarsa", "is", null)
    .lt("tanggal_kedaluwarsa", hariIniWIT)
    .order("tanggal_kedaluwarsa", { ascending: true })
);

uji("ada stok kedaluwarsa", lewat.length > 0);
if (lewat.length > 0) {
  const barangLewat = await ambil(
    klienDemo.from("barang").select("stok").eq("id", lewat[0].barang_id).single()
  );
  const buang = await klienDemo.rpc("buang_kedaluwarsa", {
    p_restok_id: lewat[0].id,
  });
  uji("buang kedaluwarsa", buang.data.berhasil === true);
  const setelahBuang = await ambil(
    klienDemo.from("barang").select("stok").eq("id", lewat[0].barang_id).single()
  );
  sama(
    "stok berkurang sebanyak sisa",
    setelahBuang.stok,
    barangLewat.stok - lewat[0].sisa
  );
}

uji("stok konsisten setelah semua aksi", await cekStok("stok akhir konsisten"));

console.log("Tulis langsung (barang, supplier, pengaturan)");
const supplierBaru = await ambil(
  klienDemo.from("supplier").insert({ nama: "Supplier Uji" }).select("id,nama").single()
);
uji("tambah supplier", supplierBaru.nama === "Supplier Uji");
const supplierKembar = await klienDemo
  .from("supplier")
  .insert({ nama: "Supplier Uji" })
  .select("id")
  .single();
sama("supplier kembar ditolak", supplierKembar.error?.code, "23505");

const barangBaru = await ambil(
  klienDemo
    .from("barang")
    .insert({ nama: "Barang Uji", harga_jual: 5000, batas_menipis: 3 })
    .select("id,stok,aktif")
    .single()
);
sama("stok awal barang baru", barangBaru.stok, 0);
sama("barang baru aktif", barangBaru.aktif, true);
const barangKembar = await klienDemo
  .from("barang")
  .insert({ nama: "barang uji", harga_jual: 5000, batas_menipis: 3 })
  .select("id")
  .single();
sama("barang kembar ditolak", barangKembar.error?.code, "23505");

const atur = await ambil(
  klienDemo.from("pengaturan").update({ nilai: "30" }).eq("kunci", "hari_kedaluwarsa").select("kunci")
);
sama("pengaturan diperbarui", atur.length, 1);
const aturBaca = await ambil(
  klienDemo.from("pengaturan").select("nilai").eq("kunci", "hari_kedaluwarsa").single()
);
sama("nilai pengaturan tersimpan", aturBaca.nilai, "30");

console.log("Mulai ulang demo");
mulaiUlangDemo();
const barangLagi = await ambil(
  klienDemo.from("barang").select("id").eq("id", target.id).single()
);
uji("data contoh dibuat ulang", Boolean(barangLagi.id));

if (gagal > 0) {
  console.error(`\n${gagal} uji gagal.`);
  process.exit(1);
}

console.log("\nSemua uji lulus.");
