/**
 * Konfigurasi frontend. Hanya dua nilai yang boleh ada di sini (keduanya publik):
 *  - GAS_API_URL      : URL Web App Apps Script (…/exec)
 *  - GOOGLE_CLIENT_ID : Client ID OAuth (publik by design)
 * Rahasia (LOGIN_SECRET, dll.) TIDAK pernah ditaruh di frontend.
 */
window.SIUJI_CONFIG = {
  GAS_API_URL: 'https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT/exec',
  GOOGLE_CLIENT_ID: 'GANTI_DENGAN_CLIENT_ID.apps.googleusercontent.com',
  // Opsional: tautan panduan lengkap per peran (isi setelah halaman panduan dibagikan). Kosong = tautan tidak ditampilkan.
  PANDUAN_URL: { dosen: 'panduan/dosen/', prodi: 'panduan/prodi/', adminprodi: 'panduan/prodi/', admin: 'panduan/admin/', keuangan: 'panduan/keuangan/', pengawas: 'panduan/pengawas/' },
};
