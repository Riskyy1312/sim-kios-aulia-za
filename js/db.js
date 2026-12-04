/**
 * Akses data SIM Kios AULIA ZA dalam mode demo.
 *
 * Aplikasi ini kini berjalan sepenuhnya di peramban: tidak ada database,
 * kunci API, CDN, atau permintaan jaringan. Seluruh data contoh disimpan di
 * localStorage lewat js/demo-db.js, lalu modul ini menyediakan antarmuka yang
 * sama seperti sebelumnya (jalankan, jalankanRpc, status koneksi) agar halaman
 * lain tidak perlu diubah.
 */

import { klienDemo, mulaiUlangDemo } from "./demo-db.js";

const LABEL_KONEKSI = "Mode demo";

/** Galat yang aman ditampilkan ke pengguna. */
export class GalatDatabase extends Error {
  constructor(pesan, asal = null, kode = "") {
    super(pesan);
    this.name = "GalatDatabase";
    this.asal = asal;
    this.kode = kode;
  }
}

/** Tidak ada proses penyiapan; selalu siap dipakai. */
export function siapkanDatabase() {
  return Promise.resolve(true);
}

/** Demo selalu dianggap tersambung karena data ada di perangkat ini. */
export function statusKoneksi() {
  return true;
}

/** Memperbarui semua penanda koneksi yang sedang ada di DOM. */
export function perbaruiPillKoneksi() {
  for (const status of document.querySelectorAll(".status-koneksi-ikon")) {
    status.setAttribute("data-terhubung", "ya");
    status.setAttribute("aria-label", LABEL_KONEKSI);
  }

  for (const pill of document.querySelectorAll(".pill-koneksi")) {
    pill.setAttribute("data-terhubung", "ya");
    pill.setAttribute("role", "status");
    pill.setAttribute("aria-live", "polite");

    const titik = pill.querySelector(".titik");
    if (titik) {
      pill.replaceChildren(titik, document.createTextNode(LABEL_KONEKSI));
    } else {
      pill.textContent = LABEL_KONEKSI;
    }
  }
}

/** Tidak ada jaringan, jadi galat koneksi tidak pernah terjadi. */
export function adalahGalatKoneksi() {
  return false;
}

/** Menerjemahkan galat mesin demo menjadi kalimat yang bisa dipahami. */
export function pesanGalat(galat, konteks = "memuat data") {
  if (galat instanceof GalatDatabase) return galat.message;

  const kode = String(galat?.code || galat?.status || "");
  const pesanAsli = String(
    galat?.message || galat?.error_description || galat?.details || galat || ""
  ).trim();

  if (["23505", "23514", "22P02", "22003", "P0001", "P0002", "PGRST116", "42P01"].includes(kode)) {
    return pesanAsli || "Data belum sesuai aturan. Periksa kembali isian, lalu coba lagi.";
  }

  return pesanAsli || `Terjadi kendala saat ${konteks}. Coba lagi.`;
}

/**
 * Menjalankan operasi pada mesin data demo dan menyeragamkan galat.
 * Operasi menerima klien demo dan mengembalikan kueri atau promise.
 */
export async function jalankan(operasi, konteks = "memuat data") {
  try {
    const hasil = await operasi(klienDemo);
    if (hasil?.error) throw hasil.error;
    return hasil?.data ?? null;
  } catch (galat) {
    if (galat instanceof GalatDatabase) throw galat;
    throw new GalatDatabase(
      pesanGalat(galat, konteks),
      galat,
      String(galat?.code || "")
    );
  }
}

/** Menjalankan fungsi data (pengganti RPC) dengan penanganan galat yang sama. */
export function jalankanRpc(nama, argumen = {}, konteks = "menyimpan data") {
  return jalankan((klienAktif) => klienAktif.rpc(nama, argumen), konteks);
}

/** Memperbarui penanda koneksi saat halaman dibuka. */
export function mulaiPemantauanKoneksi() {
  perbaruiPillKoneksi();
}

/** Membuat ulang data contoh hari ini (dipakai panel Bantuan). */
export { mulaiUlangDemo };
