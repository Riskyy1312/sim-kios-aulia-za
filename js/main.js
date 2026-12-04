import { beranda } from "./beranda.js";
import { kasir } from "./kasir.js";
import { stok } from "./stok.js";
import { laporan } from "./laporan.js";
import { abc } from "./abc.js";
import { ikon } from "./ikon.js";
import { keadaanGalat } from "./komponen.js";
import { mulaiPemantauanKoneksi } from "./db.js";

const DAFTAR_HALAMAN = [beranda, kasir, stok, laporan, abc];
const RUTE_AWAL = "#/beranda";
const NAMA_APLIKASI = "SIM Kios AULIA ZA";

const konten = document.getElementById("konten");
const tautanMenu = Array.from(document.querySelectorAll("[data-rute]"));

/** Menyimpan tinggi papan ketik di layar agar bottom sheet tidak tertutup. */
function pantauPapanKetik() {
  const tampilan = window.visualViewport;
  if (!tampilan) return;

  const perbarui = () => {
    const tinggi = Math.max(
      0,
      window.innerHeight - tampilan.height - tampilan.offsetTop
    );
    document.documentElement.style.setProperty(
      "--papan-ketik",
      `${Math.round(tinggi)}px`
    );
  };

  tampilan.addEventListener("resize", perbarui);
  tampilan.addEventListener("scroll", perbarui);
  perbarui();
}

pantauPapanKetik();

for (const tautan of tautanMenu) {
  const namaIkon = tautan.dataset.ikon;
  if (namaIkon && !tautan.querySelector("svg")) {
    tautan.prepend(ikon(namaIkon, 20));
  }
}

function tandaiMenu(rute) {
  for (const tautan of tautanMenu) {
    if (tautan.dataset.rute === rute) {
      tautan.setAttribute("aria-current", "page");
    } else {
      tautan.removeAttribute("aria-current");
    }
  }
}

function tampilkanTidakDitemukan() {
  const fragmen = document.createDocumentFragment();

  const judul = document.createElement("h1");
  judul.className = "judul-halaman";
  judul.textContent = "Halaman tidak ditemukan";

  const pesan = document.createElement("p");
  pesan.className = "teks-bantu";
  pesan.textContent =
    "Alamat halaman tidak dikenal. Periksa tautan, lalu kembali ke Beranda.";

  const kembali = document.createElement("a");
  kembali.className = "tombol tombol-sekunder";
  kembali.href = RUTE_AWAL;
  kembali.textContent = "Kembali ke Beranda";

  fragmen.append(judul, pesan, kembali);
  konten.replaceChildren(fragmen);
  document.title = `Halaman tidak ditemukan · ${NAMA_APLIKASI}`;
  tandaiMenu("");
  konten.focus({ preventScroll: true });
}

function tampilkanGalatHalaman() {
  const fragmen = document.createDocumentFragment();
  const judul = document.createElement("h1");
  judul.className = "judul-halaman";
  judul.textContent = "Halaman gagal ditampilkan";

  const bungkus = document.createElement("div");
  bungkus.className = "kartu";
  bungkus.append(
    keadaanGalat({
      judul: "Terjadi kendala saat menampilkan halaman",
      pesan:
        "Data yang sudah tersimpan tetap aman. Tekan Coba lagi untuk memuat ulang halaman.",
      onCobaLagi: () => gambarHalaman(),
    })
  );

  const kembali = document.createElement("a");
  kembali.className = "tautan-kecil";
  kembali.href = RUTE_AWAL;
  kembali.textContent = "Kembali ke Beranda";
  bungkus.append(kembali);

  fragmen.append(judul, bungkus);
  konten.replaceChildren(fragmen);
  document.title = `Halaman gagal dimuat · ${NAMA_APLIKASI}`;
  konten.focus({ preventScroll: true });
}

function animasiKartuHalaman() {
  const daftar = konten.querySelectorAll(".isi-halaman .kartu, .isi-halaman .kartu-gelap");
  let urutan = 0;

  for (const node of daftar) {
    if (urutan >= 8) break;
    if (node.closest(".tab-panel[hidden]")) continue;
    node.style.setProperty("--i", String(urutan));
    node.classList.add("kartu-urut");
    urutan += 1;
  }
}

let pemantauKartu = null;
let targetKartu = null;
let bingkaiKartu = 0;

function pantauKartuHalaman() {
  if (typeof MutationObserver !== "function") return;
  const halaman = konten.querySelector(".isi-halaman");
  if (!halaman || halaman === targetKartu) return;

  pemantauKartu?.disconnect();
  targetKartu = halaman;
  pemantauKartu = new MutationObserver((mutasi) => {
    const adaKartuBaru = mutasi.some((catatan) => {
      for (const node of catatan.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (
          node.matches(".kartu, .kartu-gelap") ||
          node.querySelector(".kartu, .kartu-gelap")
        ) {
          return true;
        }
      }
      return false;
    });
    if (!adaKartuBaru || bingkaiKartu) return;
    bingkaiKartu = window.requestAnimationFrame(() => {
      bingkaiKartu = 0;
      animasiKartuHalaman();
    });
  });
  pemantauKartu.observe(halaman, { childList: true, subtree: true });
}

function tampilkanHalaman(halaman) {
  try {
    halaman.bersihkan?.();
    konten.replaceChildren(halaman.render());
    animasiKartuHalaman();
    pantauKartuHalaman();
    document.title = `${halaman.judul} · ${NAMA_APLIKASI}`;
    tandaiMenu(halaman.rute);
    konten.focus({ preventScroll: true });
  } catch {
    tandaiMenu(halaman.rute);
    tampilkanGalatHalaman();
  }
}

function gambarHalaman() {
  const rute = window.location.hash;

  if (!rute || rute === "#" || rute === "#/") {
    history.replaceState(null, "", RUTE_AWAL);
    gambarHalaman();
    return;
  }

  const halaman = DAFTAR_HALAMAN.find((item) => item.rute === rute);

  if (halaman) {
    tampilkanHalaman(halaman);
  } else {
    tampilkanTidakDitemukan();
  }
}

window.addEventListener("hashchange", gambarHalaman);
mulaiPemantauanKoneksi();
gambarHalaman();
