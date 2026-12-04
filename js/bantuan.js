/* SIUJI v2 — isi halaman Bantuan (FAQ). Ubah atau tambah pertanyaan di sini; tidak perlu mengubah backend.
 * Setiap grup: id (kunci peran, sama dengan panduan.js), nama, faq: [[pertanyaan, jawaban HTML], ...].
 * Grup 'umum' selalu tampil paling atas untuk semua orang. */
window.SIUJI_BANTUAN = {
  kontak: { nama: 'Sdri. Amelia Dwi Rochani, S.Kom.', hp: '+62 815-1560-3752', wa: '6281515603752' },
  grup: [
    { id: 'umum', nama: 'Umum & akun', faq: [
      ['Bagaimana cara masuk ke SIUJI?', 'Buka <b>siuji.vercel.app</b>, klik <b>Masuk dengan Google</b>, lalu pilih akun Google yang emailnya sudah didaftarkan admin. Akun gmail.com boleh, asal emailnya sama dengan yang terdaftar.'],
      ['Muncul tulisan "Akun belum terdaftar atau nonaktif"', 'Email Anda belum ada di daftar Dosen/Tendik, atau statusnya nonaktif. Klik <b>Ajukan pendaftaran</b> di halaman masuk dengan <b>nama persis seperti di daftar kampus</b>, lalu tunggu persetujuan Admin Akademik. Atau hubungi narahubung di bawah.'],
      ['Muncul "Sesi berakhir" atau saya diminta masuk lagi', 'Sesi berlaku 12 jam. Klik <b>Masuk dengan Google</b> lagi; data Anda tidak hilang.'],
      ['Ada tulisan "Ada pembaruan SIUJI"', 'Versi baru aplikasi sudah terpasang. Klik <b>Muat ulang</b>. Bila Anda tidak sedang mengisi formulir, halaman akan dimuat ulang otomatis. Anda <b>tidak perlu keluar</b> dari akun.'],
      ['Menu saya berbeda dengan rekan', 'Menu menyesuaikan peran. Dosen melihat <b>Tugas saya</b>; Sesprodi/Kaprodi juga melihat <b>Verifikasi</b>; pengawas melihat <b>Pengawas ujian</b>, dan seterusnya. Peran baru atau yang diubah admin berlaku setelah Anda memuat ulang halaman atau masuk lagi.'],
      ['Saya punya dua peran (mis. dosen dan pengawas). Perlu akun kedua?', 'Tidak. Satu akun Google menampilkan semua menu untuk peran Anda.'],
      ['Apa arti lonceng di kanan atas?', 'Lonceng berisi <b>notifikasi</b>: naskah diajukan, diminta revisi, disetujui, siap cetak, keputusan kuota lembar, pesan baru, dan jadwal mengawas. Angka merah = jumlah yang belum dibaca. Klik satu notifikasi untuk langsung membuka mata kuliahnya. Kabar yang sama juga dikirim lewat email rangkuman harian.'],
      ['Apa arti angka merah di menu samping?', 'Jumlah hal yang <b>perlu tindakan Anda</b> di menu itu, mis. di <b>Tugas saya</b>: MK yang belum diajukan atau perlu revisi; di <b>Verifikasi</b>: naskah yang menunggu Anda. Angka hilang setelah tugasnya selesai. Di kartu MK ada penanda <b>Perlu tindakan Anda</b> dan <b>✉ pesan baru</b>; pesan dianggap terbaca setelah MK dibuka.'],
      ['Tampilan terlalu gelap atau terang', 'Klik tombol <b>◐</b> di kanan atas untuk mengganti tema gelap/terang.'],
      ['Apakah bisa dibuka dari HP?', 'Bisa, lewat browser HP (Chrome/Safari). Menu ada di bilah bawah; menu lain di tombol <b>Lainnya</b>. Untuk mengunggah berkas, laptop biasanya lebih nyaman.'],
      ['Di mana panduan lengkap dan PDF-nya?', 'Di halaman Bantuan ini, bagian <b>Panduan lengkap</b>, atau buka <b>siuji.vercel.app/panduan/</b>. Setiap panduan punya tombol <b>Unduh PDF</b>.'],
    ] },
    { id: 'dosen', nama: 'Dosen', faq: [
      ['Urutan kerja dosen', '1) <b>Tugas saya</b> → <b>Buka</b> MK. 2) Kartu <b>Dok 1</b>: Unduh template, lengkapi, <b>Unggah Dok 1</b>. 3) Kartu <b>Dok 2</b>: <b>Unggah Dok 2</b> (PDF soal saja). 4) Klik <b>Ajukan</b>. Selalu <b>unggah dulu, baru ajukan</b>.'],
      ['Apa beda Dok 1 dan Dok 2?', '<b>Dok 1 · Naskah Ujian Lengkap</b>: soal + kunci jawaban + rubrik (PDF atau DOCX), untuk pemeriksa. <b>Dok 2 · Naskah Ujian Cetak</b>: soal saja tanpa kunci dan rubrik, <b>PDF A4</b>. Dok 2 yang dicetak dan dibagikan ke mahasiswa.'],
      ['Di mana template naskah ujian?', 'Di kartu <b>Dok 1</b> pada halaman MK, tombol <b>Unduh template</b>. Kop sudah terisi: mata kuliah, prodi, nama Anda, dan hari/tanggal ujian. Kolom <b>Waktu</b> (lama ujian) diisi sendiri.'],
      ['MK saya juga diajar dosen lain. Siapa yang mengunggah?', 'Semua dosen pengampu bisa melihat MK itu. Dosen yang <b>pertama mengunggah</b> Dok 1 atau Dok 2 menjadi pemegang naskah; dosen lain hanya bisa melihat (tertulis <i>Naskah ditangani: [nama]</i>). Sepakati dulu siapa yang bertugas periode ini. Bila keliru, Admin Akademik/Admin Prodi bisa mengunggah atas nama dosen yang benar.'],
      ['Mata kuliah saya tidak muncul', 'Nama Anda belum tercantum di jadwal MK itu (sebagai dosen PJ atau pengampu kelas), atau nama di jadwal berbeda ejaan dengan nama di daftar dosen. Hubungi Admin Akademik.'],
      ['Tombol Ajukan tidak muncul / tidak bisa', 'Pastikan Dok 1 dan Dok 2 berlabel <b>Ada</b>. Bila tertulis <i>Anda hanya bisa melihat</i>, naskah dipegang dosen lain. Setelah diajukan, tombol hilang sampai pemeriksa memberi keputusan.'],
      ['Naskah melebihi kuota lembar', 'Kotak <b>kuning</b> muncul di kartu Dok 2. Kurangi halaman lalu <b>Unggah versi baru</b>, atau tetap <b>Ajukan</b> dengan mengisi alasan; naskah menunggu persetujuan <b>Subbag AAKK</b> sebelum ke Sesprodi.'],
      ['Salah mengunggah berkas', 'Sebelum diajukan, atau saat status <b>Perlu Revisi</b>, klik <b>Unggah versi baru</b>. Versi terbaru yang dipakai.'],
      ['Bagaimana tahu naskah saya sedang di mana?', 'Lihat <b>pita status</b> (mis. <i>Menunggu Sesprodi: [nama]</i>) dan <b>bilah posisi</b>: Dok 1 &amp; 2 → Sesprodi → Kaprodi → Cek Admin → Pool → Dicetak → Diterima → Siap amplop.'],
      ['Naskah diminta revisi', 'Pita menjadi merah <b>Perlu Revisi</b> dan <b>Catatan pemeriksa</b> muncul di halaman MK. Perbaiki, <b>Unggah versi baru</b>, lalu <b>Ajukan ulang</b>. Anda juga mendapat email.'],
      ['Saya terlambat mengajukan', 'Tetap bisa diajukan, hanya ditandai <b>Terlambat</b>. Segera ajukan dan beri penjelasan lewat kotak <b>Pesan</b> di halaman MK.'],
      ['Ujian saya tidak tertulis (proyek/presentasi/online)', 'Klik <b>Ajukan</b>, pilih bentuk <b>Tanpa cetak</b>, isi keterangan. Tidak perlu unggah Dok 1 dan Dok 2.'],
    ] },
    { id: 'prodi', nama: 'Sesprodi / Kaprodi', faq: [
      ['Di mana naskah yang harus saya periksa?', 'Menu <b>Verifikasi</b>, kolom Antrean. Email juga dikirim saat ada naskah masuk.'],
      ['Tombol Setujui ditolak', 'Buka dokumennya lebih dulu lewat aplikasi (Sesprodi: Dok 1 dan Dok 2; Kaprodi: Dok 1), dan Sesprodi harus mencentang semua butir checklist.'],
      ['Saya juga mengampu MK ini', 'Anda tidak memverifikasi naskah yang Anda pegang sendiri. Bila pemegangnya Sesprodi, tahap Sesprodi dilewati; bila Kaprodi, Sesprodi memberi persetujuan akhir.'],
      ['Bagaimana meminta revisi?', 'Tulis catatan yang jelas, lalu klik <b>Minta revisi</b>. Dosen menerima email dan catatan tampil di halaman MK-nya.'],
    ] },
    { id: 'adminprodi', nama: 'Admin Prodi', faq: [
      ['Apa tugas Admin Prodi di SIUJI?', 'Memantau MK prodi, membantu mengunggah/mengajukan atas nama dosen bila perlu, dan menandai <b>Siap amplop</b> setelah naskah diterima dari percetakan.'],
      ['Mengunggah atas nama dosen', 'Buka MK prodi Anda, gunakan tombol unggah di kartu Dok 1/Dok 2. Unggahan admin tidak membuat Anda menjadi pemegang naskah.'],
      ['Kapan tombol Siap amplop muncul?', 'Setelah status MK <b>Diterima</b>. Centang naskah sesuai label, daftar hadir, dan berita acara, lalu simpan.'],
    ] },
    { id: 'admin', nama: 'Admin Akademik', faq: [
      ['Impor jadwal dari Excel tampil satu kolom', 'Excel berbahasa Indonesia memakai pemisah titik koma (;). SIUJI mengenali <b>;</b> maupun <b>,</b>, jadi berkas CSV bisa langsung diimpor. Format tanggal harus <b>yyyy-mm-dd</b>.'],
      ['Impor jadwal menghapus data?', 'Impor menggantikan daftar MK dan jadwal periode ini. Status dan dokumen MK yang sudah ada <b>tidak</b> dihapus.'],
      ['Menambah pengguna atau peran', 'Isi baris di sheet Dosen/Tendik (kolom <b>peran</b>, contoh: <i>Kaprodi K3</i> atau <i>Admin Prodi RI</i>), atau setujui pendaftaran di menu <b>Pengguna &amp; peran</b>.'],
      ['Pemegang naskah keliru', 'Unggah ulang Dok 1/Dok 2 atas nama admin, lalu minta dosen yang benar mengunggah versinya. Riwayat MK mencatat semua unggahan.'],
    ] },
    { id: 'pengawas', nama: 'Pengawas ujian', faq: [
      ['Di mana jadwal mengawas saya?', 'Menu <b>Pengawas ujian</b> → tab <b>Jadwal saya</b>. Klik <b>Bersedia</b>, <b>Tidak bersedia</b>, atau <b>Minta ganti hari</b>.'],
      ['Bagaimana presensi?', 'Presensi dibuka 30 menit sebelum sesi. Klik <b>Presensi dengan kode di layar</b> (atau ketik kode dari label amplop), ambil foto diri di ruang ujian, lalu <b>Kirim presensi</b>.'],
      ['Saya dosen dan juga pengawas', 'Satu akun untuk keduanya. Sistem tidak menempatkan Anda mengawas ruang ujian MK yang Anda ampu sendiri.'],
    ] },
    { id: 'keuangan', nama: 'Keuangan & Subbag AAKK', faq: [
      ['Kuota lembar tidak muncul di kartu dosen', 'Kuota baru dihitung setelah <b>plafon cetak</b> dan <b>harga per lembar</b> diisi di menu <b>Honor &amp; plafon</b>.'],
      ['Persetujuan kelebihan lembar', 'Subbag AAKK membuka menu <b>Persetujuan &amp; periode</b>, membaca alasan dosen, lalu <b>Setujui</b> atau <b>Tolak</b>. Naskah yang disetujui lanjut ke Sesprodi.'],
      ['Menyetujui anggaran pengawas', 'Admin Keuangan membuka menu <b>Pengawas ujian</b>/<b>Honor &amp; plafon</b>, memeriksa rencana yang diajukan, lalu <b>Setujui</b> atau <b>Tolak</b> dengan catatan.'],
    ] },
  ],
};
