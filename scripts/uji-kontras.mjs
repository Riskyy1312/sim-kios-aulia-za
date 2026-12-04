// Uji kontras WCAG 2.x untuk palet docs/UI-WARNA.md (Tahap 21).
// Jalankan: node scripts/uji-kontras.mjs
// Card dimodelkan sebagai rgba(8,21,52,0.92) di atas latar #F8F7F3.

const HEX = {
  bg: "#F8F7F3",
  latarPRD: "#DDD8CA",
  panel: "#081534",
  sorotan: "#142652",
  peringatanKartu: "#800000",
  putih: "#FFFFFF",
  ivory: "#FFFFF0",
  teksLatarRedup: "#4F5B78",
  sukses: "#8BE0A4",
  peringatan: "#FFD479",
  bahaya: "#FFA89C",
  info: "#9CC4FF",
  habisTeks: "#4A0000",
  kacaSolid: "#1B2C5C",
  kacaSolidMuda: "#F2EFE4",
  bahayaSolid: "#5B1A1A",
  grafikAkhir: "#C9D1EA",
  koneksiBg: "#E1E9DA",
  koneksiTeks: "#2E6B35",
  koneksiBahayaBg: "#F2D9D2",
  koneksiBahayaTeks: "#9E3626",
  cetakTeks: "#000000",
  cetakLatar: "#FFFFFF",
};

