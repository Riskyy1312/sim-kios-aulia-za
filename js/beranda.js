import {
  badgeHabis,
  badgeStatus,
  el,
  kartu,
  kartuStatistik,
  keadaanGalat,
  keadaanKosong,
  kepalaHalaman,
  rupiah,
  skeletonDaftar,
  skeletonKartuStatistik,
  skeletonTabel,
  tabel,
  tanggalPendek,
  tautanAksi,
} from "./komponen.js";
import {
  batasHariWIT,
  geserTanggal,
  jamWIT,
  muatBarang,
  muatItemPenjualan,
  muatKedaluwarsa,
  muatPengaturan,
  muatTransaksi,
  selisihHari,
  tanggalWIT,
} from "./data.js";

let instanceAktif = null;

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const aktif = instanceAktif;
    if (aktif?.isi.isConnected) void aktif.muatUlang();
  });
}

function ringkasBarang(items) {
  const nama = [
    ...new Set((items || []).map((item) => item.nama_barang).filter(Boolean)),
  ];

  if (nama.length === 0) return "Tanpa barang";
  if (nama.length <= 2) return nama.join(", ");
  return `${nama.slice(0, 2).join(", ")} +${nama.length - 2} barang`;
}

function kartuMulai() {
  const langkah = [
    {
      judul: "Tambah barang",
      catatan: "Buka Stok Barang lalu tekan Tambah barang.",
    },
    {
      judul: "Isi stok awal dan harga beli",
      catatan: "Masukkan jumlah awal dan harga beli per satuan.",
    },
    {
      judul: "Mulai berjualan",
      catatan: "Buka Kasir untuk mencatat penjualan pertama.",
    },
  ];

  return kartu(
    {
      judul: "Mulai",
      subjudul: "Tiga langkah agar kios siap berjualan.",
    },
    el(
      "div",
      { kelas: "daftar" },
      ...langkah.map((item, indeks) =>
        el(
          "div",
          { kelas: "baris-daftar" },
          el("span", { kelas: "peringkat", teks: String(indeks + 1) }),
          el(
            "div",
            { kelas: "baris-utama" },
            el("p", { kelas: "baris-judul", teks: item.judul }),
            el("p", { kelas: "baris-catatan", teks: item.catatan })
          )
        )
      )
    ),
    el(
      "div",
      { kelas: "toolbar-aksi" },
      el(
        "a",
        {
          kelas: "tombol tombol-utama tombol-lebar-mobile",
          atribut: { href: "#/stok" },
        },
        "Tambah barang"
      ),
      el(
        "a",
        {
          kelas: "tombol tombol-sekunder tombol-lebar-mobile",
          atribut: { href: "#/kasir" },
        },
        "Buka Kasir"
      )
    )
  );
}

