/* Isi panduan singkat per peran (muncul sebagai pop-up di dalam aplikasi).
 * Ubah teks di sini bila alur berubah. Tautan panduan lengkap diatur di config.js (PANDUAN_URL), opsional. */
window.SIUJI_PANDUAN = {
  kontak: 'Sdri. Amelia Dwi Rochani, S.Kom., +62 815-1560-3752',
  peran: {
    dosen: { nama: 'Dosen', langkah: [
      'Buka menu <b>Tugas saya</b>, lalu klik <b>Buka</b> pada mata kuliah Anda.',
      'Di kartu <b>Dok 1</b>: <b>Unduh template</b> (kop terisi otomatis), lengkapi soal, kunci, dan rubrik, lalu <b>Unggah Dok 1</b>. Di kartu <b>Dok 2</b>: <b>Unggah Dok 2</b> (PDF soal saja, tanpa kunci). Kuota lembar tampil di kartu Dok 2.',
      'Unggah dulu, baru klik <b>Ajukan</b> sebelum batas pengajuan. Bila naskah melebihi kuota, isi alasan; naskah menunggu persetujuan Subbag AAKK.',
      'Pantau pita status dan bilah posisi. Bila <b>Perlu Revisi</b>, baca catatan, <b>Unggah versi baru</b>, lalu <b>Ajukan ulang</b>.',
      'MK tim (lebih dari satu dosen): di kartu <b>Tim pengampu</b> klik <b>Pembuat soal</b> di samping nama, lalu <b>Tetapkan</b>. Hanya pembuat soal yang mengunggah dan mengajukan; yang lain memberi masukan lewat Pesan.',
      '<b>Beranda</b> → tab <b>Saya</b> merangkum MK Anda, yang perlu tindakan, sisa waktu, dan jadwal mengawas bila ada.',
      '<b>Rekap ujian</b>: jadwal kelas yang Anda ampu (tanggal, jam, ruang, jumlah peserta).'
    ] },
    prodi: { nama: 'Sesprodi / Kaprodi', langkah: [
      'Buka menu <b>Verifikasi</b> dan pilih MK di kolom Antrean.',
      '<b>Buka dokumennya dulu</b> (Sesprodi: Dok 1 dan Dok 2; Kaprodi: Dok 1). Tanpa itu tombol Setujui ditolak.',
      'Sesprodi mencentang 6 butir checklist; Kaprodi cukup meninjau.',
      'Klik <b>Setujui</b>, atau tulis catatan lalu <b>Minta revisi</b> agar dosen memperbaiki.',
      'MK tim tanpa pembuat soal tampil paling atas di <b>Beranda</b> → <b>Status soal</b> (juga diingatkan lewat lonceng dan email pagi); klik <b>Tetapkan</b> untuk menunjuk dosen.',
      '<b>Beranda</b> → tab <b>Mutu verifikasi</b>: keterlambatan, jumlah revisi, dan lama naskah menunggu per prodi.',
      '<b>Rekap ujian</b>: jadwal ujian prodi Anda (kelas, mata kuliah, jam, ruang, dosen). Bisa diunduh ke Excel atau dicetak sebagai grid.'
    ] },
    adminprodi: { nama: 'Admin Prodi', langkah: [
      'Tunggu MK berstatus <b>Diterima</b> (naskah sudah diterima dari percetakan).',
      'Buka menu <b>Siap amplop</b> dan klik <b>Tandai siap amplop</b> pada MK prodi Anda.',
      'Centang tiga hal: naskah sesuai label, daftar hadir ada, berita acara ada, lalu simpan.'] },
    admin: { nama: 'Admin Akademik', langkah: [
      'Menu <b>Mata kuliah</b> → <b>Impor jadwal</b> (CSV) untuk memasukkan MK dan jadwal.',
      'Menu <b>Cocokkan naskah</b>: buka Dok 2, isi eksemplar dan halaman, klik <b>Cocok · siap cetak</b>.',
      'Menu <b>Paket cetak</b>: centang MK, <b>Buat paket cetak</b>, kirim ke percetakan, lalu <b>Tandai dicetak</b>.',
      'Di <b>Mata kuliah</b>, klik <b>Terima naskah dari percetakan</b>. Lalu cetak label di menu <b>Siap amplop</b>.',
      '<b>Rekap ujian</b>: daftar kelas, mata kuliah, dan waktunya (per kelas, per mata kuliah, per hari) dengan filter. <b>Unduh Excel</b> atau <b>Cetak jadwal (grid)</b> untuk papan pengumuman.',
      '<b>Beranda</b> → tab <b>Jadwal</b>: garis waktu per ruang tiap hari; merah = bentrok ruang, kuning = dosen dua ujian. Impor jadwal juga memeriksa bentrok sebelum diterapkan.',
      '<b>Beranda</b> → tab <b>Cetak</b> dan <b>Pengawas</b>: anggaran terhadap plafon, alur cetak, presensi hari ini, dan jumlah mengawas tiap orang.',
      'Super Admin: atur <b>cadangan eksemplar per kelas</b> di <b>Persetujuan &amp; periode</b>; bila Sesprodi/Kaprodi berhalangan, buka MK lalu <b>Ambil alih</b> dengan alasan (tercatat dan pejabat diberi notifikasi).'] },
    pengawas: { nama: 'Pengawas ujian', langkah: [
      'Buka menu <b>Pengawas ujian</b>. Tab <b>Jadwal saya</b> berisi sesi mengawas Anda; klik <b>Bersedia</b>, <b>Tidak bersedia</b>, atau <b>Minta ganti hari</b>.',
      'Presensi dan Berita Acara (BA) diisi <b>menjelang ujian selesai</b>, dibuka 30 menit sebelum jam selesai s.d. 23.59. Klik <b>Presensi dengan kode di layar</b> (atau ketik kode dari label amplop), ambil foto diri, isi <b>kehadiran</b> (bawaan: hadir semua; bila tidak, isi jumlah dan nama per kelas), <b>catatan ujian</b> (bawaan: tidak ada), foto BA kertas (opsional), centang <b>sudah mengingatkan Evaluasi Dosen (EDOM)</b> (wajib), lalu <b>Kirim presensi &amp; BA</b>. BA otomatis dikirim ke dosen pembuat soal dan pengampu kelas.',
      'Pengelola Pengawas: bagian <b>Simulasi honor &amp; aturan sesi</b> → atur minimal/maksimal sesi per hari → <b>Simpan aturan sesi</b>.',
      'Lalu tab <b>Kelola jadwal</b> → <b>Atur pengawas</b> (maksimal hari, sesi per hari, dan beban, opsional) → <b>Buat draf otomatis</b> → atur pengawas → <b>Terbitkan jadwal</b> (bila melebihi plafon: <b>Ajukan persetujuan</b> dulu ke Admin Akademik / Super Admin).',
      'Tidak bisa hadir? Klik <b>Tukar / serahkan</b> pada sesi Anda, sampai sesi dimulai.'] },
    keuangan: { nama: 'Keuangan', langkah: [
      'Buka menu <b>Honor &amp; plafon</b>.',
      'Isi plafon cetak, harga per lembar, dan <b>batas lembar per naskah</b> (kosong = otomatis). Kotak perkiraan menunjukkan total cetak dan status plafon. Klik <b>Simpan plafon cetak</b>.',
      'Di kartu <b>Simulasi honor pengawas</b>, isi tarif per orang-hari dan plafon honor, lihat kebutuhan minimal dan biayanya, lalu <b>Simpan tarif &amp; plafon</b>. Di bawah plafon jadwal langsung terbit; di atasnya disetujui Admin Akademik / Super Admin.',
      '<b>Beranda</b> → tab <b>Anggaran</b>: anggaran cetak dan honor pengawas terhadap plafon.',
      'Pilih tarif PPh tiap pengawas (0%, 5%, 15%), lalu <b>Kunci rekap honor (final)</b>.'] },
  },
};