function rgb(hex) {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function warnaNilai(c) {
  return Array.isArray(c) ? c : rgb(c);
}

function campur(dasar, lapis, alpha) {
  const b = warnaNilai(dasar);
  const l = warnaNilai(lapis);
  return b.map((v, i) => Math.round(v * (1 - alpha) + l[i] * alpha));
}

function rasio(teks, latar) {
  const L = (c) => {
    const [r, g, b] = warnaNilai(c).map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const a = L(teks);
  const b = L(latar);
  const [terang, gelap] = a > b ? [a, b] : [b, a];
  return (terang + 0.05) / (gelap + 0.05);
}

const baris = [];
function uji(nama, teks, latar, dikecualikan = false) {
  baris.push({ nama, rasio: rasio(teks, latar), dikecualikan });
}

// Permukaan: card 92% di atas latar krem
const card = campur(HEX.bg, HEX.panel, 0.92);
const cardSorotan = campur(HEX.bg, HEX.sorotan, 0.92);
const cardPeringatan = campur(HEX.bg, HEX.peringatanKartu, 0.92);
const kartuPekat = campur(HEX.bg, HEX.panel, 0.96);

// Lapisan di dalam card
const kaca = campur(card, HEX.putih, 0.16); // titik paling terang tombol biasa
const kacaUtama = campur(card, HEX.putih, 0.26); // titik paling terang tombol utama
const kacaBahaya = campur(card, HEX.peringatanKartu, 0.18); // titik paling terang tombol bahaya
const kacaSolidBahaya = campur(card, HEX.bahayaSolid, 1);
const isian = campur(card, HEX.putih, 0.1);
const redupCard = campur(card, HEX.putih, 0.06);
const hoverCard = campur(card, HEX.putih, 0.14);
const menuAktif = campur(card, HEX.putih, 0.14);
const placeholder = campur(isian, HEX.putih, 0.7);

// Tombol terang di atas latar krem
const kacaMuda = campur(HEX.bg, HEX.putih, 0.55);
const aktifTab = campur(HEX.bg, HEX.panel, 0.88);

// Badge status di atas card
const badgeSukses = campur(card, HEX.sukses, 0.08);
const badgePeringatan = campur(card, HEX.peringatan, 0.08);
const badgeBahaya = campur(card, HEX.bahaya, 0.08);
const badgeInfo = campur(card, HEX.info, 0.08);

// Teks di atas latar halaman
uji("1. Teks utama #081534 di latar #F8F7F3", HEX.panel, HEX.bg);
uji("2. Teks sekunder #4F5B78 di latar #F8F7F3", HEX.teksLatarRedup, HEX.bg);

// Card 92% dan navigasi
uji("3. Putih di card 92%", HEX.putih, card);
uji("4. Teks redup 76% di card 92%", campur(card, HEX.putih, 0.76), card);
uji("5. Putih di card sorotan 92%", HEX.putih, cardSorotan);
uji("6. Teks redup 76% di card sorotan 92%", campur(cardSorotan, HEX.putih, 0.76), cardSorotan);
uji("7. Putih di card peringatan 92%", HEX.putih, cardPeringatan);
uji("8. Teks redup 76% di card peringatan 92%", campur(cardPeringatan, HEX.putih, 0.76), cardPeringatan);
uji("9. Putih di sidebar/menu bawah 92%", HEX.putih, card);
uji("10. Putih di menu aktif (alpha 0.14)", HEX.putih, menuAktif);
uji("11. Teks redup 76% di menu aktif", campur(menuAktif, HEX.putih, 0.76), menuAktif);

// Tab dan tombol di atas latar krem
uji("12. Tab tidak aktif #081534 di kaca terang 0.55", HEX.panel, kacaMuda);
uji("13. Tab aktif: putih di rgba(8,21,52,0.88)", HEX.putih, aktifTab);
uji("14. Tombol Bantuan: #081534 di kaca terang 0.55", HEX.panel, kacaMuda);
uji("15. Tombol Terapkan: #081534 di ivory #FFFFF0", HEX.panel, HEX.ivory);

// Tombol liquid glass di dalam card
uji("16. Tombol kaca: putih di titik terang alpha 0.16", HEX.putih, kaca);
uji("17. Tombol utama: putih di titik terang alpha 0.26", HEX.putih, kacaUtama);
uji("18. Tombol bahaya: #FFA89C di isi merah gelap 0.18", HEX.bahaya, kacaBahaya);
uji("19. Fallback tombol bahaya: #FFA89C di #5B1A1A", HEX.bahaya, kacaSolidBahaya);
uji("20. Fallback tombol card: putih di #1B2C5C", HEX.putih, HEX.kacaSolid);
uji("21. Fallback tombol latar: #081534 di #F2EFE4", HEX.panel, HEX.kacaSolidMuda);

// Isian dan tabel di card
uji("22. Isian: putih di alpha 0.10", HEX.putih, isian);
uji("23. Placeholder 70% di isian", placeholder, isian);
uji("24. Label tabel 76% di card", campur(card, HEX.putih, 0.76), card);
uji("25. Teks redup 76% di blok hover 0.14", campur(hoverCard, HEX.putih, 0.76), hoverCard);
uji("26. Teks redup 76% di blok redup 0.06", campur(redupCard, HEX.putih, 0.76), redupCard);

// Badge status
uji("27. Badge sukses: #8BE0A4 di alpha 0.08", HEX.sukses, badgeSukses);
uji("28. Badge peringatan: #FFD479 di alpha 0.08", HEX.peringatan, badgePeringatan);
uji("29. Badge bahaya: #FFA89C di alpha 0.08", HEX.bahaya, badgeBahaya);
uji("30. Badge info: #9CC4FF di alpha 0.08", HEX.info, badgeInfo);
uji("31. Badge Habis: #4A0000 di #FFA89C", HEX.habisTeks, HEX.bahaya);

// Status koneksi di atas latar krem
uji("32. Pill Tersambung: #2E6B35 di #E1E9DA", HEX.koneksiTeks, HEX.koneksiBg);
uji("33. Pill Tidak tersambung: #9E3626 di #F2D9D2", HEX.koneksiBahayaTeks, HEX.koneksiBahayaBg);

// Dialog, grafik, fokus, cetak
uji("34. Putih di dialog 96%", HEX.putih, kartuPekat);
uji("35. Teks redup 76% di dialog 96%", campur(kartuPekat, HEX.putih, 0.76), kartuPekat);
uji("36. Grafik: garis ivory di card 92%", HEX.ivory, card);
uji("37. Grafik: isi batang #C9D1EA di card 92%", HEX.grafikAkhir, card);
uji("38. Fokus ivory di card 92%", HEX.ivory, card);
uji("39. Fokus #081534 di latar #F8F7F3", HEX.panel, HEX.bg);
uji("40. Cetak: hitam di putih", HEX.cetakTeks, HEX.cetakLatar);
uji("41. Teks utama #081534 di latar #DDD8CA", HEX.panel, HEX.latarPRD);

// Tombol nonaktif: opacity 0.5, dikecualikan WCAG 1.4.3
const nonaktif = campur(card, HEX.putih, 0.5);
uji("42. Tombol nonaktif: putih 50% (dikecualikan WCAG 1.4.3)", nonaktif, card, true);

baris.sort((a, b) => a.rasio - b.rasio);
let gagal = 0;
let dikecualikan = 0;
for (const { nama, rasio: r, dikecualikan: lewat } of baris) {
  const lulus = r >= 4.5;
  if (lewat) {
    dikecualikan += 1;
    console.log(`ABAIKAN  ${r.toFixed(2).padStart(5)}:1  ${nama}`);
    continue;
  }
  if (!lulus) gagal += 1;
  console.log(`${lulus ? "LULUS" : "GAGAL"}  ${r.toFixed(2).padStart(5)}:1  ${nama}`);
}
const diuji = baris.length - dikecualikan;
console.log(`\n${diuji - gagal}/${diuji} pasangan diuji >= 4.5:1; ${dikecualikan} dikecualikan (komponen nonaktif)`);
process.exitCode = gagal ? 1 : 0;
