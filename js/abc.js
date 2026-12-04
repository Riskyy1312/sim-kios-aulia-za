import {
  badgeStatus,
  chipFilter,
  el,
  kartu,
  keadaanGalat,
  keadaanKosong,
  kepalaHalaman,
  rupiah,
  sembunyikanWadah,
  skeletonDaftar,
  skeletonTabel,
  tabel,
  tombol,
  tutupDialogAnimasi,
} from "./komponen.js";
import {
  hitungPeriode,
  muatBarang,
  muatItemPenjualan,
  muatPengaturan,
  selisihHari,
  tanggalWIT,
} from "./data.js";
import { jalankan } from "./db.js";
import { ikon } from "./ikon.js";

const PILIHAN_PERIODE = [
  { id: "7", label: "7 hari" },
  { id: "30", label: "30 hari" },
  { id: "90", label: "90 hari" },
  { id: "rentang", label: "Rentang tanggal" },
];

// Pengaman data cukup: analisis baru dijalankan bila minimal 5 barang sudah
// memenuhi syarat umur dan periode terpilih memiliki penjualan selesai.
// Ubah nilai ini bila kebutuhan data berubah.
const MIN_BARANG_SIAP_ANALISIS = 5;

let urutanId = 0;
function idBaru(awalan) {
  urutanId += 1;
  return `${awalan}-${urutanId}`;
}

function umurBarangHari(dibuatPada) {
  if (!dibuatPada) return null;
  const tanggalDibuat = tanggalWIT(new Date(dibuatPada));
  return -selisihHari(tanggalDibuat);
}

function badgeKelompok(kategori) {
  if (kategori === "A") return badgeStatus("Laku", "sukses");
  if (kategori === "B") return badgeStatus("Kurang laku", "peringatan");
  return badgeStatus("Nggak laku", "bahaya");
}

/**
 * Kontribusi untung per barang dari item penjualan selesai. Barang yang
 * berumur kurang dari hari_barang_baru tidak ikut dihitung maupun ditampilkan.
 * Barang lain yang tanpa penjualan tetap masuk tabel dan otomatis menjadi C.
 */
function hitungAnalisis(barang, items, pengaturan) {
  const penjualan = new Map();

  for (const item of items) {
    if (!item.barang_id) continue;
    const data = penjualan.get(item.barang_id) || { untung: 0, terjual: 0 };
    data.untung +=
      (Number(item.harga_jual) - Number(item.harga_beli)) * Number(item.jumlah);
    data.terjual += Number(item.jumlah);
    penjualan.set(item.barang_id, data);
  }

  const baris = barang
    .filter((item) => {
      const umur = umurBarangHari(item.dibuat_pada);
      // Umur tidak diketahui tetap dianalisis; yang jelas masih baru dilewati.
      return umur === null || umur >= pengaturan.hariBarangBaru;
    })
    .map((item) => {
      const data = penjualan.get(item.id) || { untung: 0, terjual: 0 };

      return {
        id: item.id,
        nama: item.nama,
        untung: data.untung,
        terjual: data.terjual,
        stok: Number(item.stok) || 0,
        terkunci: Boolean(item.kunci_pesan_ulang),
        kategori: "C",
        persen: 0,
        kumulatif: 0,
      };
    });

  baris.sort((a, b) => b.untung - a.untung || a.nama.localeCompare(b.nama, "id"));

  const totalUntung = baris.reduce((jumlah, item) => jumlah + item.untung, 0);
  let kumulatif = 0;

  for (const item of baris) {
    item.persen = totalUntung > 0 ? (item.untung / totalUntung) * 100 : 0;
    // Kategori memakai persen kumulatif SEBELUM barang ini ditambahkan.
    const kumulatifSebelum = kumulatif;
    let kategori = "C";
    if (totalUntung > 0 && item.untung > 0) {
      if (kumulatifSebelum < pengaturan.batasA) kategori = "A";
      else if (kumulatifSebelum < pengaturan.batasB) kategori = "B";
    }
    item.kategori = kategori;

    kumulatif += item.persen;
    item.kumulatif = kumulatif;
  }

  return baris;
}

