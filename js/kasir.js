import {
  badgeHabis,
  badgeStatus,
  catatan,
  el,
  keadaanGalat,
  keadaanKosong,
  kartu,
  kepalaHalaman,
  kurangiGerak,
  kolomCari,
  rupiah,
  sembunyikanWadah,
  skeletonDaftar,
  skeletonTabel,
  tabInteraktif,
  tabel,
  tombol,
  tutupDialogAnimasi,
  uuidOperasi,
} from "./komponen.js";
import { ikon } from "./ikon.js";
import { jalankanRpc } from "./db.js";
import {
  batasHariWIT,
  geserTanggal,
  jamWIT,
  muatBarang,
  muatBatchAktif,
  muatPemakaianPribadi,
  muatPengaturan,
  muatTransaksi,
  selisihHari,
  tanggalJamWIT,
  tanggalPanjangWIT,
  tanggalPendekWIT,
  tanggalWIT,
} from "./data.js";

const BATAS_INT = 2147483647;
let urutanId = 0;

function teksStok(jumlah) {
  return jumlah === 0 ? "Habis" : `stok ${jumlah}`;
}

function idBaru(awalan) {
  urutanId += 1;
  return `${awalan}-${urutanId}`;
}

function bacaBilangan(nilai, min = 0, maks = BATAS_INT) {
  const teks = String(nilai ?? "").trim();
  if (!/^\d+$/.test(teks)) return null;
  const angka = Number(teks);
  if (!Number.isSafeInteger(angka) || angka < min || angka > maks) return null;
  return angka;
}

function buatUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const byte = crypto.getRandomValues(new Uint8Array(16));
  byte[6] = (byte[6] & 0x0f) | 0x40;
  byte[8] = (byte[8] & 0x3f) | 0x80;
  const hex = Array.from(byte, (nilai) => nilai.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
    16,
    20
  )}-${hex.slice(20)}`;
}

function ringkasItem(item) {
  const peta = new Map();
  for (const baris of item) {
    peta.set(baris.nama_barang, (peta.get(baris.nama_barang) || 0) + baris.jumlah);
  }
  return Array.from(peta.entries())
    .map(([nama, jumlah]) => `${nama} ×${jumlah}`)
    .join(", ");
}

function totalItem(item) {
  return item.reduce((jumlah, baris) => jumlah + baris.jumlah, 0);
}

function labelKedaluwarsa(iso) {
  const selisih = selisihHari(iso);
  if (selisih === null) return "";
  if (selisih < 0) return `Lewat ${Math.abs(selisih)} hari`;
  if (selisih === 0) return "Kedaluwarsa hari ini";
  return `${selisih} hari lagi`;
}

function buatHalamanKasir() {
  const hariIni = tanggalWIT();
  const state = {
    barang: [],
    batches: new Map(),
    pengaturan: { hariKedaluwarsa: 14 },
    keranjang: [],
    cari: "",
    hasilTerpilih: 0,
    dibayar: "",
    idTransaksi: buatUuid(),
    memuat: true,
    galat: null,
    menyimpan: false,
    pesanSimpan: null,
    konfirmasi: null,
    pesanPenjualan: null,
    riwayat: [],
    riwayatTanggal: hariIni,
    riwayatMemuat: false,
    riwayatGalat: null,
    riwayatOffset: 0,
    riwayatHabis: false,
    pribadiHariIni: [],
    pribadiBarangId: "",
    pribadiJumlah: "1",
    pribadiMenyimpan: false,
  };

  let tabAwal = "penjualan";
  try {
    const tabDiminta = window.sessionStorage.getItem("kasir-tab-awal");
    if (tabDiminta) {
      tabAwal = tabDiminta;
      window.sessionStorage.removeItem("kasir-tab-awal");
    }
  } catch {
    // Tab awal kembali ke Penjualan bila penyimpanan sesi tidak tersedia.
  }

  let uiPenjualan = null;
  let lembarBayar = null;
  let hasilCariSudahTampil = false;
  let waktuPesan = null;
  let undo = null;
  let waktuUndo = null;
  let waktuHapusKeranjang = null;

  const fragmen = document.createDocumentFragment();
  const kepala = kepalaHalaman("Kasir");
  const isi = el("div", { kelas: "isi-halaman" });
  const pesanWadah = el("div", { kelas: "pesan-wadah" });

  const panelPenjualan = el("div");
  const panelRiwayat = el("div");
  const panelPribadi = el("div");

  panelRiwayat.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest("input, textarea")) return;
    if (!panelRiwayat.querySelector(".riwayat-toolbar")) return;
    event.preventDefault();
    void geserRiwayat(event.key === "ArrowLeft" ? -1 : 1, true);
  });

  isi.append(
    pesanWadah,
    tabInteraktif(
      [
        { id: "penjualan", label: "Penjualan", isi: [panelPenjualan] },
        { id: "riwayat", label: "Riwayat", isi: [panelRiwayat] },
        { id: "pribadi", label: "Pakai pribadi", isi: [panelPribadi] },
      ],
      "Bagian kasir",
      { awal: tabAwal, kelas: "tab-segmen" }
    )
  );
  fragmen.append(kepala, isi);

  function tampilkanPesan(teks, aksi = null, durasi = 3000) {
    window.clearTimeout(waktuPesan);
    const isiPesan = [el("span", { teks })];
    if (aksi) {
      const tombolAksi = tombol(aksi.label, {
        jenis: "sekunder",
        kecil: true,
        atribut: { type: "button" },
      });
      tombolAksi.addEventListener("click", () => {
        window.clearTimeout(waktuPesan);
        aksi.jalankan();
      });
      isiPesan.push(tombolAksi);
    }
    pesanWadah.replaceChildren(
      el(
        "div",
        {
          kelas: ["pesan-sukses", aksi ? "punya-tombol" : ""].join(" ").trim(),
          atribut: { role: "status", "aria-live": "polite" },
        },
        ...isiPesan
      )
    );
    waktuPesan = window.setTimeout(() => sembunyikanWadah(pesanWadah), durasi);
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

  function batalkanUndo() {
    window.clearTimeout(waktuUndo);
    undo = null;
  }

  function selesaikanUndo() {
    if (!undo) return;
    const { item, indeks } = undo;
    batalkanUndo();
    const peta = new Map(state.barang.map((barang) => [barang.id, barang]));
    const barang = peta.get(item.barang.id);
    if (!barang || !barang.aktif || barang.stok <= 0) {
      tampilkanPesan("Barang tidak bisa dikembalikan karena stoknya sudah habis.");
      return;
    }

    const sudahAda = state.keranjang.find((baris) => baris.barang.id === barang.id);
    let barisBaru = false;
    if (sudahAda) {
      sudahAda.jumlah = Math.min(barang.stok, sudahAda.jumlah + item.jumlah);
    } else {
      state.keranjang.splice(Math.min(indeks, state.keranjang.length), 0, {
        barang,
        jumlah: Math.min(barang.stok, item.jumlah),
      });
      barisBaru = true;
    }
    state.pesanPenjualan = null;
    segarkanPenjualan();
    if (barisBaru) tandaiMasukKeranjang(barang.id);
    tampilkanPesan("Barang dikembalikan ke keranjang.");
  }

  function tandaiMasukKeranjang(barangId) {
    window.requestAnimationFrame(() => {
      const baris = uiPenjualan?.keranjang.querySelector(
        `.keranjang-baris[data-id="${barangId}"]`
      );
      if (!baris) return;
      baris.classList.add("animasi-masuk");
      baris.addEventListener("animationend", () => baris.classList.remove("animasi-masuk"), {
        once: true,
      });
    });
  }

  function hapusDariKeranjang(entri) {
    const indeks = state.keranjang.indexOf(entri);
    if (indeks < 0) return;
    const barisLama = uiPenjualan?.keranjang.querySelector(
      `.keranjang-baris[data-id="${entri.barang.id}"]`
    );

    state.keranjang.splice(indeks, 1);
    batalkanUndo();
    undo = { item: { barang: entri.barang, jumlah: entri.jumlah }, indeks };

    window.clearTimeout(waktuHapusKeranjang);
    if (barisLama) {
      barisLama.classList.add("animasi-keluar");
      waktuHapusKeranjang = window.setTimeout(
        () => segarkanPenjualan(),
        kurangiGerak() ? 400 : 600
      );
    } else {
      segarkanPenjualan();
    }

    tampilkanPesan(
      `${entri.barang.nama} dihapus dari keranjang.`,
      { label: "Urungkan", jalankan: selesaikanUndo },
      5000
    );
    waktuUndo = window.setTimeout(() => {
      undo = null;
    }, 5000);
  }

  function maksimalJumlah(entri) {
    return Math.max(0, Number(entri.barang.stok) || 0);
  }

  function stokSetelah(entri) {
    return Math.max(0, Number(entri.barang.stok) - entri.jumlah);
  }

  function punyaKedaluwarsa(barangId) {
    return (state.batches.get(barangId) || []).some((batch) => {
      const selisih = selisihHari(batch.tanggal_kedaluwarsa);
      return selisih !== null && selisih < 0;
    });
  }

  function kedaluwarsaTerdekat(barangId) {
    return (state.batches.get(barangId) || [])[0] || null;
  }

  function itemKeranjang(barangId) {
    return state.keranjang.find((entri) => entri.barang.id === barangId) || null;
  }

  function hitungTotal() {
    return state.keranjang.reduce(
      (jumlah, entri) => jumlah + entri.barang.harga_jual * entri.jumlah,
      0
    );
  }

  function hitungJumlahBarang() {
    return state.keranjang.reduce((jumlah, entri) => jumlah + entri.jumlah, 0);
  }

  function validasiKeranjang() {
    for (const entri of state.keranjang) {
      if (!entri.barang.aktif) return `${entri.barang.nama} sudah diarsipkan.`;
      if (entri.jumlah < 1) return `Jumlah ${entri.barang.nama} belum diisi.`;
      if (entri.jumlah > entri.barang.stok) {
        return `Stok ${entri.barang.nama} tidak cukup. Tersedia ${entri.barang.stok}.`;
      }
    }
    return "";
  }

  function bisaDisimpan() {
    if (state.menyimpan || state.keranjang.length === 0) return false;
    if (validasiKeranjang()) return false;
    const dibayar = bacaBilangan(state.dibayar, 0);
    return dibayar !== null && dibayar >= hitungTotal();
  }

  function pesanPembayaranSaatIni() {
    if (state.pesanSimpan) return null;
    if (state.pesanPenjualan) {
      return {
        teks: state.pesanPenjualan.teks,
        jenis: state.pesanPenjualan.jenis === "bahaya" ? "peringatan" : "info",
      };
    }
    if (state.keranjang.length === 0 || state.menyimpan) return null;

    const masalah = validasiKeranjang();
    if (masalah) return { teks: masalah, jenis: "peringatan" };

    const total = hitungTotal();
    if (state.dibayar.trim() === "") {
      return { teks: "Isi uang dibayar untuk menyimpan penjualan.", jenis: "info" };
    }

    const dibayar = bacaBilangan(state.dibayar, 0);
    if (dibayar === null) {
      return { teks: "Uang dibayar harus bilangan bulat.", jenis: "peringatan" };
    }
    if (dibayar < total) {
      return {
        teks: `Uang dibayar masih kurang ${rupiah(total - dibayar)}.`,
        jenis: "peringatan",
      };
    }
    return null;
  }

  function tambahKeKeranjang(barang, { fokusJumlah = false } = {}) {
    state.pesanPenjualan = null;
    const ada = itemKeranjang(barang.id);
    const jumlahSekarang = ada?.jumlah || 0;

    if (barang.stok <= 0) {
      state.pesanPenjualan = {
        jenis: "bahaya",
        teks: `${barang.nama} sedang habis dan tidak bisa dijual.`,
      };
      segarkanPenjualan();
      return;
    }

    if (jumlahSekarang >= barang.stok) {
      state.pesanPenjualan = {
        jenis: "bahaya",
        teks: `Stok ${barang.nama} hanya ${barang.stok} unit. Jumlah tidak bisa ditambah lagi.`,
      };
      segarkanPenjualan();
      return;
    }

    let barisBaru = false;
    if (ada) {
      ada.jumlah += 1;
    } else {
      state.keranjang.push({ barang, jumlah: 1 });
      barisBaru = true;
    }
    segarkanPenjualan();
    if (barisBaru) tandaiMasukKeranjang(barang.id);
    if (fokusJumlah) fokusJumlahBarang(barang.id);
  }

  function ubahJumlah(entri, nilai) {
    state.pesanPenjualan = null;
    const maks = maksimalJumlah(entri);
    const angka = bacaBilangan(nilai, 1, maks);

    if (angka === null) {
      const diisi = String(nilai ?? "").trim();
      entri.jumlah = Math.max(1, Math.min(maks, Number(diisi) || 1));
      state.pesanPenjualan = {
        jenis: "peringatan",
        teks: `Jumlah ${entri.barang.nama} harus 1 sampai ${maks}. Nilai disesuaikan.`,
      };
    } else {
      entri.jumlah = angka;
    }
    segarkanPenjualan();
  }

  function fokusJumlahBarang(barangId) {
    window.requestAnimationFrame(() => {
      if (!uiPenjualan) return;
      const urutan = state.keranjang.findIndex((entri) => entri.barang.id === barangId);
      if (urutan < 0) return;
      const input = uiPenjualan.keranjang.querySelectorAll(".pengatur-input")[urutan];
      input?.focus();
      input?.select();
    });
  }

  function fokusPencarian() {
    uiPenjualan?.inputCari?.focus();
    uiPenjualan?.inputCari?.select();
  }

  function ubahJumlahLangkah(entri, langkah, nilaiDasar = entri.jumlah) {
    const maks = maksimalJumlah(entri);
    const awal = bacaBilangan(nilaiDasar, 1, maks) ?? entri.jumlah;
    const baru = Math.max(1, Math.min(maks, awal + langkah));
    if (baru === entri.jumlah) return;
    entri.jumlah = baru;
    state.pesanPenjualan = null;
    segarkanPenjualan();
    fokusJumlahBarang(entri.barang.id);
  }

  function buatBarisHasil(barang) {
    const cart = itemKeranjang(barang.id);
    const sisaSetelah = cart ? stokSetelah(cart) : barang.stok;
    const menipisSetelah = cart && sisaSetelah <= barang.batas_menipis;
    const batchTerdekat = kedaluwarsaTerdekat(barang.id);
    const sudahKedaluwarsa = punyaKedaluwarsa(barang.id);

    const info = el(
      "span",
      { kelas: "hasil-cari-info" },
      `${rupiah(barang.harga_jual)} · ${teksStok(barang.stok)}`
    );

    const lencana = el("span", { kelas: "hasil-cari-lencana" });
    if (cart) {
      lencana.append(badgeStatus(`Di keranjang ×${cart.jumlah}`, "info"));
      if (menipisSetelah) {
        lencana.append(badgeStatus(`Hampir habis setelah ini · sisa ${sisaSetelah}`, "peringatan"));
      }
    } else if (barang.stok === 0) {
      lencana.append(badgeHabis());
    } else if (barang.stok <= barang.batas_menipis) {
      lencana.append(badgeStatus("Hampir habis", "peringatan"));
    }
    if (sudahKedaluwarsa) lencana.append(badgeStatus("Ada stok masuk kedaluwarsa", "bahaya"));

    const tombolBarang = el(
      "button",
      {
        kelas: "hasil-cari-tombol",
        atribut: {
          type: "button",
          ...(barang.stok === 0 ? { disabled: "" } : {}),
          "aria-label": `Tambahkan ${barang.nama} ke keranjang`,
        },
      },
      el(
        "span",
        { kelas: "hasil-cari-utama" },
        el("span", { kelas: "hasil-cari-nama", teks: barang.nama }),
        info,
        lencana
      ),
      el("span", { kelas: "hasil-cari-plus", atribut: { "aria-hidden": "true" }, teks: "+" })
    );
    tombolBarang.addEventListener("click", () => tambahKeKeranjang(barang));

    if (batchTerdekat) {
      const selisih = selisihHari(batchTerdekat.tanggal_kedaluwarsa);
      if (selisih !== null && selisih >= 0 && selisih <= state.pengaturan.hariKedaluwarsa) {
        tombolBarang.append(
          el("span", {
            kelas: "hasil-cari-kedaluwarsa",
            teks: `Stok masuk terdekat kedaluwarsa ${labelKedaluwarsa(
              batchTerdekat.tanggal_kedaluwarsa
            )} (${tanggalPendekWIT(batchTerdekat.tanggal_kedaluwarsa)}).`,
          })
        );
      }
    }

    return tombolBarang;
  }

  function hasilPencarian() {
    const cari = state.cari.trim().toLowerCase();
    return state.barang
      .filter(
        (barang) => barang.aktif && (!cari || barang.nama.toLowerCase().includes(cari))
      )
      .sort((a, b) => {
        const aBerawalan = cari ? a.nama.toLowerCase().startsWith(cari) : true;
        const bBerawalan = cari ? b.nama.toLowerCase().startsWith(cari) : true;
        if (aBerawalan !== bBerawalan) return aBerawalan ? -1 : 1;
        return a.nama.localeCompare(b.nama, "id");
      });
  }

  function sorotHasil(indeks) {
    if (!uiPenjualan) return;
    const daftar = Array.from(
      uiPenjualan.hasilCari.querySelectorAll(".hasil-cari-tombol")
    );
    if (daftar.length === 0) return;

    const jumlah = daftar.length;
    state.hasilTerpilih = ((indeks % jumlah) + jumlah) % jumlah;
    daftar.forEach((tombol, urutan) => {
      const dipilih = urutan === state.hasilTerpilih;
      tombol.classList.toggle("hasil-cari-terpilih", dipilih);
      tombol.dataset.terpilih = dipilih ? "true" : "false";
      if (dipilih) tombol.setAttribute("aria-current", "true");
      else tombol.removeAttribute("aria-current");
    });
    daftar[state.hasilTerpilih]?.scrollIntoView({ block: "nearest" });
  }

  function segarkanHasilCari() {
    if (!uiPenjualan) return;
    const cari = state.cari.trim().toLowerCase();
    const hasil = hasilPencarian();

    if (!cari) {
      uiPenjualan.hasilCari.hidden = true;
      uiPenjualan.hasilCari.replaceChildren();
      hasilCariSudahTampil = false;
      return;
    }

    const pertamaTampil = !hasilCariSudahTampil;
    hasilCariSudahTampil = true;
    uiPenjualan.hasilCari.hidden = false;
    if (hasil.length === 0) {
      uiPenjualan.hasilCari.replaceChildren(
        keadaanKosong({
          ikonNama: "cari",
          judul: "Barang tidak ditemukan",
          pesan: `Tidak ada barang aktif yang namanya mengandung “${state.cari.trim()}”.`,
        })
      );
      return;
    }

    uiPenjualan.hasilCari.replaceChildren(
      ...hasil.slice(0, 30).map((barang) => buatBarisHasil(barang))
    );
    if (pertamaTampil) {
      uiPenjualan.hasilCari.classList.add("hasil-cari-baru");
      window.setTimeout(() => uiPenjualan?.hasilCari.classList.remove("hasil-cari-baru"), 1600);
    }
    sorotHasil(state.hasilTerpilih);
  }

  function buatBarisKeranjang(entri) {
    const sisa = stokSetelah(entri);
    const menipis = sisa <= entri.barang.batas_menipis;
    const kurang = sisa < 0;
    const hargaSatuan = entri.barang.harga_jual;

    const kontrol = el(
      "div",
      { kelas: "pengatur" },
      el("button", {
        kelas: "pengatur-tombol",
        teks: "−",
        atribut: {
          type: "button",
          "aria-label": `Kurangi jumlah ${entri.barang.nama}`,
          ...(entri.jumlah <= 1 ? { disabled: "" } : {}),
        },
      }),
      el("input", {
        kelas: "pengatur-input",
        atribut: {
          type: "number",
          inputmode: "numeric",
          min: "1",
          max: String(entri.barang.stok),
          step: "1",
          value: String(entri.jumlah),
          "aria-label": `Jumlah ${entri.barang.nama}`,
        },
      }),
      el("button", {
        kelas: "pengatur-tombol",
        teks: "+",
        atribut: {
          type: "button",
          "aria-label": `Tambah jumlah ${entri.barang.nama}`,
          ...(entri.jumlah >= entri.barang.stok ? { disabled: "" } : {}),
        },
      })
    );

    const [kurangTombol, inputJumlah, tambahTombol] = kontrol.children;
    kurangTombol.addEventListener("click", () => {
      entri.jumlah = Math.max(1, entri.jumlah - 1);
      state.pesanPenjualan = null;
      segarkanPenjualan();
    });
    tambahTombol.addEventListener("click", () => {
      if (entri.jumlah >= entri.barang.stok) {
        state.pesanPenjualan = {
          jenis: "bahaya",
          teks: `Stok ${entri.barang.nama} hanya ${entri.barang.stok} unit.`,
        };
        segarkanPenjualan();
        return;
      }
      entri.jumlah += 1;
      state.pesanPenjualan = null;
      segarkanPenjualan();
    });
    inputJumlah.addEventListener("change", () => ubahJumlah(entri, inputJumlah.value));
    inputJumlah.addEventListener("keydown", (event) => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        ubahJumlahLangkah(entri, event.key === "ArrowUp" ? 1 : -1, inputJumlah.value);
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        fokusPencarian();
      }
    });

    const hapus = tombol("", {
      jenis: "bahaya",
      ikonNama: "hapus",
      kecil: true,
      atribut: {
        type: "button",
        "aria-label": `Hapus ${entri.barang.nama} dari keranjang`,
      },
    });
    hapus.addEventListener("click", () => hapusDariKeranjang(entri));

    return el(
      "div",
      { kelas: "keranjang-baris", atribut: { "data-id": entri.barang.id } },
      el(
        "div",
        { kelas: "keranjang-info" },
        el("span", { kelas: "keranjang-nama", teks: entri.barang.nama }),
        el("span", {
          kelas: "keranjang-harga desktop-saja",
          teks: `${rupiah(hargaSatuan)} per unit · ${teksStok(entri.barang.stok)}`,
        }),
        el("span", {
          kelas: "keranjang-harga mobile-saja",
          teks: `${rupiah(hargaSatuan)} × ${entri.jumlah} · ${teksStok(
            entri.barang.stok
          )}`,
        }),
        el(
          "span",
          { kelas: "keranjang-lencana" },
          menipis && !kurang
            ? badgeStatus(`Hampir habis setelah ini · sisa ${Math.max(0, sisa)}`, "peringatan")
            : null,
          kurang ? badgeStatus("Jumlah melebihi stok", "bahaya") : null,
          punyaKedaluwarsa(entri.barang.id)
            ? badgeStatus("Stok masuk kedaluwarsa", "bahaya")
            : null
        )
      ),
      el(
        "div",
        { kelas: "keranjang-aksi" },
        kontrol,
        el("strong", {
          kelas: "keranjang-subtotal",
          teks: rupiah(hargaSatuan * entri.jumlah),
        }),
        hapus
      )
    );
  }

  function segarkanKeranjang() {
    if (!uiPenjualan) return;
    if (state.keranjang.length === 0) {
      uiPenjualan.keranjang.replaceChildren(
        keadaanKosong({
          ikonNama: "kasir",
          judul: "Keranjang masih kosong",
          pesan: "Tambahkan barang dari hasil pencarian.",
        })
      );
    } else {
      uiPenjualan.keranjang.replaceChildren(
        ...state.keranjang.map((entri) => buatBarisKeranjang(entri))
      );
    }
    uiPenjualan.jumlah.textContent = `${hitungJumlahBarang()} barang`;
  }

  function segarkanPembayaran() {
    if (!uiPenjualan) return;
    const total = hitungTotal();
    uiPenjualan.totalBesar.textContent = rupiah(total);
    if (document.activeElement !== uiPenjualan.inputBayar) {
      uiPenjualan.inputBayar.value = state.dibayar;
    }

    const dibayar = bacaBilangan(state.dibayar, 0) || 0;
    const selisih = dibayar - total;
    uiPenjualan.kembalianNilai.textContent =
      total === 0
        ? rupiah(0)
        : selisih >= 0
          ? rupiah(selisih)
          : `Kurang ${rupiah(Math.abs(selisih))}`;
    uiPenjualan.kembalian.classList.toggle("kotak-kembalian-kurang", total > 0 && selisih < 0);

    const bisa = bisaDisimpan();
    uiPenjualan.tombolSimpan.disabled = !bisa;
    uiPenjualan.tombolSimpan.textContent = state.menyimpan
      ? "Menyimpan…"
      : "Simpan penjualan";

    const pesan = pesanPembayaranSaatIni();
    if (pesan) {
      uiPenjualan.pesanPembayaran.replaceChildren(catatan(pesan.teks, pesan.jenis));
    } else {
      uiPenjualan.pesanPembayaran.replaceChildren();
    }

    if (state.menyimpan) {
      uiPenjualan.inputBayar.disabled = true;
      for (const cepat of uiPenjualan.cepatBayar) cepat.disabled = true;
    } else {
      uiPenjualan.inputBayar.disabled = false;
      for (const cepat of uiPenjualan.cepatBayar) cepat.disabled = false;
    }

    if (state.menyimpan) uiPenjualan.tombolSimpan.disabled = true;

    uiPenjualan.galatSimpan.replaceChildren();
    if (state.pesanSimpan) {
      uiPenjualan.galatSimpan.replaceChildren(
        keadaanGalat({
          judul: "Penjualan belum tersimpan",
          pesan: state.pesanSimpan,
          onCobaLagi: () => simpanTransaksi(),
        })
      );
    }

    if (uiPenjualan.bilah) {
      uiPenjualan.jumlahBilah.textContent = `${hitungJumlahBarang()} barang`;
      uiPenjualan.totalBilah.textContent = rupiah(total);
      uiPenjualan.tombolBayar.disabled = state.menyimpan;
      uiPenjualan.bilah.hidden =
        state.keranjang.length === 0 || Boolean(lembarBayar);
    }
  }

  function segarkanPenjualan() {
    if (!uiPenjualan || state.memuat || state.galat) return;
    segarkanHasilCari();
    segarkanKeranjang();
    segarkanPembayaran();
  }

  function buatPanelPenjualan() {
    const kolomPencarian = kolomCari("Masukkan Nama Barang", "Cari barang");
    const inputCari = kolomPencarian.querySelector("input");
    inputCari.value = state.cari;
    inputCari.addEventListener("input", () => {
      state.cari = inputCari.value;
      state.hasilTerpilih = 0;
      segarkanHasilCari();
    });
    inputCari.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (!state.cari.trim()) return;
        event.preventDefault();
        const jumlah = uiPenjualan?.hasilCari.querySelectorAll(".hasil-cari-tombol").length || 0;
        if (jumlah === 0) return;
        sorotHasil(state.hasilTerpilih + (event.key === "ArrowDown" ? 1 : -1));
        return;
      }

      if (event.key !== "Enter") return;
      event.preventDefault();

      if (!state.cari.trim()) {
        if (bisaDisimpan()) {
          void simpanTransaksi();
        } else if (state.keranjang.length > 0) {
          uiPenjualan?.inputBayar?.focus();
        }
        return;
      }

      const hasil = hasilPencarian();
      const barang = hasil[Math.min(state.hasilTerpilih, hasil.length - 1)];
      if (!barang) {
        state.pesanPenjualan = {
          jenis: "bahaya",
          teks: hasil.length
            ? "Semua barang pada hasil pencarian sedang habis."
            : "Barang tidak ditemukan. Periksa ejaan nama barang.",
        };
        segarkanPenjualan();
        return;
      }
      if (barang.stok <= 0) {
        state.pesanPenjualan = {
          jenis: "bahaya",
          teks: `${barang.nama} sedang habis dan tidak bisa dijual.`,
        };
        segarkanPenjualan();
        return;
      }

      state.cari = "";
      inputCari.value = "";
      state.hasilTerpilih = 0;
      tambahKeKeranjang(barang, { fokusJumlah: true });
    });

    const hasilCari = el("div", { kelas: "hasil-cari", atribut: { hidden: "hidden" } });
    const keranjang = el("div", { kelas: "keranjang-daftar" });
    const jumlah = el("span");

    const tombolHapusSemua = tombol("Kosongkan", {
      jenis: "bahaya",
      kecil: true,
      atribut: { type: "button" },
    });
    tombolHapusSemua.addEventListener("click", () => {
      if (state.keranjang.length === 0 || state.menyimpan) return;
      const isiLama = state.keranjang.slice();
      const barisLama = Array.from(
        uiPenjualan?.keranjang.querySelectorAll(".keranjang-baris") || []
      );
      state.keranjang = [];
      batalkanUndo();
      undo = { item: { daftar: isiLama }, indeks: 0 };

      window.clearTimeout(waktuHapusKeranjang);
      if (barisLama.length > 0) {
        for (const baris of barisLama) baris.classList.add("animasi-keluar");
        waktuHapusKeranjang = window.setTimeout(
          () => segarkanPenjualan(),
          kurangiGerak() ? 400 : 600
        );
      } else {
        segarkanPenjualan();
      }
      tampilkanPesan(
        "Keranjang dikosongkan.",
        { label: "Urungkan", jalankan: () => {
          if (!undo || !undo.item.daftar) return;
          state.keranjang = undo.item.daftar;
          batalkanUndo();
          segarkanPenjualan();
          tampilkanPesan("Keranjang dikembalikan.");
        } },
        5000
      );
      waktuUndo = window.setTimeout(() => {
        undo = null;
      }, 5000);
    });

    const kiri = el(
      "div",
      { kelas: "tumpuk" },
      kartu(
        { kelas: "kartu-cari" },
        kolomPencarian,
        hasilCari
      ),
      kartu(
        {
          judul: "Keranjang",
          aksi: el(
            "div",
            { kelas: "kartu-aksi-baris" },
            el("span", { kelas: "badge badge-netral" }, jumlah),
            tombolHapusSemua
          ),
        },
        keranjang
      )
    );

    const totalBesar = el("p", { kelas: "total-besar" });
    const inputBayar = el("input", {
      kelas: "input",
      atribut: {
        id: idBaru("uang-dibayar"),
        type: "number",
        inputmode: "numeric",
        min: "0",
        step: "1000",
        value: state.dibayar,
        placeholder: "Masukkan Uang Dibayar",
      },
    });
    inputBayar.addEventListener("input", () => {
      state.dibayar = inputBayar.value;
      state.pesanSimpan = null;
      state.pesanPenjualan = null;
      segarkanPembayaran();
    });
    inputBayar.addEventListener("keydown", (event) => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        const sekarang = bacaBilangan(state.dibayar, 0) ?? 0;
        state.dibayar = String(Math.max(0, sekarang + (event.key === "ArrowUp" ? 1000 : -1000)));
        state.pesanSimpan = null;
        state.pesanPenjualan = null;
        inputBayar.value = state.dibayar;
        segarkanPembayaran();
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        if (bisaDisimpan()) void simpanTransaksi();
      }
    });

    const cepatBayar = [];
    const nominal = [
      ["Uang pas", null],
      ["5 rb", 5000],
      ["10 rb", 10000],
      ["20 rb", 20000],
      ["50 rb", 50000],
      ["100 rb", 100000],
    ];
    const barisCepat = el("div", { kelas: "uang-cepat" });
    for (const [label, nilai] of nominal) {
      const chip = el("button", {
        kelas: "chip",
        teks: label,
        atribut: { type: "button" },
      });
      chip.addEventListener("click", () => {
        if (state.menyimpan) return;
        state.dibayar = String(nilai === null ? hitungTotal() : nilai);
        state.pesanSimpan = null;
        state.pesanPenjualan = null;
        inputBayar.value = state.dibayar;
        segarkanPembayaran();
      });
      cepatBayar.push(chip);
      barisCepat.append(chip);
    }

    const kembalianNilai = el("strong", { teks: rupiah(0) });
    const kembalian = el(
      "div",
      { kelas: "kotak-kembalian" },
      el("span", { teks: "Kembalian" }),
      kembalianNilai
    );
    const pesanPembayaran = el("div", { kelas: "pesan-pembayaran", atribut: { role: "status" } });
    const galatSimpan = el("div");

    const tombolSimpan = tombol("Simpan penjualan", {
      ikonNama: "centang",
      lebar: true,
      atribut: { type: "button" },
    });
    tombolSimpan.addEventListener("click", () => simpanTransaksi());

    const kanan = kartu(
      { judul: "Pembayaran", kelas: "kartu-pembayaran" },
      el(
        "div",
        {},
        el("p", { kelas: "statistik-label", teks: "Total belanja" }),
        totalBesar
      ),
      el(
        "div",
        { kelas: "bidang" },
        el("label", {
          kelas: "label-bidang",
          teks: "Uang dibayar",
          atribut: { for: inputBayar.id },
        }),
        inputBayar
      ),
      barisCepat,
      kembalian,
      pesanPembayaran,
      tombolSimpan,
      galatSimpan
    );

    const node = el("div", { kelas: "grid-utama panel-penjualan" }, kiri, kanan);

    // Bilah bayar menempel di atas menu bawah pada mobile.
    const jumlahBilah = el("span", { kelas: "bilah-bayar-jumlah" });
    const totalBilah = el("strong", { kelas: "bilah-bayar-total" });
    const tombolBayar = tombol("Bayar", {
      atribut: { type: "button" },
    });
    const bilah = el(
      "div",
      { kelas: "bilah-bayar", atribut: { hidden: "hidden" } },
      el("div", { kelas: "bilah-bayar-info" }, jumlahBilah, totalBilah),
      tombolBayar
    );
    node.append(bilah);

    function bukaPembayaran() {
      if (!state.keranjang.length || state.menyimpan || lembarBayar) return;

      const tombolTutup = tombol("Tutup", {
        jenis: "sekunder",
        atribut: { type: "button" },
      });
      const { dialog, tutup } = buatDialog({
        judul: "Pembayaran",
        isi: [kanan],
        aksi: [tombolTutup],
      });
      dialog.classList.add("dialog-bayar");
      lembarBayar = { dialog, tutup };

      // Simpan penjualan ikut menempel di bilah aksi bawah sheet.
      const aksiSheet = dialog.querySelector(".dialog-aksi");
      aksiSheet.insertBefore(tombolSimpan, tombolTutup);

      tombolTutup.addEventListener("click", tutup);
      dialog.addEventListener("close", () => {
        lembarBayar = null;
        if (galatSimpan.parentElement) {
          galatSimpan.parentElement.insertBefore(tombolSimpan, galatSimpan);
        }
        node.append(kanan);
        segarkanPembayaran();
      });

      segarkanPembayaran();
      window.setTimeout(() => inputBayar.focus({ preventScroll: true }), 80);
    }

    tombolBayar.addEventListener("click", bukaPembayaran);

    uiPenjualan = {
      node,
      bilah,
      jumlahBilah,
      totalBilah,
      tombolBayar,
      tutupBayar: () => lembarBayar?.dialog.close(),
      inputCari,
      hasilCari,
      keranjang,
      jumlah,
      totalBesar,
      inputBayar,
      cepatBayar,
      kembalian,
      kembalianNilai,
      pesanPembayaran,
      tombolSimpan,
      galatSimpan,
    };
    return node;
  }

  function buatLayarKonfirmasi() {
    const data = state.konfirmasi;
    const tanda = ikon("centang", 26);
    tanda.classList.add("ikon-centang");
    tanda.querySelector("path")?.setAttribute("pathLength", "1");
    const tombolBaru = tombol("Penjualan baru", {
      ikonNama: "kasir",
      atribut: { type: "button" },
    });
    tombolBaru.addEventListener("click", () => {
      state.konfirmasi = null;
      state.pesanSimpan = null;
      state.pesanPenjualan = null;
      state.dibayar = "";
      state.idTransaksi = buatUuid();
      uiPenjualan?.tutupBayar?.();
      uiPenjualan = null;
      renderPenjualan();
      window.requestAnimationFrame(() => uiPenjualan?.inputCari?.focus());
    });

    return el(
      "section",
      { kelas: "kartu konfirmasi-transaksi", atribut: { role: "status" } },
      el(
        "span",
        { kelas: "konfirmasi-ikon", atribut: { "aria-hidden": "true" } },
        tanda
      ),
      el("h2", { kelas: "konfirmasi-judul", teks: "Penjualan tersimpan" }),
      el("p", {
        kelas: "konfirmasi-pesan",
        teks: "Penjualan sudah tercatat dan stok sudah diperbarui. Tidak ada struk.",
      }),
      el(
        "div",
        { kelas: "konfirmasi-rincian" },
        el(
          "div",
          {},
          el("span", { teks: "Nomor penjualan" }),
          el("strong", { teks: `No. ${data.nomor}` })
        ),
        el(
          "div",
          {},
          el("span", { teks: "Total belanja" }),
          el("strong", { teks: rupiah(data.total) })
        ),
        el(
          "div",
          {},
          el("span", { teks: "Uang dibayar" }),
          el("strong", { teks: rupiah(data.dibayar) })
        ),
        el(
          "div",
          { kelas: "konfirmasi-kembalian" },
          el("span", { teks: "Kembalian" }),
          el("strong", { teks: rupiah(data.kembalian) })
        )
      ),
      tombolBaru
    );
  }

  function renderPenjualan() {
    if (state.memuat) {
      panelPenjualan.replaceChildren(
        kartu({}, skeletonDaftar(4))
      );
      return;
    }
    if (state.galat) {
      panelPenjualan.replaceChildren(
        kartu(
          {},
          keadaanGalat({
            judul: "Data kasir belum bisa dimuat",
            pesan: state.galat,
            onCobaLagi: () => muatData(),
          })
        )
      );
      return;
    }
    if (state.konfirmasi) {
      panelPenjualan.replaceChildren(buatLayarKonfirmasi());
      return;
    }
    if (!uiPenjualan || !uiPenjualan.node.isConnected) {
      panelPenjualan.replaceChildren(buatPanelPenjualan());
    }
    segarkanPenjualan();
  }

  async function simpanTransaksi() {
    if (state.menyimpan) return;
    state.pesanSimpan = null;

    if (state.keranjang.length === 0) {
      state.pesanPenjualan = {
        jenis: "bahaya",
        teks: "Tambahkan barang ke keranjang terlebih dahulu.",
      };
      segarkanPenjualan();
      return;
    }

    const masalah = validasiKeranjang();
    if (masalah) {
      state.pesanPenjualan = { jenis: "bahaya", teks: masalah };
      segarkanPenjualan();
      return;
    }

    const dibayar = bacaBilangan(state.dibayar, 0);
    const total = hitungTotal();
    if (dibayar === null || dibayar < total) {
      state.pesanPenjualan = {
        jenis: "bahaya",
        teks:
          dibayar === null
            ? "Isi uang dibayar dengan bilangan bulat."
            : `Uang dibayar masih kurang ${rupiah(total - dibayar)}.`,
      };
      segarkanPenjualan();
      return;
    }

    state.menyimpan = true;
    state.pesanPenjualan = null;
    segarkanPembayaran();
    segarkanKeranjang();

    const items = state.keranjang.map((entri) => ({
      barang_id: entri.barang.id,
      jumlah: entri.jumlah,
    }));

    try {
      const hasil = await jalankanRpc(
        "simpan_transaksi",
        {
          p_id: state.idTransaksi,
          p_items: items,
          p_dibayar: dibayar,
        },
        "menyimpan penjualan"
      );

      if (!hasil || hasil.nomor === undefined) {
        throw new Error("Penjualan tersimpan, tetapi ringkasan tidak diterima. Muat ulang halaman.");
      }

      state.konfirmasi = {
        nomor: hasil.nomor,
        total: Number(hasil.total),
        dibayar: Number(hasil.dibayar),
        kembalian: Number(hasil.kembalian),
        sudahAda: Boolean(hasil.sudah_ada),
      };
      state.keranjang = [];
      state.dibayar = "";
      state.menyimpan = false;
      state.pesanSimpan = null;
      state.idTransaksi = buatUuid();
      uiPenjualan?.tutupBayar?.();
      uiPenjualan = null;
      renderPenjualan();

      try {
        await muatData({ senyap: true });
      } catch (galat) {
        tampilkanPesan(
          `Penjualan tersimpan, tetapi data kasir belum dimuat ulang: ${galat.message}`
        );
      }
    } catch (galat) {
      state.menyimpan = false;
      state.pesanSimpan = galat.message;
      segarkanPembayaran();
      segarkanKeranjang();
      try {
        await muatData({ senyap: true });
      } catch {
        // Pesan galat transaksi tetap ditampilkan; data lama masih bisa dipakai.
      }
    }
  }

  async function bukaDetailTransaksi(trx) {
    const bolehBatal =
      trx.status === "selesai" &&
      tanggalWIT(new Date(trx.waktu)) === hariIni;

    const barisBarang = trx.item.map((item) =>
      el(
        "div",
        { kelas: "struk-baris" },
        el("span", { kelas: "struk-nama", teks: item.nama_barang }),
        el(
          "div",
          { kelas: "struk-rinci" },
          el("span", { teks: `${item.jumlah} × ${rupiah(item.harga_jual)}` }),
          el("strong", { teks: rupiah(item.harga_jual * item.jumlah) })
        )
      )
    );

    const tombolTutup = tombol("Tutup", {
      jenis: "sekunder",
      atribut: { type: "button" },
    });
    const tombolBatal = bolehBatal
      ? tombol("Batalkan penjualan", {
          jenis: "bahaya",
          atribut: { type: "button" },
        })
      : null;

    const { dialog, tutup } = buatDialog({
      judul: "Detail penjualan",
      isi: [
        el(
          "div",
          { kelas: "struk" },
          el(
            "div",
            { kelas: "struk-kepala" },
            el("strong", { teks: `No. ${trx.nomor}` }),
            el("span", { teks: jamWIT(trx.waktu) })
          ),
          el("div", { kelas: "struk-daftar" }, ...barisBarang),
          el(
            "div",
            { kelas: "struk-total" },
            el(
              "div",
              { kelas: "struk-total-baris struk-total-baris-besar" },
              el("span", { teks: "Total" }),
              el("strong", { teks: rupiah(Number(trx.total) || 0) })
            ),
            el(
              "div",
              { kelas: "struk-total-baris" },
              el("span", { teks: "Dibayar" }),
              el("strong", { teks: rupiah(Number(trx.dibayar) || 0) })
            ),
            el(
              "div",
              { kelas: "struk-total-baris" },
              el("span", { teks: "Kembalian" }),
              el("strong", { teks: rupiah(Number(trx.kembalian) || 0) })
            )
          )
        ),
        trx.status === "dibatalkan" && trx.alasan_batal
          ? catatan(`Alasan batal: ${trx.alasan_batal}`, "peringatan")
          : null,
      ],
      aksi: [tombolTutup, tombolBatal],
    });
    tombolTutup.addEventListener("click", tutup);
    if (tombolBatal) {
      tombolBatal.addEventListener("click", () => {
        tutup();
        void bukaKonfirmasiBatal(trx);
      });
    }
    dialog.addEventListener("close", () => dialog.remove());
  }

  function bukaKonfirmasiBatal(trx) {
    const alasan = el("textarea", {
      kelas: "area-teks",
      atribut: {
        id: idBaru("alasan-batal"),
        rows: "3",
        placeholder: "Masukkan Alasan",
      },
    });
    const galatWadah = el("div");
    const tombolBatal = tombol("Tidak jadi", {
      jenis: "sekunder",
      atribut: { type: "button" },
    });
    const tombolKonfirmasi = tombol("Ya, batalkan", {
      jenis: "bahaya",
      atribut: { type: "submit" },
    });

    const { form, tutup } = buatDialog({
      judul: `Batalkan penjualan No. ${trx.nomor}?`,
      subjudul: `${tanggalJamWIT(trx.waktu)} · total ${rupiah(trx.total)}`,
      isi: [
        catatan(
          "Stok akan dikembalikan ke stok masuk asal. Penjualan tetap tampil di riwayat dengan label Dibatalkan dan tidak dihitung di laporan.",
          "peringatan"
        ),
        el(
          "div",
          { kelas: "bidang" },
          el("label", {
            kelas: "label-bidang",
            teks: "Alasan (opsional)",
            atribut: { for: alasan.id },
          }),
          alasan
        ),
        galatWadah,
      ],
      aksi: [tombolBatal, tombolKonfirmasi],
    });

    tombolBatal.addEventListener("click", tutup);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.sibuk === "1") return;
      aturSibuk(form, true, "Membatalkan…");

      try {
        await jalankanRpc(
          "batalkan_transaksi",
          { p_id: trx.id, p_alasan: alasan.value.trim() || null },
          "membatalkan penjualan"
        );
        tutup();
        tampilkanPesan(`Penjualan No. ${trx.nomor} dibatalkan.`);
        await muatRiwayat({ awal: true });
        try {
          await muatData({ senyap: true });
        } catch {
          // Riwayat sudah diperbarui; kegagalan muat stok ditampilkan saat aksi berikutnya.
        }
      } catch (galat) {
        aturSibuk(form, false);
        galatWadah.replaceChildren(
          keadaanGalat({
            judul: "Penjualan belum dibatalkan",
            pesan: galat.message,
            onCobaLagi: () => form.requestSubmit(),
          })
        );
      }
    });
  }

  async function geserRiwayat(jumlahHari, pulihkanFokus = false) {
    if (state.riwayatMemuat) return;
    const tujuan = geserTanggal(state.riwayatTanggal, jumlahHari);
    if (tujuan > hariIni) return;
    state.riwayatTanggal = tujuan;
    await muatRiwayat({ awal: true });
    if (!pulihkanFokus || !panelRiwayat.isConnected) return;
    const label = jumlahHari < 0 ? "Hari sebelumnya" : "Hari berikutnya";
    panelRiwayat.querySelector(`[aria-label="${label}"]`)?.focus({ preventScroll: true });
  }

  function renderRiwayat() {
    if (state.memuat) {
      panelRiwayat.replaceChildren(
        kartu({ judul: "Riwayat penjualan" }, skeletonTabel(3, 6))
      );
      return;
    }
    if (state.galat) {
      panelRiwayat.replaceChildren(
        kartu(
          { judul: "Riwayat penjualan" },
          keadaanGalat({
            judul: "Riwayat belum bisa dimuat",
            pesan: state.galat,
            onCobaLagi: () => muatData(),
          })
        )
      );
      return;
    }

    const tanggalId = idBaru("tanggal-riwayat");
    const inputTanggal = el("input", {
      kelas: "input",
      atribut: {
        id: tanggalId,
        type: "date",
        value: state.riwayatTanggal,
        max: hariIni,
      },
    });
    inputTanggal.addEventListener("change", () => {
      if (!inputTanggal.value) return;
      state.riwayatTanggal = inputTanggal.value;
      void muatRiwayat({ awal: true });
    });
    const tombolSebelum = tombol("", {
      jenis: "sekunder",
      ikonNama: "panah-kiri",
      atribut: { type: "button", "aria-label": "Hari sebelumnya" },
    });
    tombolSebelum.disabled = state.riwayatMemuat;
    tombolSebelum.addEventListener("click", () => void geserRiwayat(-1));

    const tombolSesudah = tombol("", {
      jenis: "sekunder",
      ikonNama: "panah",
      atribut: { type: "button", "aria-label": "Hari berikutnya" },
    });
    tombolSesudah.disabled = state.riwayatMemuat || state.riwayatTanggal >= hariIni;
    tombolSesudah.addEventListener("click", () => void geserRiwayat(1));

    const tombolHariIni = tombol("Hari ini", {
      jenis: "sekunder",
      kecil: true,
      atribut: { type: "button" },
    });
    tombolHariIni.disabled = state.riwayatMemuat || state.riwayatTanggal === hariIni;
    tombolHariIni.addEventListener("click", () => {
      state.riwayatTanggal = hariIni;
      void muatRiwayat({ awal: true });
    });

    const kepalaKartu = el(
      "div",
      { kelas: "riwayat-toolbar" },
      el(
        "div",
        { kelas: "bidang" },
        el("label", {
          kelas: "label-bidang",
          teks: "Tanggal riwayat (WIT)",
          atribut: { for: tanggalId },
        }),
        el(
          "div",
          { kelas: "riwayat-tanggal" },
          tombolSebelum,
          inputTanggal,
          tombolSesudah
        )
      ),
      tombolHariIni
    );

    let isiKartu;
    if (state.riwayatMemuat) {
      isiKartu = skeletonTabel(3, 6);
    } else if (state.riwayatGalat) {
      isiKartu = keadaanGalat({
        judul: "Riwayat tanggal ini belum bisa dimuat",
        pesan: state.riwayatGalat,
        onCobaLagi: () => muatRiwayat({ awal: true }),
      });
    } else if (state.riwayat.length === 0) {
      isiKartu = keadaanKosong({
        ikonNama: "kasir",
        judul: "Belum ada penjualan pada tanggal ini",
        pesan: "Penjualan yang tersimpan akan muncul di sini, termasuk yang dibatalkan.",
      });
    } else {
      const baris = state.riwayat.map((trx) => {
        const bisaBatal =
          trx.status === "selesai" &&
          tanggalWIT(new Date(trx.waktu)) === hariIni &&
          tanggalWIT(new Date(trx.waktu)) === state.riwayatTanggal;
        const aksi = el(
          "div",
          { kelas: "sel-aksi" },
          tombol("Detail", {
            jenis: "sekunder",
            kecil: true,
            atribut: { type: "button", "aria-label": `Detail penjualan No. ${trx.nomor}` },
          }),
          bisaBatal
            ? tombol("Batalkan penjualan", {
                jenis: "bahaya",
                kecil: true,
                atribut: {
                  type: "button",
                  "aria-label": `Batalkan penjualan No. ${trx.nomor}`,
                },
              })
            : null
        );
        aksi.firstElementChild.addEventListener("click", () => bukaDetailTransaksi(trx));
        if (bisaBatal) aksi.lastElementChild.addEventListener("click", () => bukaKonfirmasiBatal(trx));

        return [
          { isi: `No. ${trx.nomor}`, label: "Nomor", kelas: "kuat" },
          {
            isi: el(
              "div",
              {},
              el("span", { teks: jamWIT(trx.waktu) }),
              el("span", { kelas: "tabel-sub", teks: `${totalItem(trx.item)} barang` })
            ),
            label: "Waktu",
          },
          {
            isi: el(
              "div",
              {},
              el("span", { kelas: "tabel-nama", teks: ringkasItem(trx.item) || "Tanpa rincian" }),
              trx.status === "dibatalkan" && trx.alasan_batal
                ? el("span", { kelas: "tabel-sub", teks: `Alasan: ${trx.alasan_batal}` })
                : null
            ),
            label: "Barang",
          },
          { isi: rupiah(trx.total), label: "Total", kelas: "kanan" },
          {
            isi:
              trx.status === "dibatalkan"
                ? badgeStatus("Dibatalkan", "bahaya")
                : badgeStatus("Selesai", "sukses"),
            label: "Status",
          },
          { isi: aksi, label: "Aksi" },
        ];
      });

      isiKartu = el(
        "div",
        { kelas: "tabel-masuk" },
        tabel({
          kelas: "tabel-riwayat",
          kepala: ["Nomor", "Waktu", "Barang", "Total", "Status", "Aksi"],
          baris,
        }),
        !state.riwayatHabis
          ? el(
              "div",
              { kelas: "riwayat-muat" },
              tombol("Muat berikutnya", {
                jenis: "sekunder",
                ikonNama: "panah-bawah",
                atribut: { type: "button" },
              })
            )
          : null
      );

      if (!state.riwayatHabis) {
        isiKartu.querySelector(".riwayat-muat .tombol").addEventListener("click", () => {
          void muatRiwayat({ awal: false });
        });
      }

      // Di mobile, menekan baris membuka detail penjualan.
      if (window.matchMedia("(max-width: 767px)").matches) {
        Array.from(
          isiKartu.querySelectorAll(".tabel-riwayat tbody tr")
        ).forEach((barisRiwayat, indeks) => {
          barisRiwayat.classList.add("baris-bisa-ditekan");
          barisRiwayat.addEventListener("click", (event) => {
            if (event.target.closest("button, a, input, textarea")) return;
            const trx = state.riwayat[indeks];
            if (trx) void bukaDetailTransaksi(trx);
          });
        });
      }
    }

    panelRiwayat.replaceChildren(
      kartu(
        {
          judul: "Riwayat penjualan",
        },
        kepalaKartu,
        isiKartu
      )
    );
  }

  function renderPribadi() {
    if (state.memuat) {
      panelPribadi.replaceChildren(
        kartu({ judul: "Pakai pribadi" }, skeletonDaftar(2))
      );
      return;
    }
    if (state.galat) {
      panelPribadi.replaceChildren(
        kartu(
          { judul: "Pakai pribadi" },
          keadaanGalat({
            judul: "Data pemakaian belum bisa dimuat",
            pesan: state.galat,
            onCobaLagi: () => muatData(),
          })
        )
      );
      return;
    }

    const aktif = state.barang.filter((barang) => barang.aktif);
    if (!aktif.some((barang) => barang.id === state.pribadiBarangId)) {
      state.pribadiBarangId = aktif.find((barang) => barang.stok > 0)?.id || aktif[0]?.id || "";
    }

    const jumlahId = idBaru("pribadi-jumlah");
    const cariId = idBaru("pribadi-cari");
    const idOperasi = uuidOperasi();
    let pribadiCari = "";
    let hasilTerpilih = 0;

    const kolomPencarian = kolomCari("Masukkan Nama Barang", "Cari barang");
    const inputCari = kolomPencarian.querySelector("input");
    inputCari.id = cariId;
    const hasilCari = el("div", {
      kelas: "hasil-cari",
      atribut: { hidden: "hidden" },
    });
    const barangTerpilih = el("p", { kelas: "baris-judul" });

    const jumlah = el("input", {
      kelas: "input",
      atribut: {
        id: jumlahId,
        type: "number",
        inputmode: "numeric",
        min: "1",
        value: state.pribadiJumlah,
        step: "1",
        placeholder: "Masukkan Jumlah",
      },
    });

    const galatWadah = el("div");
    const tombolSimpan = tombol("Simpan pemakaian", {
      lebar: true,
      atribut: { type: "submit" },
    });

    function barangDipilih() {
      return aktif.find((barang) => barang.id === state.pribadiBarangId) || null;
    }

    function perbaruiBarang() {
      const barang = barangDipilih();
      barangTerpilih.textContent = barang?.nama || "";
      jumlah.max = String(barang?.stok || 0);
      tombolSimpan.disabled = !barang || barang.stok === 0;
    }

    function sembunyikanHasil() {
      hasilCari.hidden = true;
      hasilCari.replaceChildren();
    }

    function sorotHasilPribadi(indeks) {
      const daftarHasil = Array.from(
        hasilCari.querySelectorAll(".hasil-cari-tombol")
      );
      if (daftarHasil.length === 0) return;
      const jumlahHasil = daftarHasil.length;
      hasilTerpilih = ((indeks % jumlahHasil) + jumlahHasil) % jumlahHasil;
      daftarHasil.forEach((tombolHasil, urutan) => {
        const dipilih = urutan === hasilTerpilih;
        tombolHasil.classList.toggle("hasil-cari-terpilih", dipilih);
        tombolHasil.dataset.terpilih = dipilih ? "true" : "false";
        if (dipilih) tombolHasil.setAttribute("aria-current", "true");
        else tombolHasil.removeAttribute("aria-current");
      });
      daftarHasil[hasilTerpilih]?.scrollIntoView({ block: "nearest" });
    }

    function hasilPribadi() {
      const cari = pribadiCari.trim().toLowerCase();
      if (!cari) return [];
      return aktif
        .filter((barang) => barang.nama.toLowerCase().includes(cari))
        .sort((a, b) => {
          const aAwal = a.nama.toLowerCase().startsWith(cari);
          const bAwal = b.nama.toLowerCase().startsWith(cari);
          if (aAwal !== bAwal) return aAwal ? -1 : 1;
          return a.nama.localeCompare(b.nama, "id");
        });
    }

    function pilihBarang(barang) {
      state.pribadiBarangId = barang.id;
      pribadiCari = "";
      inputCari.value = "";
      hasilTerpilih = 0;
      galatWadah.replaceChildren();
      sembunyikanHasil();
      perbaruiBarang();
      jumlah.focus();
      jumlah.select();
    }

    function segarkanHasilPribadi() {
      const cari = pribadiCari.trim().toLowerCase();
      if (!cari) {
        sembunyikanHasil();
        return;
      }

      const hasil = hasilPribadi();
      hasilCari.hidden = false;
      if (hasil.length === 0) {
        hasilCari.replaceChildren(
          keadaanKosong({
            ikonNama: "cari",
            judul: "Barang tidak ditemukan",
          })
        );
        return;
      }

      hasilTerpilih = Math.min(hasilTerpilih, hasil.length - 1);
      hasilCari.replaceChildren(
        ...hasil.slice(0, 30).map((barang) =>
          el(
            "button",
            {
              kelas: "hasil-cari-tombol",
              atribut: {
                type: "button",
                ...(barang.stok === 0 ? { disabled: "" } : {}),
                "aria-label": `Pilih ${barang.nama}`,
              },
            },
            el(
              "span",
              { kelas: "hasil-cari-utama" },
              el("span", { kelas: "hasil-cari-nama", teks: barang.nama }),
              el("span", {
                kelas: "hasil-cari-info",
                teks: `${rupiah(barang.harga_jual)} · ${teksStok(barang.stok)}`,
              })
            ),
            el("span", {
              kelas: "hasil-cari-plus",
              teks: "✓",
              atribut: { "aria-hidden": "true" },
            })
          )
        )
      );

      Array.from(hasilCari.querySelectorAll(".hasil-cari-tombol")).forEach(
        (tombolHasil, urutan) => {
          tombolHasil.addEventListener("click", () => pilihBarang(hasil[urutan]));
        }
      );
      sorotHasilPribadi(hasilTerpilih);
    }

    inputCari.addEventListener("input", () => {
      pribadiCari = inputCari.value;
      hasilTerpilih = 0;
      segarkanHasilPribadi();
    });

    inputCari.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (!pribadiCari.trim()) return;
        event.preventDefault();
        const jumlahHasil = hasilCari.querySelectorAll(".hasil-cari-tombol").length;
        if (jumlahHasil === 0) return;
        sorotHasilPribadi(hasilTerpilih + (event.key === "ArrowDown" ? 1 : -1));
        return;
      }

      if (event.key !== "Enter") return;
      event.preventDefault();
      if (!pribadiCari.trim()) return;

      const hasil = hasilPribadi();
      const barang = hasil[Math.min(hasilTerpilih, hasil.length - 1)];
      if (!barang) {
        galatWadah.replaceChildren(
          el("p", {
            kelas: "pesan-galat-bidang",
            teks: "Barang tidak ditemukan.",
            atribut: { role: "alert" },
          })
        );
        return;
      }
      if (barang.stok === 0) {
        galatWadah.replaceChildren(
          el("p", {
            kelas: "pesan-galat-bidang",
            teks: `${barang.nama} sedang habis.`,
            atribut: { role: "alert" },
          })
        );
        return;
      }
      pilihBarang(barang);
    });

    jumlah.addEventListener("input", () => {
      state.pribadiJumlah = jumlah.value;
    });

    perbaruiBarang();

    const form = el(
      "form",
      { kelas: "tumpuk-kecil", atribut: { novalidate: "novalidate" } },
      el(
        "div",
        { kelas: "bidang" },
        el("label", {
          kelas: "label-bidang",
          teks: "Barang",
          atribut: { for: cariId },
        }),
        kolomPencarian,
        hasilCari,
        barangTerpilih
      ),
      el(
        "div",
        { kelas: "bidang" },
        el("label", {
          kelas: "label-bidang",
          teks: "Jumlah",
          atribut: { for: jumlahId },
        }),
        jumlah
      ),
      galatWadah,
      tombolSimpan
    );

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (state.pribadiMenyimpan) return;
      galatWadah.replaceChildren();

      const barang = barangDipilih();
      const angka = bacaBilangan(jumlah.value, 1, barang?.stok || 0);
      if (!barang) {
        galatWadah.replaceChildren(
          el("p", {
            kelas: "pesan-galat-bidang",
            teks: "Pilih barang terlebih dahulu.",
            atribut: { role: "alert" },
          })
        );
        return;
      }
      if (angka === null) {
        const diisi = Number(jumlah.value);
        galatWadah.replaceChildren(
          el("p", {
            kelas: "pesan-galat-bidang",
            teks:
              diisi > barang.stok
                ? `Stok hanya ${barang.stok}.`
                : "Isi jumlah pemakaian.",
            atribut: { role: "alert" },
          })
        );
        jumlah.focus();
        return;
      }

      state.pribadiMenyimpan = true;
      aturSibuk(form, true, "Menyimpan…");

      try {
        await jalankanRpc(
          "catat_stok_keluar",
          {
            p_barang_id: barang.id,
            p_jenis: "pribadi",
            p_jumlah: angka,
            p_catatan: null,
            p_id: idOperasi,
          },
          "menyimpan pemakaian pribadi"
        );
        state.pribadiJumlah = "1";
        tampilkanPesan(
          `Pemakaian ${barang.nama} sebanyak ${angka} unit tersimpan.`
        );
        await muatData({ senyap: true });
      } catch (galat) {
        aturSibuk(form, false);
        galatWadah.replaceChildren(
          keadaanGalat({
            judul: "Pemakaian belum tersimpan",
            pesan: galat.message,
            onCobaLagi: () => form.requestSubmit(),
          })
        );
      } finally {
        state.pribadiMenyimpan = false;
      }
    });

    const totalNilai = state.pribadiHariIni.reduce(
      (jumlahNilai, item) => jumlahNilai + item.jumlah * item.harga_beli,
      0
    );

    const daftarHariIni =
      state.pribadiHariIni.length === 0
        ? keadaanKosong({
            ikonNama: "info",
            judul: "Belum ada pemakaian pribadi hari ini",
            pesan: "Pemakaian yang disimpan akan muncul di sini.",
          })
        : el(
            "div",
            { kelas: "daftar" },
            ...state.pribadiHariIni.map((item) =>
              el(
                "div",
                { kelas: "baris-daftar" },
                el(
                  "div",
                  { kelas: "baris-utama" },
                  el("p", { kelas: "baris-judul", teks: item.nama_barang }),
                  el("p", {
                    kelas: "baris-catatan",
                    teks: `${jamWIT(item.waktu)} · ${item.jumlah} unit`,
                  })
                ),
                el("span", {
                  kelas: "baris-nilai",
                  teks: rupiah(item.jumlah * item.harga_beli),
                })
              )
            ),
            el(
              "div",
              { kelas: "ringkasan" },
              el(
                "div",
                { kelas: "ringkasan-baris ringkasan-baris-besar" },
                el("span", { teks: "Total nilai harga beli" }),
                el("strong", { teks: rupiah(totalNilai) })
              )
            )
          );

    panelPribadi.replaceChildren(
      el(
        "div",
        { kelas: "grid-dua" },
        kartu(
          { judul: "Catat pakai pribadi" },
          aktif.length === 0
            ? keadaanKosong({
                ikonNama: "stok",
                judul: "Belum ada barang aktif",
                pesan: "Tambahkan barang dan stok terlebih dahulu di halaman Stok Barang.",
                aksi: { label: "Buka Stok Barang", ikonNama: "stok" },
              })
            : form
        ),
        kartu(
          {
            judul: "Pemakaian pribadi hari ini",
            subjudul: tanggalPanjangWIT(hariIni),
          },
          daftarHariIni
        )
      )
    );

    if (aktif.length === 0) {
      const tombolBuka = panelPribadi.querySelector(".keadaan .tombol");
      if (tombolBuka) {
        tombolBuka.addEventListener("click", () => {
          window.location.hash = "#/stok";
        });
      }
    }
  }

  function renderSemua() {
    renderPenjualan();
    renderRiwayat();
    renderPribadi();
  }

  async function ambilData() {
    const [barang, batchRows, pengaturan, riwayat, pribadi] =
      await Promise.all([
        muatBarang({ aktifSaja: true }),
        muatBatchAktif(),
        muatPengaturan(),
        muatTransaksi({
          ...batasHariWIT(state.riwayatTanggal),
          batas: 50,
          offset: 0,
          semuaStatus: true,
        }),
        muatPemakaianPribadi(hariIni, hariIni),
      ]);

    const batchMap = new Map();
    for (const batch of batchRows) {
      if (!batchMap.has(batch.barang_id)) batchMap.set(batch.barang_id, []);
      batchMap.get(batch.barang_id).push(batch);
    }
    for (const daftar of batchMap.values()) {
      daftar.sort((a, b) =>
        String(a.tanggal_kedaluwarsa).localeCompare(String(b.tanggal_kedaluwarsa))
      );
    }

    return {
      barang,
      batches: batchMap,
      pengaturan,
      riwayat,
      riwayatHabis: riwayat.length < 50,
      pribadi,
    };
  }

  function rekonsiliasiKeranjang() {
    const peta = new Map(state.barang.map((barang) => [barang.id, barang]));
    const baru = [];
    let berubah = false;

    for (const entri of state.keranjang) {
      const barang = peta.get(entri.barang.id);
      if (!barang || !barang.aktif) {
        berubah = true;
        continue;
      }
      const jumlah = Math.max(1, Math.min(entri.jumlah, barang.stok));
      if (barang.stok === 0) {
        berubah = true;
        continue;
      }
      if (jumlah !== entri.jumlah || barang !== entri.barang) berubah = true;
      baru.push({ barang, jumlah });
    }

    if (berubah) {
      state.keranjang = baru;
      state.pesanPenjualan = {
        jenis: "peringatan",
        teks: "Keranjang disesuaikan dengan stok terbaru. Periksa jumlah sebelum menyimpan.",
      };
    }
  }

  async function muatData({ senyap = false } = {}) {
    if (!senyap) {
      state.memuat = true;
      state.galat = null;
      renderSemua();
    }

    try {
      const data = await ambilData();
      if (!isi.isConnected) return;
      state.barang = data.barang;
      state.batches = data.batches;
      state.pengaturan = data.pengaturan;
      state.riwayat = data.riwayat;
      state.riwayatOffset = data.riwayat.length;
      state.riwayatHabis = data.riwayatHabis;
      state.riwayatGalat = null;
      state.riwayatMemuat = false;
      state.pribadiHariIni = data.pribadi;
      state.memuat = false;
      state.galat = null;
      rekonsiliasiKeranjang();
      renderSemua();
    } catch (galat) {
      if (!isi.isConnected) return;
      state.memuat = false;
      state.galat = galat.message;
      if (senyap && state.barang.length > 0) {
        state.galat = null;
        tampilkanGalatAksi(galat.message, () => muatData());
        return;
      }
      renderSemua();
    }
  }

  async function muatRiwayat({ awal = true } = {}) {
    state.riwayatMemuat = true;
    state.riwayatGalat = null;
    if (awal) {
      state.riwayat = [];
      state.riwayatOffset = 0;
      state.riwayatHabis = false;
    }
    renderRiwayat();

    try {
      const rows = await muatTransaksi({
        ...batasHariWIT(state.riwayatTanggal),
        batas: 50,
        offset: state.riwayatOffset,
        semuaStatus: true,
      });
      if (!isi.isConnected) return;
      state.riwayat = awal ? rows : [...state.riwayat, ...rows];
      state.riwayatOffset += rows.length;
      state.riwayatHabis = rows.length < 50;
    } catch (galat) {
      if (!isi.isConnected) return;
      state.riwayatGalat = galat.message;
    } finally {
      if (isi.isConnected) {
        state.riwayatMemuat = false;
        renderRiwayat();
      }
    }
  }

  function buatDialog({ judul, subjudul, isi: isiDialog, aksi, lebar = false }) {
    const dialog = el("dialog", {
      kelas: lebar ? "dialog dialog-lebar" : "dialog",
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
    window.requestAnimationFrame(() => {
      const pertama = form.querySelector(
        "input:not([type=hidden]):not([disabled]), textarea:not([disabled])"
      );
      pertama?.focus();
    });

    return { dialog, form, tutup, tombolTutup };
  }

  function aturSibuk(form, sibuk, labelSimpan = "") {
    form.dataset.sibuk = sibuk ? "1" : "0";
    for (const item of form.querySelectorAll("button")) {
      if (sibuk) {
        if (!item.dataset.labelAsli) item.dataset.labelAsli = item.textContent;
        item.disabled = true;
      } else {
        item.disabled = false;
      }
    }
    const kirim = form.querySelector('button[type="submit"]');
    if (kirim) {
      if (sibuk) kirim.textContent = labelSimpan || "Menyimpan…";
      else if (kirim.dataset.labelAsli) kirim.textContent = kirim.dataset.labelAsli;
    }
  }

  state.memuat = true;
  renderSemua();
  window.setTimeout(() => {
    if (isi.isConnected) void muatData();
  }, 0);

  return fragmen;
}

export const kasir = {
  rute: "#/kasir",
  judul: "Kasir",

  render() {
    return buatHalamanKasir();
  },
};