function buatHalamanBeranda() {
  const state = {
    memuat: true,
    galat: null,
    barang: [],
    transaksi: [],
    stokRendah: [],
    kedaluwarsa: [],
    penjualanHariIni: 0,
    untungHariIni: 0,
  };

  let sedangMemuat = false;
  let nomorPermintaan = 0;
  let sudahHitungAngka = false;

  const fragmen = document.createDocumentFragment();
  const kepala = kepalaHalaman("Beranda", "Ringkasan kios hari ini.");
  const isi = el("div", { kelas: "isi-halaman" });
  fragmen.append(kepala, isi);

  function tampilkanMemuat() {
    isi.replaceChildren(
      skeletonKartuStatistik(2),
      el(
        "div",
        { kelas: "grid-utama" },
        kartu({ judul: "Penjualan terakhir" }, skeletonTabel(5)),
        kartu({ judul: "Stok hampir habis" }, skeletonDaftar(5))
      )
    );
  }

  function tampilkanGalat(pesan) {
    isi.replaceChildren(
      kartu(
        {},
        keadaanGalat({
          judul: "Beranda belum bisa dimuat",
          pesan,
          onCobaLagi: () => muatData(),
        })
      )
    );
  }

  function kartuStatistikHariIni() {
    const animasi = !sudahHitungAngka;
    sudahHitungAngka = true;

    return el(
      "div",
      { kelas: "grid-statistik grid-statistik-dua" },
      kartuStatistik({
        label: "Penjualan hari ini",
        kelasLabel: "statistik-label-tabel",
        nilai: rupiah(state.penjualanHariIni),
        nilaiAngka: animasi ? state.penjualanHariIni : undefined,
        formatNilai: rupiah,
        ikonNama: "kasir",
      }),
      kartuStatistik({
        label: "Untung hari ini",
        kelasLabel: "statistik-label-tabel",
        nilai: rupiah(state.untungHariIni),
        nilaiAngka: animasi ? state.untungHariIni : undefined,
        formatNilai: rupiah,
        ikonNama: "abc",
      })
    );
  }

  function tautanRiwayat() {
    const tautan = tautanAksi("Lihat semua", "#/kasir", "panah");
    tautan.addEventListener("click", () => {
      try {
        window.sessionStorage.setItem("kasir-tab-awal", "riwayat");
      } catch {
        // Navigasi tetap berjalan bila penyimpanan sesi tidak tersedia.
      }
    });
    return tautan;
  }

  function kartuPenjualanTerakhir() {
    const baris = state.transaksi.map((trx, indeks) => {
      const dibatalkan = trx.status === "dibatalkan";
      const nomor = el(
        "div",
        {},
        el("span", { kelas: "tabel-nama", teks: `No. ${trx.nomor}` }),
        dibatalkan
          ? el(
              "span",
              { kelas: "tabel-sub desktop-saja" },
              badgeStatus("Dibatalkan", "bahaya")
            )
          : null
      );

      const jam = el(
        "div",
        { kelas: "sel-jam" },
        el("span", { teks: jamWIT(trx.waktu) || "—" }),
        dibatalkan
          ? el(
              "span",
              { kelas: "mobile-saja" },
              badgeStatus("Dibatalkan", "bahaya")
            )
          : null
      );

      return {
        kelas: indeks >= 2 ? "baris-beranda-ekstra" : "",
        sel: [
          { isi: nomor, label: "Nomor" },
          {
            isi: el("span", {
              kelas: "tabel-nama",
              teks: ringkasBarang(trx.item),
            }),
            label: "Barang",
          },
          {
            isi: rupiah(Number(trx.total) || 0),
            label: "Total",
            kelas: "kanan",
          },
          { isi: jam, label: "Jam", kelas: "tengah" },
        ],
      };
    });

    const isiKartu =
      baris.length === 0
        ? keadaanKosong({
            ikonNama: "kasir",
            judul: "Belum ada penjualan hari ini",
            pesan: "Penjualan hari ini akan muncul di sini.",
          })
        : tabel({
            kelas: "tabel-penjualan-beranda tabel-beranda",
            kepala: [
              "Nomor",
              "Barang",
              { teks: "Total", kelas: "kanan" },
              { teks: "Jam", kelas: "tengah" },
            ],
            baris,
          });

    return kartu(
      {
        judul: "Penjualan terakhir",
        aksi: tautanRiwayat(),
      },
      isiKartu
    );
  }

  function kartuStokRendah() {
    const isiKartu =
      state.stokRendah.length === 0
        ? keadaanKosong({
            ikonNama: "centang",
            judul: "Stok masih aman",
            pesan: "Belum ada barang yang hampir habis.",
          })
        : el(
            "div",
            { kelas: "daftar" },
            ...state.stokRendah.map((item) =>
              el(
                "div",
                { kelas: "baris-daftar" },
                el(
                  "div",
                  { kelas: "baris-utama" },
                  el("p", { kelas: "baris-judul", teks: item.nama }),
                  el("p", {
                    kelas: "baris-catatan mobile-saja",
                    teks: `Batas ${item.batas_menipis}`,
                  })
                ),
                el(
                  "span",
                  { kelas: "baris-nilai" },
                  item.stok === 0 ? badgeHabis() : `Sisa ${item.stok}`,
                  item.stok === 0
                    ? null
                    : el("span", {
                        kelas: "label-menipis mobile-saja",
                        teks: "Menipis",
                      })
                )
              )
            )
          );

    return kartu(
      {
        judul: "Stok hampir habis",
        kelas: "kartu-peringatan",
        aksi: tautanAksi("Kelola stok", "#/stok", "panah"),
      },
      isiKartu
    );
  }

  function kartuKedaluwarsa() {
    return kartu(
      { judul: "Segera kedaluwarsa" },
      el(
        "div",
        { kelas: "daftar" },
        ...state.kedaluwarsa.map((item) => {
          const sisaHari = selisihHari(item.tanggal_kedaluwarsa);
          const label =
            sisaHari < 0
              ? `Lewat ${Math.abs(sisaHari)} hari`
              : sisaHari === 0
                ? "Hari ini"
                : `${sisaHari} hari lagi`;

          return el(
            "div",
            { kelas: "baris-daftar" },
            el(
              "div",
              { kelas: "baris-utama" },
              el("p", { kelas: "baris-judul", teks: item.nama_barang }),
              el("p", {
                kelas: "baris-catatan",
                teks: `${tanggalPendek(item.tanggal_kedaluwarsa)} · sisa ${item.sisa}`,
              })
            ),
            badgeStatus(label, sisaHari <= 5 ? "bahaya" : "peringatan")
          );
        })
      )
    );
  }

  function gambar() {
    if (state.memuat) {
      tampilkanMemuat();
      return;
    }

    if (state.galat) {
      tampilkanGalat(state.galat);
      return;
    }

    if (state.barang.length === 0) {
      isi.replaceChildren(kartuMulai());
      return;
    }

    const kolomKanan = el("div", { kelas: "tumpuk" }, kartuStokRendah());
    if (state.kedaluwarsa.length > 0) kolomKanan.append(kartuKedaluwarsa());

    isi.replaceChildren(
      kartuStatistikHariIni(),
      el(
        "div",
        { kelas: "grid-utama" },
        el("div", { kelas: "tumpuk" }, kartuPenjualanTerakhir()),
        kolomKanan
      )
    );
  }

  async function muatData() {
    if (sedangMemuat) return;

    sedangMemuat = true;
    const nomor = ++nomorPermintaan;
    state.memuat = true;
    state.galat = null;
    gambar();

    try {
      const hariIni = tanggalWIT();
      const [barang, itemsHariIni, transaksi, pengaturan] = await Promise.all([
        muatBarang({ aktifSaja: true }),
        muatItemPenjualan(hariIni, hariIni),
        muatTransaksi({
          ...batasHariWIT(hariIni),
          batas: 5,
          semuaStatus: true,
        }),
        muatPengaturan(),
      ]);
      const kedaluwarsa = await muatKedaluwarsa(
        geserTanggal(hariIni, pengaturan.hariKedaluwarsa)
      );

      if (!isi.isConnected || nomor !== nomorPermintaan) return;

      const barangAktif = new Set(barang.map((item) => item.id));
      let penjualan = 0;
      let untung = 0;

      for (const item of itemsHariIni) {
        const jumlah = Number(item.jumlah) || 0;
        const hargaJual = Number(item.harga_jual) || 0;
        const hargaBeli = Number(item.harga_beli) || 0;
        penjualan += hargaJual * jumlah;
        untung += (hargaJual - hargaBeli) * jumlah;
      }

      state.barang = barang;
      state.transaksi = transaksi;
      state.kedaluwarsa = kedaluwarsa.filter((item) =>
        barangAktif.has(item.barang_id)
      );
      state.stokRendah = barang
        .filter((item) => item.stok <= item.batas_menipis)
        .sort(
          (a, b) =>
            a.stok - b.stok || a.nama.localeCompare(b.nama, "id")
        )
        .slice(0, 5);
      state.penjualanHariIni = penjualan;
      state.untungHariIni = untung;
      state.memuat = false;
      state.galat = null;
      gambar();
    } catch (galat) {
      if (!isi.isConnected || nomor !== nomorPermintaan) return;
      state.memuat = false;
      state.galat =
        galat.message ||
        "Data Beranda gagal dimuat. Periksa koneksi, lalu coba lagi.";
      gambar();
    } finally {
      sedangMemuat = false;
    }
  }

  instanceAktif = { isi, muatUlang: muatData };
  gambar();

  window.setTimeout(() => {
    if (isi.isConnected) void muatData();
  }, 0);

  return fragmen;
}

export const beranda = {
  rute: "#/beranda",
  judul: "Beranda",

  render() {
    return buatHalamanBeranda();
  },
};