function buatHalamanAbc() {
  const hariIni = tanggalWIT();
  const state = {
    periode: "30",
    mulaiRentang: hariIni,
    selesaiRentang: hariIni,
    memuat: true,
    items: [],
    baris: [],
    jumlahAktif: 0,
  };

  let waktuPesan = null;
  let nomorPermintaan = 0;

  const fragmen = document.createDocumentFragment();
  const kepala = kepalaHalaman(
    "Analisis ABC",
    "Mengelompokkan barang yang laku, kurang laku, dan nggak laku."
  );
  const isi = el("div", { kelas: "isi-halaman" });
  const pesanWadah = el("div", { kelas: "pesan-wadah" });
  const periodeWadah = el("div");
  const analisisWadah = el("div", { kelas: "tumpuk" });
  isi.append(pesanWadah, periodeWadah, analisisWadah);
  fragmen.append(kepala, isi);

  function bersihkanPesan() {
    window.clearTimeout(waktuPesan);
    pesanWadah.replaceChildren();
  }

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

  function tampilkanGalat(teks) {
    window.clearTimeout(waktuPesan);
    pesanWadah.replaceChildren(
      el(
        "div",
        { kelas: "catatan catatan-peringatan", atribut: { role: "alert" } },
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
    const pilihan = PILIHAN_PERIODE.map((item) => {
      const chip = chipFilter(item.label, item.id === state.periode);
      chip.addEventListener("click", () => {
        if (state.memuat) return;
        state.periode = item.id;
        if (item.id === "rentang") {
          gambarPeriode();
        } else {
          void muatAnalisis();
        }
      });
      return chip;
    });

    const wadahRentang = el("div");
    if (state.periode === "rentang") {
      const mulaiId = idBaru("abc-mulai");
      const selesaiId = idBaru("abc-selesai");
      const mulai = el("input", {
        kelas: "input",
        atribut: {
          id: mulaiId,
          type: "date",
          value: state.mulaiRentang,
          max: hariIni,
        },
      });
      const selesai = el("input", {
        kelas: "input",
        atribut: {
          id: selesaiId,
          type: "date",
          value: state.selesaiRentang,
          max: hariIni,
        },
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
          tampilkanGalat("Isi tanggal mulai dan tanggal selesai.");
          return;
        }
        state.mulaiRentang = mulai.value;
        state.selesaiRentang = selesai.value;
        void muatAnalisis();
      });

      wadahRentang.append(
        el(
          "div",
          { kelas: "tumpuk rentang-periode" },
          el(
            "div",
            { kelas: "bidang-ganda" },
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
            )
          ),
          el("div", { kelas: "toolbar-aksi" }, terapkan)
        )
      );
    }

    return kartu(
      { judul: "Periode analisis" },
      el("div", { kelas: "filter-baris" }, ...pilihan),
      wadahRentang
    );
  }

  function gambarPeriode() {
    periodeWadah.replaceChildren(buatKartuPeriode());
  }

  function kartuRekomendasi() {
    const nggakLaku = state.baris.filter((item) => item.kategori === "C");
    const belumTerkunci = nggakLaku.filter((item) => !item.terkunci);

    const penutup = "Keputusan akhir ada pada pemilik.";
    let teks;
    if (nggakLaku.length === 0) {
      teks = `Belum ada barang Nggak laku pada periode ini. ${penutup}`;
    } else if (belumTerkunci.length === 0) {
      teks = `Semua ${nggakLaku.length} barang Nggak laku sudah tidak dipesan lagi. ${penutup}`;
    } else {
      teks = `${nggakLaku.length} barang Nggak laku. Pertimbangkan diskon atau bundling dengan barang laku. ${penutup}`;
    }

    const aksi = tombol("Jangan pesan lagi semua barang Nggak laku", {
      jenis: "gelap",
      ikonNama: "kunci",
      lebar: true,
      atribut: { type: "button" },
    });
    aksi.replaceChildren(
      ikon("kunci", 18),
      el("span", {
        kelas: "desktop-saja",
        teks: "Jangan pesan lagi semua barang Nggak laku",
      }),
      el("span", {
        kelas: "mobile-saja",
        teks: "Jangan pesan semua barang",
      })
    );
    aksi.disabled = belumTerkunci.length === 0;
    aksi.addEventListener("click", () => {
      if (!belumTerkunci.length) return;
      bukaKonfirmasiKunciSemua(belumTerkunci);
    });

    return el(
      "section",
      { kelas: "kartu-gelap kartu-abc-rekomendasi" },
      el("p", { kelas: "kartu-gelap-label", teks: "Rekomendasi" }),
      el("p", { kelas: "kartu-gelap-teks", teks }),
      aksi
    );
  }

  function aksiKunci(item) {
    if (item.kategori !== "C") {
      return el("span", { kelas: "teks-muted teks-kecil", teks: "—" });
    }

    const aksi = tombol(
      item.terkunci ? "Boleh dipesan lagi" : "Jangan dipesan lagi",
      {
        jenis: "sekunder",
        ikonNama: item.terkunci ? "buka-kunci" : "kunci",
        kecil: true,
        atribut: {
          type: "button",
          "aria-label": `${
            item.terkunci ? "Boleh dipesan lagi" : "Jangan dipesan lagi"
          }: ${item.nama}`,
        },
      }
    );

    aksi.addEventListener("click", async () => {
      if (aksi.disabled) return;
      aksi.disabled = true;
      try {
        await jalankan(
          (klien) =>
            klien
              .from("barang")
              .update({ kunci_pesan_ulang: !item.terkunci })
              .eq("id", item.id),
          "menyimpan status pesan"
        );
        item.terkunci = !item.terkunci;
        renderAnalisis();
        tampilkanPesan(
          item.terkunci
            ? `${item.nama} tidak akan dipesan lagi.`
            : `${item.nama} boleh dipesan lagi.`
        );
      } catch (galat) {
        aksi.disabled = false;
        tampilkanGalat(galat.message);
      }
    });

    return aksi;
  }

  function tabelAnalisis() {
    const baris = state.baris.map((item) => {
      const nama = el(
        "div",
        {},
        el("span", { kelas: "tabel-nama", teks: item.nama })
      );

      return [
        { isi: nama, label: "Barang" },
        { isi: rupiah(item.untung), label: "Untung", kelas: "kanan" },
        { isi: badgeKelompok(item.kategori), label: "Kategori" },
        {
          isi: item.stok === 0 ? "Habis" : String(item.stok),
          label: "Stok",
          kelas: "kanan",
        },
        {
          isi: el("div", { kelas: "sel-aksi" }, aksiKunci(item)),
          label: "Aksi",
          kelas: item.kategori === "C" ? "" : "aksi-kosong",
        },
      ];
    });

    return tabel({
      kelas: "tabel-abc",
      kepala: [
        "Barang",
        { teks: "Untung", kelas: "kanan" },
        "Kategori",
        { teks: "Stok", kelas: "kanan" },
        "Aksi",
      ],
      baris,
    });
  }

  function kartuTabel() {
    return kartu(
      { judul: "Kontribusi untung per barang" },
      tabelAnalisis()
    );
  }

  function bukaKonfirmasiKunciSemua(daftar) {
    if (!daftar.length) return;

    const judulId = idBaru("judul-kunci-abc");
    const dialog = el("dialog", { kelas: "dialog" });
    const pembungkus = el("div", { kelas: "dialog-form" });
    const tutup = el("button", {
      kelas: "dialog-tutup",
      teks: "×",
      atribut: { type: "button", "aria-label": "Tutup" },
    });
    const batal = tombol("Batal", {
      jenis: "sekunder",
      atribut: { type: "button" },
    });
    const simpan = tombol("Ya, jangan pesan lagi", {
      jenis: "bahaya",
      ikonNama: "kunci",
      atribut: { type: "button" },
    });
    const galatWadah = el("div");

    function tutupDialog() {
      tutupDialogAnimasi(dialog);
    }

    async function simpanSemua() {
      if (simpan.disabled) return;
      simpan.disabled = true;
      galatWadah.replaceChildren();
      try {
        await jalankan(
          (klien) =>
            klien
              .from("barang")
              .update({ kunci_pesan_ulang: true })
              .in(
                "id",
                daftar.map((item) => item.id)
              ),
          "menyimpan status pesan"
        );
        for (const item of daftar) item.terkunci = true;
        tutupDialog();
        renderAnalisis();
        tampilkanPesan(
          `${daftar.length} barang tidak akan dipesan lagi.`
        );
      } catch (galat) {
        simpan.disabled = false;
        galatWadah.replaceChildren(
          keadaanGalat({
            judul: "Status belum tersimpan",
            pesan: galat.message,
            onCobaLagi: simpanSemua,
          })
        );
      }
    }

    tutup.addEventListener("click", tutupDialog);
    batal.addEventListener("click", tutupDialog);
    simpan.addEventListener("click", simpanSemua);
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      tutupDialog();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) tutupDialog();
    });

    pembungkus.append(
      el(
        "div",
        { kelas: "dialog-kepala" },
        el(
          "div",
          {},
          el("h2", {
            kelas: "dialog-judul",
            teks: "Jangan pesan lagi semua barang Nggak laku?",
            atribut: { id: judulId },
          }),
          el("p", {
            kelas: "dialog-subjudul",
            teks: `${daftar.length} barang akan keluar dari daftar belanja sampai dibuka kembali.`,
          })
        ),
        tutup
      ),
      el("div", { kelas: "dialog-isi" }, galatWadah),
      el(
        "div",
        { kelas: "dialog-aksi" },
        batal,
        simpan
      )
    );
    dialog.append(pembungkus);
    dialog.setAttribute("aria-labelledby", judulId);
    isi.append(dialog);
    dialog.showModal();
  }

  function kartuBelumCukup(siap) {
    return el(
      "section",
      { kelas: "kartu-gelap kartu-abc-rekomendasi" },
      el("p", { kelas: "kartu-gelap-label", teks: "Rekomendasi" }),
      el("p", {
        kelas: "kartu-gelap-teks",
        teks: "Data belum cukup untuk analisis.",
      }),
      el("p", {
        kelas: "kartu-gelap-teks",
        teks: `Baru ${siap} dari ${MIN_BARANG_SIAP_ANALISIS} barang yang siap dianalisis.`,
      })
    );
  }

  function renderAnalisis() {
    if (state.memuat) return;

    if (state.jumlahAktif === 0) {
      analisisWadah.replaceChildren(
        kartu(
          { judul: "Analisis ABC" },
          keadaanKosong({
            ikonNama: "stok",
            judul: "Belum ada barang aktif",
            pesan:
              "Tambahkan barang di Stok Barang agar kontribusi untung bisa dihitung.",
            aksi: {
              label: "Buka Stok Barang",
              ikonNama: "stok",
              onKlik: () => {
                window.location.hash = "#/stok";
              },
            },
          })
        )
      );
      return;
    }

    if (state.items.length === 0) {
      analisisWadah.replaceChildren(
        kartu(
          { judul: "Analisis ABC" },
          keadaanKosong({
            ikonNama: "abc",
            judul: "Belum ada penjualan",
            pesan:
              "Analisis ABC membutuhkan data penjualan pada periode ini. Catat penjualan di Kasir terlebih dahulu.",
            aksi: {
              label: "Buka Kasir",
              ikonNama: "kasir",
              onKlik: () => {
                window.location.hash = "#/kasir";
              },
            },
          })
        )
      );
      return;
    }

    // Baris hanya berisi barang yang lolos syarat umur; penjualan selesai
    // pada periode sudah dipastikan oleh pemeriksaan state.items di atas.
    const siap = state.baris.length;
    if (siap < MIN_BARANG_SIAP_ANALISIS) {
      analisisWadah.replaceChildren(kartuBelumCukup(siap));
      return;
    }

    analisisWadah.replaceChildren(kartuRekomendasi(), kartuTabel());
  }

  async function muatAnalisis() {
    const nomor = ++nomorPermintaan;
    state.memuat = true;
    bersihkanPesan();
    gambarPeriode();
    analisisWadah.replaceChildren(
      kartu({}, skeletonDaftar(2)),
      kartu({ judul: "Kontribusi untung per barang" }, skeletonTabel(5, 5))
    );

    try {
      const periode = periodeAktif();
      const [barang, items, pengaturan] = await Promise.all([
        muatBarang({ aktifSaja: true }),
        muatItemPenjualan(periode.mulaiTanggal, periode.selesaiTanggal),
        muatPengaturan(),
      ]);

      if (!isi.isConnected || nomor !== nomorPermintaan) return;

      state.items = items;
      state.jumlahAktif = barang.length;
      state.baris = hitungAnalisis(barang, items, pengaturan);
      state.memuat = false;
      renderAnalisis();
    } catch (galat) {
      if (!isi.isConnected || nomor !== nomorPermintaan) return;
      state.memuat = false;
      gambarPeriode();
      analisisWadah.replaceChildren(
        kartu(
          {},
          keadaanGalat({
            judul: "Analisis belum bisa dimuat",
            pesan: galat.message,
            onCobaLagi: () => muatAnalisis(),
          })
        )
      );
    }
  }

  gambarPeriode();
  analisisWadah.replaceChildren(
    kartu({}, skeletonDaftar(2)),
    kartu({ judul: "Kontribusi untung per barang" }, skeletonTabel(5, 5))
  );

  window.setTimeout(() => {
    if (isi.isConnected) void muatAnalisis();
  }, 0);

  return fragmen;
}

export const abc = {
  rute: "#/abc",
  judul: "Analisis ABC",

  render() {
    return buatHalamanAbc();
  },
};
