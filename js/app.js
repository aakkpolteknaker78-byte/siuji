/**
 * SIUJI v2 — aplikasi SPA. Router berbasis hash, render berbasis string (tanpa framework).
 * Semua teks dari server diloloskan lewat esc() agar tidak ada injeksi HTML.
 */
(function () {
  'use strict';

  const S = { user: null, config: null, mk: [], butir: [], menu: 'beranda', terbuka: false };
  const ST = {
    BELUM: 'Belum diajukan', SESPRODI: 'Menunggu Sesprodi', KAPRODI: 'Menunggu Kaprodi', REVISI: 'Perlu Revisi',
    NASKAH: 'Menunggu Naskah Ujian Cetak', NASKAH_FIX: 'Naskah Perlu Perbaikan', COCOK: 'Menunggu Cocok',
    SIAP: 'Siap Cetak', PAKET: 'Dalam Paket', DICETAK: 'Sudah Dicetak', DITERIMA: 'Diterima', AMPLOP: 'Siap Amplop', TANPA: 'Tanpa Cetak',
  };
  // Warna status (PRD v2 §7.2): merah = belum/perbaikan, kuning = menunggu, hijau = selesai, abu = tanpa cetak.
  const WARNA = {
    [ST.BELUM]: 'merah', [ST.REVISI]: 'merah', [ST.NASKAH_FIX]: 'merah',
    [ST.SESPRODI]: 'kuning', [ST.KAPRODI]: 'kuning', [ST.NASKAH]: 'kuning', [ST.COCOK]: 'kuning',
    [ST.SIAP]: 'hijau', [ST.PAKET]: 'hijau', [ST.DICETAK]: 'hijau', [ST.DITERIMA]: 'hijau', [ST.AMPLOP]: 'hijau',
    [ST.TANPA]: 'abu',
  };
  // Kelompok status untuk dashboard dan papan (Stitch W-02 & W-10).
  const GRUP = [
    { nama: 'Belum diajukan', w: 'merah', st: [ST.BELUM, ST.REVISI, ST.NASKAH_FIX] },
    { nama: 'Menunggu verifikasi', w: 'kuning', st: [ST.SESPRODI, ST.KAPRODI, ST.NASKAH, ST.COCOK] },
    { nama: 'Siap cetak', w: 'biru', st: [ST.SIAP, ST.PAKET, ST.DICETAK] },
    { nama: 'Diterima / siap amplop', w: 'hijau', st: [ST.DITERIMA, ST.AMPLOP] },
    { nama: 'Tanpa cetak', w: 'abu', st: [ST.TANPA] },
  ];
  const TAMPILAN_KEY = 'siuji_mk_tampilan';
  const PERAN_LIST = ['Super Admin', 'Admin Akademik', 'Pengelola Pengawas', 'Admin Keuangan', 'Wadir I', 'Tim SPM', 'Sesprodi', 'Kaprodi', 'Admin Prodi'];
  const PRODI = ['K3', 'MSDM', 'RI'];
  // Menu per peran (Stitch). tampil() menentukan siapa yang melihat; aktif: false menyembunyikan menu yang belum siap.
  // Kampus bisa menyembunyikan menu tertentu lewat Config: menu_sembunyi = "keuangan,pengguna" (tanpa deploy).
  // Sesprodi/Kaprodi selalu melihat Tugas saya dan Verifikasi, walau belum ada naskah yang menunggu.
  const adaPeranPejabat = () => !!S.user && (S.user.roles || []).some(r => r.peran === 'Sesprodi' || r.peran === 'Kaprodi');
  const MENU = [
    { id: 'beranda', label: 'Beranda', ikon: '▦', tampil: () => true },
    { id: 'tugas', label: 'Tugas saya', ikon: '✎', tampil: () => adaPeranPejabat() || S.sebagai === 'Dosen' || S.mk.some(m => m.saya_dosen || m.tahap_saya) },
    { id: 'mk', label: 'Mata kuliah', ikon: '▤', tampil: () => !!S.user && (S.user.admin || S.user.superAdmin || S.user.monitor || S.user.wadir || S.user.spm) },
    { id: 'verifikasi', label: 'Verifikasi', ikon: '☑', tampil: () => adaPeranPejabat() || S.mk.some(m => m.tahap_saya === 'Sesprodi' || m.tahap_saya === 'Kaprodi') },
    { id: 'cocokkan', label: 'Cocokkan naskah', ikon: '⇄', tampil: () => !!S.user && (S.user.admin || S.user.superAdmin) },
    { id: 'paket', label: 'Paket cetak', ikon: '⎙', tampil: () => !!S.user && (S.user.admin || S.user.superAdmin) },
    { id: 'amplop', label: 'Siap amplop', ikon: '✉', tampil: () => !!S.user && (S.user.admin || S.user.superAdmin || (S.user.roles || []).some(r => r.peran === 'Admin Prodi')) },
    { id: 'rekapujian', label: 'Rekap ujian', ikon: '▥', tampil: () => !!S.user && (S.user.semuaProdi || S.user.admin || S.user.monitor || !!S.user.namaDosen) },
    { id: 'pengawas', label: 'Pengawas ujian', ikon: '◷', tampil: () => !!S.user && (S.user.pengelola || S.user.monitor || S.user.pengawasSaya || !!S.user.namaTendik) },
    { id: 'keuangan', label: 'Honor & plafon', ikon: '₨', tampil: () => !!S.user && (S.user.keuangan || S.user.superAdmin) },
    { id: 'pengguna', label: 'Pengguna & peran', ikon: '☺', tampil: () => !!S.user && (S.user.admin || S.user.superAdmin) },
    { id: 'persetujuan', label: 'Persetujuan & periode', ikon: '✔', tampil: () => !!S.user && S.user.superAdmin },
    { id: 'bantuan', label: 'Bantuan', ikon: '?', tampil: () => true },
  ];
  /** MK yang menunggu tindakan dosen ini sendiri (pembuat soal, atau belum ada pembuat soal). */
  function perluTindakanDosen(m) {
    return !!m.saya_dosen && !!m.bisa_kerja && [ST.BELUM, ST.REVISI, ST.NASKAH, ST.NASKAH_FIX].includes(m.status || ST.BELUM);
  }
  /** Angka "perlu tindakan Anda" per menu; 0 = tanpa angka. */
  function hitungMenu(id) {
    if (!S.user) return 0;
    const u = S.user, mk = S.mk || [];
    if (id === 'tugas') return mk.filter(perluTindakanDosen).length + mk.filter(m => m.tahap_saya).length;
    if (id === 'verifikasi') return mk.filter(m => m.tahap_saya).length;
    if (id === 'cocokkan') return (u.admin || u.superAdmin) ? mk.filter(m => m.status === ST.COCOK).length : 0;
    if (id === 'paket') return (u.admin || u.superAdmin) ? mk.filter(m => m.status === ST.SIAP).length : 0;
    if (id === 'amplop') return mk.filter(m => m.status === ST.DITERIMA && bisaSiapAmplop(m)).length;
    if (id === 'persetujuan') return u.superAdmin ? mk.filter(m => m.lembar_izin === 'Menunggu').length : 0;
    return 0;
  }
  const angkaMenu = id => { const n = hitungMenu(id); return n ? `<span class="hitung-menu" aria-label="${n} perlu tindakan">${n > 99 ? '99+' : n}</span>` : ''; };
  function menuTampil() {
    const sembunyi = String((S.config && S.config.menu_sembunyi) || '').split(',').map(x => x.trim()).filter(Boolean);
    return MENU.filter(m => m.aktif !== false && m.tampil() && !sembunyi.includes(m.id));
  }

  /* ---------- util ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  // Kotak angka: nilai "0" dikosongkan saat diklik dan isi lain langsung terpilih, jadi angka yang diketik menimpa, bukan menempel di depan 0.
  document.addEventListener('focusin', e => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || !(t.type === 'number' || t.hasAttribute('data-ribuan'))) return;
    if (/^0+$/.test(t.value.trim())) { t.dataset.nol = '1'; t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); }
    else setTimeout(() => { try { if (document.activeElement === t) t.select(); } catch (x) { /* abaikan */ } }, 0);
  });
  document.addEventListener('focusout', e => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.dataset.nol && t.value.trim() === '') { t.value = '0'; t.dispatchEvent(new Event('input', { bubbles: true })); }
    if (t instanceof HTMLInputElement) delete t.dataset.nol;
  });
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function rp(n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); }
  function tglIndo(s) {
    if (!s) return '—';
    const d = new Date(String(s).length === 10 ? s + 'T00:00:00+07:00' : s);
    return isNaN(d) ? esc(s) : d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
  }
  function waktuIndo(s) {
    const d = new Date(s); if (!s || isNaN(d)) return '—';
    return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
  }
  function sapaan() {
    const jam = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(new Date()));
    return jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 19 ? 'Selamat sore' : 'Selamat malam';
  }
  function pita(status) {
    const w = WARNA[status] || 'abu';
    return `<div class="pita ${w}" role="status"><span>${esc(status || ST.BELUM)}</span></div>`;
  }
  /** Pita status MK; saat menunggu Sesprodi/Kaprodi ditambah nama pejabatnya. */
  function pitaMk(m, kelas) {
    const st = m.status || ST.BELUM, w = WARNA[st] || 'abu';
    const teks = m.menunggu ? `${st}: ${m.menunggu}` : st;
    return `<div class="pita ${w}${kelas ? ' ' + kelas : ''}" role="status"><span>${esc(teks)}</span>`;
  }
  /** Ringkasan Dok 1 / Dok 2 untuk kartu. */
  function ringkasDok(m) {
    if (m.status === ST.TANPA) return '<small>Tanpa cetak</small>';
    const d1 = m.soal ? `<span class="ok-teks">Dok 1 ✓ v${m.soal.versi}</span>` : m.dok1_menyusul ? `<span class="belum-teks">${m.dok1_menyusul.pilihan !== 'Menyusul' ? 'Belum bersedia (kunci & rubrik)' : 'Dok 1 menyusul'}</span>` : '<span class="belum-teks">Dok 1 belum</span>';
    const d2 = m.naskah ? `<span class="ok-teks">Dok 2 ✓ v${m.naskah.versi}</span>` : '<span class="belum-teks">Dok 2 belum</span>';
    return `<small class="ringkas-dok">${d1} · ${d2}</small>`;
  }
  /** Info kuota lembar Dok 2: null bila kuota belum diatur. */
  function infoKuota(m) {
    const hal = m.naskah && m.naskah.halaman, kuota = m.kuota || 0;
    if (!kuota) return hal ? { kelas: '', teks: `Naskah ${hal} lembar.` } : null;
    if (!hal) return { kelas: '', teks: `Kuota ${kuota} lembar per naskah (cetak satu sisi).` };
    if (hal <= kuota) return { kelas: 'hijau', teks: `Naskah ${hal} lembar · kuota ${kuota} lembar ✓` };
    const izin = m.lembar_izin === 'Disetujui' ? ' Sudah disetujui Subbag AAKK.' : m.lembar_izin === 'Menunggu' ? ' Menunggu persetujuan Subbag AAKK.' : m.lembar_izin === 'Ditolak' ? ' Ditolak Subbag AAKK: kurangi halaman lalu unggah ulang.' : ' Saat Ajukan, isi alasan untuk persetujuan Subbag AAKK.';
    return { kelas: m.lembar_izin === 'Disetujui' ? 'hijau' : 'kuning', teks: `Naskah ${hal} lembar, melebihi kuota ${kuota} lembar.${izin}` };
  }
  function lencana(status) { return `<span class="lencana ${WARNA[status] || ''}">${esc(status || ST.BELUM)}</span>`; }

  let pesanTimer = null;
  function pesan(teks, salah) {
    document.querySelectorAll('.pesan').forEach(n => n.remove());
    const el = document.createElement('div');
    el.className = 'pesan' + (salah ? ' salah' : '');
    el.setAttribute('role', salah ? 'alert' : 'status');
    el.textContent = teks;
    document.body.appendChild(el);
    clearTimeout(pesanTimer);
    pesanTimer = setTimeout(() => el.remove(), salah ? 6000 : 3500);
  }
  function pemuat(on) {
    const ada = $('.pemuat');
    if (on && !ada) { const d = document.createElement('div'); d.className = 'pemuat'; d.setAttribute('aria-label', 'Memuat'); document.body.appendChild(d); }
    if (!on && ada) ada.remove();
  }
  async function kerjakan(fn) {
    pemuat(true);
    try { return await fn(); }
    catch (e) { pesan(e.message || 'Terjadi kesalahan.', true); throw e; }
    finally { pemuat(false); }
  }
  function modal(judul, isi, sesudah) {
    const w = document.createElement('div');
    w.className = 'modal';
    w.innerHTML = `<div class="kotak" role="dialog" aria-modal="true" aria-label="${esc(judul)}">
      <header><h3>${esc(judul)}</h3><button class="btn kecil" type="button" data-tutup>Tutup</button></header>${isi}</div>`;
    const tutup = () => { w.remove(); document.removeEventListener('keydown', kunci); };
    const kunci = e => { if (e.key === 'Escape') tutup(); };
    w.addEventListener('click', e => { if (e.target === w || e.target.hasAttribute('data-tutup')) tutup(); });
    document.addEventListener('keydown', kunci);
    document.body.appendChild(w);
    if (sesudah) sesudah(w, tutup);
    const fokus = w.querySelector('input,select,textarea,button:not([data-tutup])') || w.querySelector('[data-tutup]');
    if (fokus) fokus.focus();
    return { el: w, tutup };
  }

  /* ---------- data awal ---------- */
  async function muatAwal() {
    const d = await API.baca('boot', {}, d2 => { terapkanBoot(d2); render(); });
    terapkanBoot(d);
    return d;
  }
  /** "Lihat sebagai" (Super Admin): hanya mengubah menu dan panduan yang tampil. Hak akses data tetap milik akun asli. */
  const PERAN_SEBAGAI = ['Dosen', 'Sesprodi', 'Kaprodi', 'Admin Prodi', 'Admin Akademik', 'Pengelola Pengawas', 'Admin Keuangan', 'Wadir I', 'Tim SPM'];
  S.sebagai = (() => { try { return sessionStorage.getItem('siuji_sebagai') || ''; } catch (x) { return ''; } })();
  function berpura(u, peran) {
    if (!u || !u.superAdmin || !PERAN_SEBAGAI.includes(peran)) { S.sebagai = ''; return u; }
    const o = Object.assign({}, u, { superAdmin: false, admin: false, pengelola: false, keuangan: false, monitor: false, wadir: false, spm: false, semuaProdi: false, pengawasSaya: false, roles: peran === 'Dosen' ? [] : [{ peran, prodi: 'K3' }] });
    if (peran === 'Admin Akademik') { o.admin = true; o.monitor = true; o.semuaProdi = true; }
    if (peran === 'Pengelola Pengawas') { o.pengelola = true; o.semuaProdi = true; }
    if (peran === 'Admin Keuangan') { o.keuangan = true; o.monitor = true; o.semuaProdi = true; }
    if (peran === 'Wadir I') { o.wadir = true; o.monitor = true; o.semuaProdi = true; }
    if (peran === 'Tim SPM') { o.spm = true; o.monitor = true; o.semuaProdi = true; }
    if (['Sesprodi', 'Kaprodi', 'Admin Prodi'].includes(peran)) o.monitor = true;
    return o;
  }
  function pilihSebagai(peran) {
    S.sebagai = peran || '';
    try { sessionStorage.setItem('siuji_sebagai', S.sebagai); } catch (x) { /* abaikan */ }
    S.user = berpura(S.userAsli, S.sebagai);
    S.menu = 'beranda'; S.detailMk = null; location.hash = '#/beranda'; render();
  }

  function terapkanBoot(d) {
    S.userAsli = d.user; S.user = berpura(d.user, S.sebagai); S.config = d.config; S.mk = d.mk || []; S.mkNyata = S.mk.filter(m => !m.uji); S.butir = d.butir_pemeriksa || [];
  }
  async function segarkan() {
    API.bersihkan();
    const d = await API.baca('boot', {});
    terapkanBoot(d);
  }

  /* ---------- rangka ---------- */
  function render() {
    if (!S.user) return renderMasuk();
    document.body.dataset.tema = localStorage.getItem('siuji_tema') || 'gelap';
    if (document.documentElement) document.documentElement.setAttribute('data-tema', localStorage.getItem('siuji_tema') || 'gelap');
    const menuAktif = menuTampil();
    if (!menuAktif.some(m => m.id === S.menu)) S.menu = 'beranda';
    const bawahMenu = menuAktif.length > 5 ? menuAktif.slice(0, 4) : menuAktif;
    const bilahBawah = `<nav class="bilah-bawah" aria-label="Menu cepat">
      ${bawahMenu.map(m => `<button type="button" data-menu="${m.id}" ${S.menu === m.id ? 'aria-current="page"' : ''}><span aria-hidden="true">${m.ikon}</span><span>${esc(m.label)}</span>${angkaMenu(m.id)}</button>`).join('')}
      ${menuAktif.length > 5 ? `<button type="button" data-lainnya aria-expanded="${S.terbuka}"><span aria-hidden="true">≡</span><span>Lainnya</span></button>` : ''}
    </nav>`;
    const inisial = (S.user.nama || '?').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
    const peranTeks = (S.user.roles || []).map(r => r.prodi ? `${r.peran} ${r.prodi}` : r.peran).join(' · ') || 'Dosen / Tendik';
    document.getElementById('aplikasi').innerHTML = `
      <div class="kerangka">
        <aside class="sisi ${S.terbuka ? 'terbuka' : ''}" id="sisi" aria-label="Menu utama">
          <div class="merek"><img class="logo logo-d" src="img/logo-gelap.png" alt=""><img class="logo logo-t" src="img/logo-terang.png" alt=""><div><b>SIUJI</b><small>Polteknaker</small></div></div>
          <nav class="menu">
            ${menuAktif.map(m => `<button type="button" data-menu="${m.id}" ${S.menu === m.id ? 'aria-current="page"' : ''}>
              <span aria-hidden="true">${m.ikon}</span>${esc(m.label)}${angkaMenu(m.id)}</button>`).join('')}
          </nav>
        </aside>
        <div class="latar-sisi" id="latarSisi" ${S.terbuka ? '' : 'hidden'}></div>
        <div class="utama">
          <header class="bilah">
            <button class="btn-menu" type="button" id="btnMenu" aria-label="Buka menu" aria-expanded="${S.terbuka}">☰</button>
            <span class="judul-app">SIUJI</span>
            <span class="chip">${esc(S.config.periode_nama || 'Periode aktif')}</span>
            <div class="ruang">
              ${S.userAsli && S.userAsli.superAdmin ? `<select id="selSebagai" aria-label="Lihat sebagai peran" class="pilih-sebagai"><option value="">Lihat sebagai: saya (Super Admin)</option>${PERAN_SEBAGAI.map(p => `<option value="${esc(p)}" ${S.sebagai === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}
              <button class="btn kecil lonceng" type="button" id="btnLonceng" aria-label="Notifikasi${S.notif && S.notif.belum ? ', ' + S.notif.belum + ' belum dibaca' : ''}" title="Notifikasi">
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
                ${S.notif && S.notif.belum ? `<span class="lencana-notif">${S.notif.belum > 99 ? '99+' : S.notif.belum}</span>` : ''}</button>
              <button class="btn kecil tombol-panduan" type="button" id="btnPanduan" aria-label="Bantuan dan pertanyaan umum" title="Bantuan">?</button>
              <button class="btn kecil" type="button" id="btnTema" aria-label="Ganti tema terang/gelap">◐</button>
              <span class="avatar" aria-hidden="true">${esc(inisial)}</span>
              <button class="btn kecil" type="button" id="btnKeluar">Keluar</button>
            </div>
          </header>
          ${S.sebagai ? `<div class="pita kuning" role="status" style="margin:10px 16px 0"><span>Anda melihat tampilan peran <b>${esc(S.sebagai)}</b>. Hanya menu yang berubah; tombol tetap bekerja sebagai Super Admin.</span></div>` : ''}
          <main class="isi" id="isi" tabindex="-1"></main>
        </div>
        ${bilahBawah}
      </div>`;
    $('#btnMenu').onclick = () => { S.terbuka = !S.terbuka; render(); };
    $('#btnTema').onclick = () => { const t = (localStorage.getItem('siuji_tema') || 'gelap') === 'gelap' ? 'terang' : 'gelap'; localStorage.setItem('siuji_tema', t); render(); };
    $('#btnKeluar').onclick = keluar;
    $('#btnLonceng').onclick = bukaLonceng;
    $('#btnPanduan').onclick = () => { S.menu = 'bantuan'; S.detailMk = null; S.terbuka = false; location.hash = '#/bantuan'; render(); };
    if ($('#selSebagai')) $('#selSebagai').onchange = e => pilihSebagai(e.target.value);
    $$('[data-menu]').forEach(b => b.onclick = () => { S.menu = b.dataset.menu; S.detailMk = null; S.terbuka = false; location.hash = '#/' + S.menu; render(); });
    $$('[data-lainnya]').forEach(b => b.onclick = () => { S.terbuka = !S.terbuka; render(); });
    $('#latarSisi').onclick = () => { S.terbuka = false; render(); };
    if (!window._escSisi) { window._escSisi = true; document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.terbuka) { S.terbuka = false; render(); } }); }
    const bagian = { beranda: isiBeranda, tugas: isiTugas, verifikasi: isiVerifikasi, cocokkan: isiCocokkan, mk: isiMk, paket: isiPaket, pengawas: isiPengawas, rekapujian: isiRekapUjian, keuangan: isiKeuangan, pengguna: isiPengguna, persetujuan: isiPersetujuan, amplop: isiAmplop, bantuan: isiBantuan };
    if (S.detailMk) { isiDetailMk($('#isi'), S.detailMk); bacaKabarMk(S.detailMk); }
    else (bagian[S.menu] || isiBeranda)($('#isi'));
    perbaruiPesanMk();
  }

  function renderMasuk() {
    document.getElementById('aplikasi').innerHTML = `
      <div class="masuk">
      <div class="foto-masuk" role="img" aria-label="Gedung Politeknik Ketenagakerjaan"><div class="foto-teks"><b>Politeknik Ketenagakerjaan</b><span>Sistem Soal Ujian (SIUJI)</span></div></div>
      <div class="sisi-form"><div class="kartu kotak" style="width:min(440px,100%)">
        <img class="logo-besar logo-d" src="img/logo-gelap.png" alt="Logo Polteknaker"><img class="logo-besar logo-t" src="img/logo-terang.png" alt="Logo Polteknaker">
        <h1>SIUJI</h1>
        <p class="sub">Sistem Soal Ujian Polteknaker</p>
        <div id="masukIsi" class="formulir">
          <p class="petunjuk" style="text-align:center">Masuk dengan akun Google Anda yang sudah terdaftar.</p>
          <div id="gBtn" style="display:flex;justify-content:center;min-height:44px" aria-label="Masuk dengan Google"></div>
          <p class="pesan-error" id="errGoogle" hidden></p>
          <details class="petunjuk" style="margin-top:10px">
            <summary style="cursor:pointer;font-weight:600">Akses darurat (admin pertama)</summary>
            <form id="fDarurat" class="formulir" novalidate style="margin-top:10px">
              <label>Nama pengguna<input name="user" autocomplete="username" required value="darurat"></label>
              <label>Kata sandi darurat<input type="password" name="sandi" autocomplete="current-password" required></label>
              <p class="pesan-error" id="errDarurat" hidden></p>
              <button class="btn" type="submit">Masuk darurat</button>
            </form>
          </details>
          <p class="petunjuk" style="text-align:center;margin:10px 0 0">Belum terdaftar? <button type="button" class="btn kecil" id="btnDaftar">Ajukan pendaftaran</button></p>
        </div>
      </div>
      <p class="petunjuk" style="text-align:center;margin:12px 0 0"><button type="button" class="btn kecil" id="btnBantuanMasuk">? Bantuan & tanya jawab</button></p>
      <p class="hak-cipta">© 2026 Subbag AAKK. All rights reserved.</p></div></div>`;
    $('#btnBantuanMasuk').onclick = () => modal('Bantuan', '<div id="bantuanMasuk"></div>', w => gambarBantuan(w.querySelector('#bantuanMasuk'), ['umum'], false));
    $('#fDarurat').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, err = $('#errDarurat'); err.hidden = true;
      try {
        const r = await kerjakan(() => API.publik('darurat.masuk', { user: f.user.value.trim(), sandi: f.sandi.value }));
        API.setToken(r.token);
        await mulaiAplikasi();
      } catch (x) { err.textContent = x.message; err.hidden = false; }
    };
    $('#btnDaftar').onclick = tampilDaftar;
    pasangGoogle();
  }

  function tampilDaftar() {
    $('#masukIsi').innerHTML = `
      <form id="fDaftar" class="formulir" novalidate>
        <p class="petunjuk">Pendaftaran akan diperiksa admin akademik sebelum Anda bisa masuk.</p>
        <label>Email<input type="email" name="email" required></label>
        <label>Nama lengkap<input name="nama" required></label>
        <label>Jenis<select name="jenis"><option>Dosen</option><option>Tendik</option></select></label>
        <label>Peran yang diajukan<select name="peran"><option value="" selected id="optBiasa">Dosen</option>${PERAN_LIST.map(p => `<option>${esc(p)}</option>`).join('')}</select></label>
        <label>Prodi (bila peran prodi)<select name="prodi"><option value="">—</option>${PRODI.map(p => `<option>${p}</option>`).join('')}</select></label>
        <div class="baris-tombol"><button class="btn utama" type="submit">Ajukan</button><button class="btn" type="button" id="btnKembali">Kembali</button></div>
      </form>`;
    $('#btnKembali').onclick = renderMasuk;
    $('#fDaftar').jenis.onchange = e => { $('#optBiasa').textContent = e.target.value; };
    $('#fDaftar').onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await kerjakan(() => API.publik('daftar.ajukan', { email: f.email.value.trim(), nama: f.nama.value.trim(), jenis: f.jenis.value, peran: f.peran.value, prodi: f.prodi.value }));
        pesan('Pendaftaran terkirim. Admin akademik akan memberi tahu Anda.');
        renderMasuk();
      } catch (x) { pesan(x.message, true); }
    };
  }

  function pasangGoogle() {
    const cid = window.SIUJI_CONFIG && window.SIUJI_CONFIG.GOOGLE_CLIENT_ID;
    if (!cid || cid.startsWith('GANTI') || !window.google || !google.accounts || !google.accounts.id) {
      const g = $('#gBtn'); if (g) g.innerHTML = '<p class="petunjuk" style="text-align:center">Masuk Google belum diatur. Hubungi admin akademik.</p>';
      return;
    }
    google.accounts.id.initialize({
      client_id: cid,
      callback: async resp => {
        try {
          const r = await kerjakan(() => API.publik('google.masuk', { idToken: resp.credential }));
          API.setToken(r.token);
          await mulaiAplikasi();
        } catch (x) { pesan(x.message, true); }
      },
    });
    google.accounts.id.renderButton($('#gBtn'), { theme: 'outline', size: 'large', width: 360, text: 'signin_with' });
  }

  function aturDariHash() {
    const h = decodeURIComponent((location.hash || '').replace('#/', ''));
    if (h.startsWith('mk/')) {
      S.detailMk = h.slice(3);
      S.menu = S.mk.some(m => m.saya_dosen || m.tahap_saya) ? 'tugas' : 'mk';
      return;
    }
    S.detailMk = null;
    if (MENU.some(m => m.id === h)) S.menu = h;
  }

  /* ---------- panduan singkat (pop-up) ---------- */
  function peranPanduan() {
    const u = S.user || {}, r = (u.roles || []).map(x => x.peran), a = [];
    if (u.keuangan || u.superAdmin) a.push('keuangan');
    if (u.admin || u.superAdmin) a.push('admin');
    if (r.includes('Admin Prodi') || u.superAdmin) a.push('adminprodi');
    if (r.includes('Sesprodi') || r.includes('Kaprodi') || u.superAdmin) a.push('prodi');
    if (u.pengelola || u.pengawasSaya) a.push('pengawas');
    a.push('dosen');
    return a;
  }
  function panduanSingkat() {
    const P = window.SIUJI_PANDUAN; if (!P || !S.user) return;
    const daftar = peranPanduan(), tautan = (window.SIUJI_CONFIG || {}).PANDUAN_URL || {};
    let aktif = daftar[0];
    const m = modal('Panduan singkat', '<div id="pgIsi"></div>', (w) => {
      const gambar = () => {
        const d = P.peran[aktif];
        w.querySelector('#pgIsi').innerHTML = `
          ${daftar.length > 1 ? `<div class="tab-peran" role="group" aria-label="Pilih peran">${daftar.map(k => `<button type="button" aria-pressed="${k === aktif}" data-pg="${k}">${esc(P.peran[k].nama)}</button>`).join('')}</div>` : ''}
          <ol style="padding-left:20px;display:grid;gap:8px;margin:0 0 12px">${d.langkah.map(x => `<li>${x}</li>`).join('')}</ol>
          ${tautan[aktif] ? `<p><a class="btn kecil" href="${esc(tautan[aktif])}" target="_blank" rel="noopener">Panduan lengkap ${esc(d.nama)} ↗</a></p>` : ''}
          <p class="petunjuk">Tombol <b>◐</b> mengganti tema gelap/terang. Ada pertanyaan lain? Buka menu <b>Bantuan</b> (tombol <b>?</b> di kanan atas) berisi tanya jawab lengkap. Kendala lain: hubungi ${esc(P.kontak)}.</p>
          <label class="cek" style="display:flex;gap:10px;align-items:flex-start;font-weight:600"><input type="checkbox" id="pgLagi"> Jangan tampilkan lagi saat saya masuk</label>`;
        w.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => { aktif = b.dataset.pg; gambar(); });
        w.querySelector('#pgLagi').onchange = e => { try { localStorage.setItem('siuji_panduan_' + S.user.email, e.target.checked ? '1' : ''); } catch (x) { /* abaikan */ } };
        w.querySelector('#pgLagi').checked = (() => { try { return !!localStorage.getItem('siuji_panduan_' + S.user.email); } catch (x) { return false; } })();
      };
      gambar();
    });
    return m;
  }
  function tawarkanPanduan() {
    try { if (S.user && !localStorage.getItem('siuji_panduan_' + S.user.email)) setTimeout(panduanSingkat, 400); } catch (x) { /* abaikan */ }
  }
  async function mulaiAplikasi() {
    aturDariHash();
    await kerjakan(() => muatAwal());
    render();
    tawarkanPanduan();
    muatNotif(true);
  }

  async function keluar() {
    try { await API.panggil('keluar', {}); } catch (e) { /* sesi sudah habis; tetap keluar lokal */ }
    API.setToken(''); API.bersihkan();
    S.user = null; S.userAsli = null; S.notif = null; S.dasbor = null; S.sebagai = ''; try { sessionStorage.removeItem('siuji_sebagai'); } catch (x) { /* abaikan */ } S.mk = []; location.hash = '';
    renderMasuk();
  }

  /* ---------- Beranda ---------- */
  // Beranda punya tab sesuai peran: Status soal · Saya · Cetak · Pengawas · Anggaran · Mutu verifikasi.
  // Isi tiap tab sama dengan ringkasan di atas menu masing-masing (satu fungsi gambar, satu panggilan 'dasbor').
  const TAB_BERANDA_KEY = 'siuji_tab_beranda';
  function tabBeranda() {
    const d = S.dasbor || {}, u = S.user || {}, t = [['soal', 'Status soal']];
    if (bolehJadwalHarian()) t.push(['jadwal', 'Jadwal']);
    if (d.saya || (!S.dasbor && (u.namaDosen || u.namaTendik))) t.push(['saya', 'Saya']);
    if (d.cetak) t.push(['cetak', 'Cetak']);
    if (d.pengawas) t.push(['pengawas', 'Pengawas']);
    if (d.cetak && (u.keuangan || u.superAdmin)) t.push(['anggaran', 'Anggaran']);
    if (d.mutu) t.push(['mutu', 'Mutu verifikasi']);
    return t;
  }
  async function isiBeranda(el) {
    el.innerHTML = `<div class="salam"><div><h1>${sapaan()}, ${esc((S.user.nama || '').split(' ')[0])}</h1>
      <p>Ringkasan ${esc(S.config.periode_nama || '')}</p></div>
      <div class="bar-atas" id="peringatan"></div></div>
      <div class="tab-peran" id="tabBeranda" role="tablist" aria-label="Pilih ringkasan"></div>
      <div id="ringkasan"><div class="kartu">Memuat ringkasan…</div></div>`;
    let simpan = ''; try { simpan = sessionStorage.getItem(TAB_BERANDA_KEY) || ''; } catch (x) { /* abaikan */ }
    const tanpaPeran = !(S.user.roles || []).length;
    S.tabBeranda = simpan || (tanpaPeran && (S.user.namaDosen || S.user.namaTendik) ? 'saya' : 'soal');
    gambarTabBeranda();
    tampilBeranda();
    muatDasbor(d2 => { S.dasbor = d2; if (S.menu === 'beranda') { gambarTabBeranda(); if (S.tabBeranda !== 'soal') tampilBeranda(); } })
      .then(d => { const awal = !S.dasbor; S.dasbor = d; if (S.menu !== 'beranda') return; gambarTabBeranda(); if (awal && S.tabBeranda !== 'soal') tampilBeranda(); })
      .catch(() => { /* tab lain tidak muncul; Status soal tetap jalan */ });
  }
  function gambarTabBeranda() {
    const box = $('#tabBeranda'); if (!box) return;
    const tabs = tabBeranda();
    if (S.dasbor && !tabs.some(t => t[0] === S.tabBeranda)) { S.tabBeranda = 'soal'; tampilBeranda(); }
    box.hidden = tabs.length < 2;
    box.innerHTML = tabs.map(([id, t]) => `<button type="button" role="tab" data-tab-beranda="${id}" aria-pressed="${id === S.tabBeranda}">${esc(t)}</button>`).join('');
    $$('[data-tab-beranda]', box).forEach(b => b.onclick = () => {
      S.tabBeranda = b.dataset.tabBeranda;
      try { sessionStorage.setItem(TAB_BERANDA_KEY, S.tabBeranda); } catch (x) { /* abaikan */ }
      gambarTabBeranda(); tampilBeranda();
    });
  }
  async function tampilBeranda() {
    const box = $('#ringkasan'); if (!box) return;
    const tab = S.tabBeranda;
    if (tab === 'soal') {
      box.innerHTML = '<div class="kartu">Memuat ringkasan…</div>';
      try {
        const d = await API.baca('dashboard', {}, d2 => { if (S.menu === 'beranda' && S.tabBeranda === 'soal') gambarRingkasan(d2); });
        if (S.tabBeranda === 'soal') gambarRingkasan(d);
      } catch (e) { box.innerHTML = `<div class="kartu">Ringkasan tidak bisa dimuat: ${esc(e.message)}</div>`; }
      return;
    }
    if ($('#peringatan')) $('#peringatan').innerHTML = '';
    if (tab === 'jadwal') return isiJadwalHarian(box);
    if (!S.dasbor) { box.innerHTML = tab === 'saya' ? dasborSayaHtml(null) : '<div class="kartu">Memuat ringkasan…</div>'; return; }
    box.innerHTML = htmlDasbor(tab, S.dasbor) || '<div class="kartu">Belum ada data.</div>';
    pasangDasbor(box);
  }
  function tglWaktuBatas() {
    const b = S.config.batas_soal;
    const d = new Date(String(b).replace(' ', 'T') + ':00+07:00');
    return isNaN(d) ? esc(b) : d.toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB';
  }
  function batasMs() {
    const d = new Date(String(S.config.batas_soal || '').replace(' ', 'T') + ':00+07:00');
    return isNaN(d) ? Infinity : d.getTime();
  }
  function sisaBatas() {
    const ms = batasMs() - Date.now();
    if (!isFinite(ms)) return '';
    if (ms <= 0) return 'sudah lewat';
    const hari = Math.floor(ms / 86400000), jam = Math.floor((ms % 86400000) / 3600000);
    return hari ? `sisa ${hari} hari ${jam} jam` : `sisa ${jam} jam`;
  }
  function targetAmplopHtml(t) {
    if (!t) return '';
    const pct = t.total ? Math.round(t.sudah / t.total * 100) : 0;
    const ms = t.sisa_ms, hari = Math.floor(Math.abs(ms) / 86400000), jam = Math.floor((Math.abs(ms) % 86400000) / 3600000);
    const sisa = ms <= 0 ? 'target sudah lewat' : (hari ? `sisa ${hari} hari ${jam} jam` : `sisa ${jam} jam`);
    const lewat = ms <= 0 && t.sudah < t.total;
    return `<section class="kartu" style="margin-bottom:14px"><h2>Target siap amplop</h2>
      <div class="prodi-blok"><div class="atas"><span>${t.sudah} dari ${t.total} MK siap amplop (${pct}%)</span><small>${esc(waktuIndo(t.target))} · ${esc(sisa)}</small></div>
      <div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" style="height:12px;border-radius:99px;background:var(--garis);overflow:hidden;margin-top:6px"><div style="height:100%;width:${pct}%;background:var(--${lewat ? 'merah' : 'hijau'})"></div></div></div></section>`;
  }
  function mkTerlambat(m) {
    return !!m.ajukan_terlambat || ((m.status || ST.BELUM) === ST.BELUM && Date.now() > batasMs());
  }
  function donat(grup, total) {
    const R = 56, C = 2 * Math.PI * R;
    let off = 0;
    const seg = total ? grup.filter(g => g.n > 0).map(g => {
      const len = g.n / total * C;
      const el = `<circle r="${R}" cx="90" cy="90" fill="none" stroke="var(--${g.w})" stroke-width="22" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"></circle>`;
      off += len;
      return el;
    }).join('') : '';
    return `<svg viewBox="0 0 180 180" role="img" aria-label="Diagram status, total ${total} MK">
      <circle r="${R}" cx="90" cy="90" fill="none" stroke="var(--garis)" stroke-width="22"></circle>${seg}
      <text x="90" y="88" text-anchor="middle" font-size="26" font-weight="800" fill="var(--navy)">${total}</text>
      <text x="90" y="108" text-anchor="middle" font-size="13" fill="var(--teks-2)">Total MK</text></svg>`;
  }
  function jadwalHtml(list) {
    if (!list || !list.length) return '<p class="petunjuk">Tidak ada ujian dalam 7 hari ke depan.</p>';
    return `<ul class="legenda">${list.map(x => `<li><span>${tglIndo(x.tgl)}</span><span class="n">${x.sesi} sesi · ${x.ruang} ruang</span></li>`).join('')}</ul>`;
  }
  function pengawasHtml(list) {
    if (!list.length) return '<p class="petunjuk">Tidak ada sesi ujian hari ini.</p>';
    return `<div class="tabel-wrap"><table><thead><tr><th>Jam</th><th>Mata kuliah</th><th>Ruang</th><th>Pengawas</th><th>Presensi</th></tr></thead><tbody>
      ${list.map(p => `<tr><td>${esc(p.mulai)}–${esc(p.selesai)}</td><td>${esc(p.mk)}</td><td>${esc(p.ruang)}</td><td>${esc(p.pengawas || '—')}</td><td>${esc(p.presensi)}</td></tr>`).join('')}
      </tbody></table></div>`;
  }
  /** Hitung ulang ringkasan dari S.mk untuk satu prodi (client), supaya semua angka dan kartu ikut berubah. */
  function saringProdiDas(d, fp) {
    const mk = S.mkNyata.filter(m => m.prodi === fp), st = {};
    let terlambat = 0;
    mk.forEach(m => { const x = m.status || ST.BELUM; st[x] = (st[x] || 0) + 1; if (mkTerlambat(m)) terlambat++; });
    const ids = new Set(mk.map(m => m.id_mk)), tahan = (d.tertahan || []).filter(t => t.prodi === fp);
    return Object.assign({}, d, { total: mk.length, per_status: st, terlambat, per_prodi: (d.per_prodi || []).filter(p => p.prodi === fp),
      tertahan: tahan, jumlah_tertahan: tahan.length, tim_tanpa_pembuat: (d.tim_tanpa_pembuat || []).filter(t => t.prodi === fp || ids.has(t.id_mk)) });
  }
  /** Daftar MK di balik satu kartu ringkasan (mengikuti prodi terpilih), bisa diunduh Excel. */
  function daftarKpi(judul, daftar, fp) {
    const urut = daftar.slice().sort((a, b) => String(a.prodi).localeCompare(String(b.prodi)) || String(a.kode).localeCompare(String(b.kode)));
    const { el } = modal(`${judul}${fp ? ' · ' + fp : ''} (${urut.length})`, `
      <div class="baris-tombol"><button class="btn kecil" type="button" id="unduhKpi" ${urut.length ? '' : 'disabled'}>Unduh Excel</button></div>
      ${urut.length ? `<div class="tabel-wrap" style="max-height:60vh;overflow:auto"><table><thead><tr><th>Kode</th><th>Mata kuliah</th><th>Prodi</th><th>Dosen</th><th>Status</th><th></th></tr></thead><tbody>
        ${urut.map(m => `<tr><td><b>${esc(m.kode)}</b></td><td>${esc(m.nama)}</td><td>${esc(m.prodi)}</td><td>${esc(m.dosen || 'belum ditetapkan')}</td><td>${lencana(m.status)}${mkTerlambat(m) ? ' <span class="lencana merah">Terlambat</span>' : ''}</td><td><a class="btn kecil" href="#/mk/${esc(m.id_mk)}" data-tutup>Buka</a></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="petunjuk">Tidak ada mata kuliah.</p>'}`);
    const u = el.querySelector('#unduhKpi');
    if (u) u.onclick = () => SIUJI_XLSX.unduh(`${judul}${fp ? ' ' + fp : ''} ${new Date().toISOString().slice(0, 10)}.xlsx`.replace(/[^\w .-]+/g, '').replace(/\s+/g, ' '), [
      { nama: 'Daftar MK', kolom: [{ judul: 'Kode', lebar: 12 }, { judul: 'Mata kuliah', lebar: 36 }, { judul: 'Prodi', lebar: 8 }, { judul: 'Dosen', lebar: 36 }, { judul: 'Status', lebar: 20 }, { judul: 'Terlambat', lebar: 11 }],
        baris: urut.map(m => [m.kode, m.nama, m.prodi, m.dosen || '', m.status || ST.BELUM, mkTerlambat(m) ? 'Ya' : '']) }]);
  }
  function gambarRingkasan(d) {
    const d0 = d, daftarProdi = [...new Set(S.mkNyata.map(m => m.prodi).filter(Boolean))].sort();
    if (S.fProdi && !daftarProdi.includes(S.fProdi)) S.fProdi = '';
    const fp = daftarProdi.length > 1 ? (S.fProdi || '') : '';
    if (fp) d = saringProdiDas(d0, fp);
    const s = d.per_status || {};
    const total = d.total || 0;
    const grup = GRUP.map(g => ({ ...g, n: g.st.reduce((a, x) => a + (s[x] || 0), 0) }));
    const belum = s[ST.BELUM] || 0;
    const sisa = sisaBatas();
    if ($('#peringatan')) $('#peringatan').innerHTML = `
      <div class="peringatan merah"><small>Batas pengajuan</small><b>${tglWaktuBatas()}</b>${sisa ? `<small>${esc(sisa)}</small>` : ''}</div>
      ${d.terlambat ? `<div class="peringatan kuning"><small>Terlambat</small><b>${d.terlambat} MK belum diajukan</b></div>` : ''}
      ${(d.tim_tanpa_pembuat || []).length ? `<button type="button" class="peringatan kuning" data-ke-tim style="border:0;text-align:left;cursor:pointer;color:inherit"><small>MK tim</small><b>${d.tim_tanpa_pembuat.length} belum ada pembuat soal</b></button>` : ''}`;
    const keTim = $('[data-ke-tim]'); if (keTim) keTim.onclick = () => { const k = $('#kartuTimTanpa'); if (k) k.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    const kpi = (w, angka, ket, sub, kode) => `<button type="button" class="kartu kartu-stat ${w}" data-kpi="${kode}" style="cursor:pointer;text-align:left;font:inherit;color:inherit;width:100%" aria-label="${esc(ket)}: ${angka}. Ketuk untuk melihat daftar"><span class="ket">${ket}</span>
      <span class="angka">${angka}</span>${sub ? `<span class="ket">${sub}</span>` : ''}<span class="ket" style="font-weight:400">Ketuk untuk daftar</span></button>`;
    const prodi = (d.per_prodi || []).map(p => {
      const pct = p.total ? Math.round((p.sudah / p.total) * 100) : 0;
      const segs = GRUP.map(g => {
        const n = g.st.reduce((a, x) => a + ((p.status || {})[x] || 0), 0);
        return n ? `<i style="width:${(n / p.total * 100).toFixed(2)}%;background:var(--${g.w})" title="${esc(g.nama)}: ${n}"></i>` : '';
      }).join('');
      return `<div class="prodi-blok"><div class="atas"><span>${esc(p.prodi)}</span><small>${p.sudah} / ${p.total} MK · ${pct}%</small></div>
        <div class="prodi-seg" role="img" aria-label="${esc(p.prodi)}, ${pct}% sudah diajukan">${segs}</div></div>`;
    }).join('') || '<p class="petunjuk">Belum ada MK yang bisa Anda lihat.</p>';
    const legenda = `<div class="bar-legenda">${GRUP.map(g => `<span><i style="background:var(--${g.w})"></i>${esc(g.nama)}</span>`).join('')}</div>`;
    const daftarLegenda = `<ul class="legenda">${grup.filter(g => g.n > 0).map(g => `<li><i style="background:var(--${g.w})"></i><span>${esc(g.nama)}</span><span class="n">${g.n}</span></li>`).join('') || '<li>Belum ada data.</li>'}</ul>`;
    const lama = t => {
      const x = new Date(t.diajukan);
      if (!t.diajukan || isNaN(x)) return '—';
      const jam = Math.floor((Date.now() - x.getTime()) / 3600000);
      return jam >= 24 ? Math.floor(jam / 24) + ' hari' : jam + ' jam';
    };
    const tertahan = (d.tertahan || []).length
      ? `<div class="tabel-wrap"><table><thead><tr><th>Kode</th><th>Mata kuliah</th><th>Prodi</th><th>Tahap</th><th>Menunggu</th><th>Diajukan</th></tr></thead><tbody>
        ${d.tertahan.map(t => `<tr><td><b>${esc(t.kode)}</b></td><td>${esc(t.nama)}</td><td>${esc(t.prodi)}</td><td>${lencana(t.status)}</td><td>${lama(t)}</td><td>${waktuIndo(t.diajukan)}</td></tr>`).join('')}
        </tbody></table></div>`
      : '<p class="petunjuk">Tidak ada MK yang tertahan.</p>';
    $('#ringkasan').innerHTML = `
      ${daftarProdi.length > 1 ? `<div class="baris-tombol" style="margin-bottom:10px"><label>Tampilkan<select id="fProdiDas"><option value="">Semua prodi</option>${daftarProdi.map(x => `<option ${x === fp ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div>` : ''}
      <div class="kisi kisi-4" style="margin-bottom:14px">
        ${kpi('biru', total, 'Total MK', '', 'total')}
        ${kpi('kuning', grup[1].n, 'Menunggu verifikasi', '', 'tunggu')}
        ${kpi('merah', belum, 'Belum diajukan', `Terlambat: ${d.terlambat || 0}`, 'belum')}
        ${kpi('hijau', grup[3].n, 'Diterima / siap amplop', '', 'terima')}
      </div>
${(d.tim_tanpa_pembuat || []).length ? `<section class="kartu" id="kartuTimTanpa" style="margin-bottom:14px;border-color:var(--kuning)"><h2>MK tim belum ada pembuat soal (${d.tim_tanpa_pembuat.length})</h2>
        <p class="petunjuk">Dosennya lebih dari satu dan belum ada yang ditunjuk atau mengunggah. Buka MK untuk menetapkan pembuat soal.</p>
        <div class="tabel-wrap"><table><thead><tr><th>Kode</th><th>Mata kuliah</th><th>Prodi</th><th>Tim</th><th></th></tr></thead><tbody>
        ${d.tim_tanpa_pembuat.map(t => `<tr><td><b>${esc(t.kode)}</b></td><td>${esc(t.nama)}</td><td>${esc(t.prodi)}</td><td>${esc(t.tim.join(', '))}</td><td><a class="btn kecil" href="#/mk/${esc(t.id_mk)}">Tetapkan</a></td></tr>`).join('')}
        </tbody></table></div></section>` : ''}
      ${targetAmplopHtml(d.target_amplop)}
      <div class="kisi kisi-2" style="margin-bottom:14px">
        <section class="kartu"><h2>Ringkasan status soal</h2>
          <div class="donat-wrap">${donat(grup, total)}${daftarLegenda}</div></section>
        <section class="kartu"><h2>Posisi soal per prodi</h2>${legenda}${prodi}</section>
      </div>
      <div class="kisi kisi-2" style="margin-top:14px">
        <section class="kartu"><h2>Jadwal ujian 7 hari ke depan</h2>${jadwalHtml(d.jadwal_minggu)}</section>
        ${d.pengawas_hari ? `<section class="kartu"><h2>Pengawas hari ini (${d.pengawas_hari.length} sesi)</h2>${pengawasHtml(d.pengawas_hari)}</section>` : ''}
      </div>
      <section class="kartu" style="margin-top:14px"><h2>Tertahan di mana? (${d.jumlah_tertahan || 0} MK)</h2>${tertahan}</section>
`;
    const pf = $('#fProdiDas'); if (pf) pf.onchange = () => { S.fProdi = pf.value; gambarRingkasan(d0); };
    const mkF = S.mkNyata.filter(m => !fp || m.prodi === fp), st = m => m.status || ST.BELUM;
    $$('[data-kpi]', $('#ringkasan')).forEach(b => b.onclick = () => {
      const k = b.dataset.kpi;
      if (k === 'total') return daftarKpi('Semua MK', mkF, fp);
      if (k === 'tunggu') return daftarKpi('Menunggu verifikasi', mkF.filter(m => GRUP[1].st.includes(st(m))), fp);
      if (k === 'belum') return daftarKpi('Belum diajukan', mkF.filter(m => st(m) === ST.BELUM), fp);
      return daftarKpi('Diterima dan siap amplop', mkF.filter(m => GRUP[3].st.includes(st(m))), fp);
    });
  }

  /* ---------- Dasbor per peran (Beranda dan ringkasan di atas menu) ---------- */
  const DAS_TUTUP_KEY = 'siuji_das_tutup';
  function muatDasbor(onSegar) { return API.baca('dasbor', {}, onSegar); }
  const angkaID = n => Number(n || 0).toLocaleString('id-ID');
  const desimal = n => String(n).replace('.', ',');
  const lamaJam = h => h === null || h === undefined ? '—' : h < 24 ? desimal(h) + ' jam' : desimal(Math.round(h / 24 * 10) / 10) + ' hari';
  const kpiDas = (w, angka, ket, sub) => `<div class="kartu kartu-stat ${w || ''}"><span class="ket">${ket}</span>
    <span class="angka">${angka}</span>${sub ? `<span class="ket">${sub}</span>` : ''}</div>`;
  function meterPlafon(biaya, plafon) {
    if (!(plafon > 0)) return '';
    const pct = Math.round(biaya / plafon * 100), w = pct > 100 ? 'merah' : pct >= 90 ? 'kuning' : 'hijau';
    return `<div class="meter-plafon" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(pct, 100)}" aria-label="Terpakai ${pct}% dari plafon">
      <i style="width:${Math.min(pct, 100)}%;background:var(--${w})"></i></div><small class="petunjuk">${pct}% dari plafon</small>`;
  }
  /** Kartu total biaya terhadap plafon: status (di bawah / melebihi / belum diatur), selisih, dan meteran. */
  function kartuPlafon(judul, biaya, plafon, status, ket) {
    const w = { 'Di bawah plafon': 'hijau', 'Melebihi plafon': 'merah', 'Menunggu naskah': 'biru' }[status] || 'abu';
    const selisih = status === 'Menunggu naskah' ? 'perkiraan sementara memakai kuota penuh (= plafon)'
      : plafon > 0 ? (biaya > plafon ? 'lebih ' + rp(biaya - plafon) : 'sisa ' + rp(plafon - biaya)) : 'plafon belum diisi Admin Keuangan';
    return `<section class="kartu"><h2>${esc(judul)}</h2>
      <div class="pita ${w}"><span>${esc(status)}<small>${esc(selisih)}</small></span></div>
      <div class="plafon-angka"><div><span class="ket">Total</span><b>${rp(biaya)}</b></div><div><span class="ket">Plafon</span><b>${plafon > 0 ? rp(plafon) : '—'}</b></div></div>
      ${meterPlafon(biaya, plafon)}${ket ? `<p class="petunjuk">${ket}</p>` : ''}</section>`;
  }
  function htmlDasbor(jenis, d) {
    if (!d) return '';
    if (jenis === 'cetak') return d.cetak ? dasborCetakHtml(d.cetak) : '';
    if (jenis === 'pengawas') return d.pengawas ? dasborPengawasHtml(d.pengawas) : '';
    if (jenis === 'anggaran') return d.cetak ? dasborAnggaranHtml(d) : '';
    if (jenis === 'saya') return d.saya ? dasborSayaHtml(d.saya) : '';
    if (jenis === 'mutu') return d.mutu ? dasborMutuHtml(d.mutu) : '';
    return '';
  }
  function dasborCetakHtml(d) {
    const tanpaHarga = !(d.harga > 0);
    const dasar = !d.belum.mk ? '' : d.belum.dasar === 'batas' ? `batas ${d.batas_manual} lembar per naskah (diisi Keuangan)` : d.belum.dasar === 'rata-rata' ? `rata-rata ${desimal(d.belum.hal_est)} halaman dari naskah yang sudah masuk`
      : d.belum.dasar === 'kuota' ? `kuota ${d.kuota} lembar per naskah (belum ada naskah yang masuk)` : '';
    const ket = tanpaHarga ? 'Harga per lembar belum diisi, jadi biaya masih Rp 0.' : `Harga ${rp(d.harga)} per lembar · cadangan ${d.cadangan} eksemplar per kelas.`;
    const baris = (nama, x, tebal) => { const t = tebal ? 'th' : 'td';
      return `<tr><${t}>${nama}</${t}><${t} class="angka-kanan">${angkaID(x.mk)}</${t}><${t} class="angka-kanan">${angkaID(x.eks)}</${t}><${t} class="angka-kanan">${angkaID(x.lembar)}</${t}><${t} class="angka-kanan">${rp(x.biaya)}</${t}></tr>`; };
    const alurList = [[ST.COCOK, 'Menunggu dicocokkan'], [ST.SIAP, 'Siap cetak'], [ST.PAKET, 'Dalam paket'], [ST.DICETAK, 'Sudah dicetak'], [ST.DITERIMA, 'Diterima'], [ST.AMPLOP, 'Siap amplop']];
    const sebelum = d.mk - alurList.reduce((a, [k]) => a + (d.alur[k] || 0), 0);
    return `<div class="kisi kisi-2" style="margin-bottom:14px">
        ${kartuPlafon('Anggaran cetak', d.total_biaya, d.plafon, d.status, ket)}
        <section class="kartu"><h2>Rincian perhitungan</h2>
          <div class="tabel-wrap"><table><thead><tr><th></th><th class="angka-kanan">MK</th><th class="angka-kanan">Eksemplar</th><th class="angka-kanan">Lembar</th><th class="angka-kanan">Biaya</th></tr></thead><tbody>
            ${baris('Naskah sudah masuk', d.sudah)}${baris('Perkiraan naskah belum masuk', d.belum)}
            ${baris('Total', { mk: d.mk, eks: d.total_eks, lembar: d.total_lembar, biaya: d.total_biaya }, true)}</tbody></table></div>
          ${dasar ? `<p class="petunjuk">Perkiraan memakai ${dasar}.</p>` : ''}
          ${d.kuota && d.harga ? `<p class="petunjuk">Bila semua MK memakai penuh ${d.kuota} lembar: ${angkaID(d.maks.lembar)} lembar = ${rp(d.maks.biaya)}.</p>` : ''}
          <p class="petunjuk">Tiap tambahan 1 eksemplar cadangan per kelas ≈ +${angkaID(d.per_cadangan.eks)} eksemplar · +${angkaID(d.per_cadangan.lembar)} lembar · +${rp(d.per_cadangan.biaya)}. MK yang sudah dicocokkan tidak berubah.</p>
        </section></div>
      <div class="kisi kisi-4" style="margin-bottom:14px">
        ${kpiDas('biru', angkaID(d.mk), 'MK dicetak', d.tanpa_cetak ? `Tanpa cetak: ${d.tanpa_cetak}` : '')}
        ${kpiDas('', angkaID(d.total_eks), 'Total eksemplar', `Cadangan ${d.cadangan}/kelas`)}
        ${kpiDas('', angkaID(d.total_lembar), 'Total lembar')}
        ${kpiDas('', d.kuota ? angkaID(d.kuota) : '—', 'Kuota per naskah', d.batas_manual ? 'lembar · batas Keuangan' : 'lembar · otomatis')}
      </div>
      <div class="kisi kisi-2">
        <section class="kartu"><h2>Alur cetak</h2><ul class="legenda">
          <li><span>Belum sampai tahap cetak</span><span class="n">${sebelum}</span></li>
          ${alurList.map(([k, n]) => `<li><span>${n}</span><span class="n">${d.alur[k] || 0}</span></li>`).join('')}</ul></section>
        <section class="kartu"><h2>Per prodi</h2><div class="tabel-wrap"><table><thead><tr><th>Prodi</th><th class="angka-kanan">MK</th><th class="angka-kanan">Eksemplar</th><th class="angka-kanan">Lembar</th><th class="angka-kanan">Biaya</th><th class="angka-kanan">Naskah belum masuk</th></tr></thead><tbody>
          ${d.per_prodi.map(p => `<tr><td><b>${esc(p.prodi)}</b></td><td class="angka-kanan">${p.mk}</td><td class="angka-kanan">${angkaID(p.eks)}</td><td class="angka-kanan">${angkaID(p.lembar)}</td><td class="angka-kanan">${rp(p.biaya)}</td><td class="angka-kanan">${p.belum}</td></tr>`).join('') || '<tr><td colspan="6">Belum ada MK.</td></tr>'}
          </tbody></table></div></section>
      </div>`;
  }
  const STATUS_JADWAL_PG = { Terbit: 'Terbit', Draf: 'Draf (belum terbit)', Diajukan: 'Menunggu persetujuan', Disetujui: 'Disetujui, belum terbit', Ditolak: 'Ditolak', 'Belum ada': 'Belum ada draf' };
  function dasborPengawasHtml(d) {
    const r = d.ringkas, h = d.hari_ini;
    const ket = `${angkaID(d.orang_hari)} orang-hari × ${rp(d.tarif)} · status jadwal: ${esc(STATUS_JADWAL_PG[d.status] || d.status)}`;
    const hariIni = !h.total ? '<p class="petunjuk">Tidak ada sesi ujian hari ini.</p>'
      : `<p><b>${h.hadir}</b> dari ${h.terisi} sesi sudah presensi${h.total > h.terisi ? ` · <span style="color:var(--merah)">${h.total - h.terisi} ruang tanpa pengawas</span>` : ''}.</p>
        ${h.belum.length ? `<div class="tabel-wrap"><table><thead><tr><th>Jam</th><th>Ruang</th><th>Pengawas belum hadir</th></tr></thead><tbody>
          ${h.belum.map(b => `<tr><td>${esc(b.mulai)}</td><td>${esc(b.ruang)}</td><td>${esc(b.pengawas)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="petunjuk">Semua sesi yang sudah mulai sudah presensi.</p>'}`;
    const tanda = t => t === 'tinggi' ? ' <span class="lencana merah">beban tinggi</span>' : t === 'rendah' ? ' <span class="lencana kuning">beban rendah</span>' : '';
    return `<div class="kisi kisi-2" style="margin-bottom:14px">
        ${kartuPlafon('Anggaran honor pengawas', d.biaya, d.plafon, d.status_plafon, ket)}
        <section class="kartu"><h2>Hari ini · ${tglIndo(h.tgl)}</h2>${hariIni}</section></div>
      <div class="kisi kisi-4" style="margin-bottom:14px">
        ${kpiDas('biru', r.pengawas, 'Pengawas', `Rata-rata ${desimal(d.rata)} sesi/orang`)}
        ${kpiDas('', `${r.sesi_terisi}<small style="font-size:15px;color:var(--teks-2)"> / ${r.sesi_total}</small>`, 'Sesi terisi')}
        ${kpiDas(r.kosong ? 'merah' : '', r.kosong, 'Ruang kosong')}
        ${kpiDas(r.belum_konfirmasi ? 'kuning' : '', r.belum_konfirmasi, 'Belum konfirmasi')}
      </div>
      <section class="kartu"><div class="dok-kepala"><h2>Pengawas dan jumlah mengawas</h2>
          <label class="sr" for="cariPgDas">Cari nama pengawas</label><input id="cariPgDas" data-cari-pg type="search" placeholder="Cari nama…" style="max-width:220px"></div>
        <div class="tabel-wrap"><table><thead><tr><th>Nama</th><th>Jenis</th><th>Unit / prodi</th><th class="angka-kanan">Hari</th><th class="angka-kanan">Sesi</th><th class="angka-kanan">Hadir</th><th class="angka-kanan">Belum konfirmasi</th></tr></thead><tbody>
          ${d.orang.map(p => `<tr data-nama-pg="${esc(String(p.nama).toLowerCase())}"><td><b>${esc(p.nama)}</b>${tanda(p.tanda)}</td><td>${esc(p.jenis)}</td><td>${esc(p.unit)}</td>
            <td class="angka-kanan">${p.hari}</td><td class="angka-kanan">${p.sesi}</td><td class="angka-kanan">${p.hadir}</td><td class="angka-kanan">${p.belum_konfirmasi || ''}</td></tr>`).join('') || '<tr><td colspan="7">Belum ada pengawas di jadwal.</td></tr>'}
          </tbody></table></div></section>`;
  }
  function dasborAnggaranHtml(d) {
    const c = d.cetak, p = d.pengawas, h = d.honor;
    const plafonTotal = (c ? c.plafon : 0) + (p ? p.plafon : 0), biayaTotal = (c ? c.total_biaya : 0) + (p ? p.biaya : 0);
    return `<div class="kisi kisi-2" style="margin-bottom:14px">
        ${kartuPlafon('Anggaran cetak', c.total_biaya, c.plafon, c.status, `${angkaID(c.total_lembar)} lembar × ${rp(c.harga)} · naskah belum masuk masih perkiraan`)}
        ${p ? kartuPlafon('Anggaran honor pengawas', p.biaya, p.plafon, p.status_plafon, `${angkaID(p.orang_hari)} orang-hari × ${rp(p.tarif)} (rencana jadwal)`) : ''}
      </div>
      <div class="kisi kisi-2">
        <section class="kartu"><h2>Gabungan</h2><p>Total ${rp(biayaTotal)} dari plafon ${plafonTotal > 0 ? rp(plafonTotal) : '—'}.</p>${meterPlafon(biayaTotal, plafonTotal)}
          <p class="petunjuk">Plafon cetak dan honor tetap dinilai sendiri-sendiri.</p></section>
        ${h ? `<section class="kartu"><h2>Realisasi honor (dari presensi)</h2>
          <p>${angkaID(h.orang_hari)} orang-hari · kotor ${rp(h.kotor)} · bersih ${rp(h.bersih)}</p>
          <div class="pita ${h.final ? 'hijau' : 'kuning'}"><span>${h.final ? 'Rekap honor final' : 'Rekap honor belum final'}</span></div></section>` : ''}
      </div>`;
  }
  /** Dasbor pribadi. d boleh null (data mengawas belum tiba); bagian MK dihitung dari S.mk. */
  function dasborSayaHtml(d) {
    const dosen = d ? d.dosen : !!S.user.namaDosen;
    const mk = S.mk.filter(m => m.saya_dosen), st = m => m.status || ST.BELUM;
    const n = arr => mk.filter(m => arr.includes(st(m))).length;
    const bagMk = dosen ? `<div class="kisi kisi-4" style="margin-bottom:14px">
        ${kpiDas('biru', mk.length, 'MK saya')}
        ${kpiDas(mk.filter(perluTindakanDosen).length ? 'merah' : '', mk.filter(perluTindakanDosen).length, 'Perlu tindakan Anda', S.config.batas_soal ? esc(sisaBatas()) : '')}
        ${kpiDas('kuning', n([ST.SESPRODI, ST.KAPRODI, ST.COCOK]), 'Sedang diverifikasi')}
        ${kpiDas('hijau', n([ST.SIAP, ST.PAKET, ST.DICETAK, ST.DITERIMA, ST.AMPLOP, ST.TANPA]), 'Selesai / siap cetak')}
      </div>` : '';
    let bagPg;
    if (!d) bagPg = '<p class="petunjuk">Memuat jadwal mengawas…</p>';
    else if (!d.terbit) bagPg = '<p class="petunjuk">Jadwal pengawas belum terbit.</p>';
    else if (!d.sesi) bagPg = '<p class="petunjuk">Anda tidak terjadwal mengawas pada periode ini.</p>';
    else bagPg = `<p><b>${d.hari}</b> hari · <b>${d.sesi}</b> sesi · sudah presensi ${d.hadir} sesi${d.perkiraan_honor ? ` · perkiraan honor kotor ${rp(d.perkiraan_honor)}` : ''}</p>
      ${d.berikutnya.length ? `<div class="tabel-wrap"><table><thead><tr><th>Tanggal</th><th>Jam</th><th>Ruang</th><th>Mata kuliah</th></tr></thead><tbody>
        ${d.berikutnya.map(x => `<tr><td>${tglIndo(x.tgl)}</td><td>${esc(x.mulai)}–${esc(x.selesai)}</td><td>${esc(x.ruang)}</td><td>${esc(x.mk)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="petunjuk">Tidak ada jadwal mengawas lagi.</p>'}
      <div class="baris-tombol" style="margin-top:10px"><a class="btn" href="#/pengawas">Buka jadwal & presensi</a></div>`;
    return `${bagMk}<section class="kartu"><h2>Jadwal mengawas saya</h2>${bagPg}</section>`;
  }
  function dasborMutuHtml(rows) {
    return `<section class="kartu"><h2>Mutu verifikasi per prodi</h2>
      <div class="tabel-wrap"><table><thead><tr><th>Prodi</th><th class="angka-kanan">MK</th><th class="angka-kanan">Sudah diajukan</th><th class="angka-kanan">Terlambat</th>
        <th class="angka-kanan">Pernah direvisi</th><th class="angka-kanan">Jumlah revisi</th><th class="angka-kanan">Naskah tidak cocok</th><th class="angka-kanan">Rata-rata di Sesprodi</th><th class="angka-kanan">Rata-rata di Kaprodi</th></tr></thead><tbody>
        ${rows.map(p => `<tr><td><b>${esc(p.prodi)}</b></td><td class="angka-kanan">${p.mk}</td><td class="angka-kanan">${p.diajukan} (${p.mk ? Math.round(p.diajukan / p.mk * 100) : 0}%)</td>
          <td class="angka-kanan">${p.terlambat + p.belum_lewat}${p.belum_lewat ? ` <small class="petunjuk">(${p.belum_lewat} belum diajukan)</small>` : ''}</td>
          <td class="angka-kanan">${p.direvisi}</td><td class="angka-kanan">${p.revisi}</td><td class="angka-kanan">${p.tidak_cocok}</td>
          <td class="angka-kanan">${lamaJam(p.jam_sesprodi)}</td><td class="angka-kanan">${lamaJam(p.jam_kaprodi)}</td></tr>`).join('') || '<tr><td colspan="9">Belum ada data.</td></tr>'}
      </tbody></table></div>
      <p class="petunjuk">Rata-rata dihitung dari waktu diajukan sampai disetujui Sesprodi, dan dari Sesprodi sampai Kaprodi.</p></section>`;
  }
  /** Bagian interaktif dasbor (pencarian nama pengawas). */
  function pasangDasbor(root) {
    const cari = root.querySelector('[data-cari-pg]');
    if (cari) cari.oninput = () => {
      const q = cari.value.trim().toLowerCase();
      $$('[data-nama-pg]', root).forEach(tr => { tr.hidden = !!q && !tr.dataset.namaPg.includes(q); });
    };
  }
  /** Ringkasan di atas menu (bisa dilipat; pilihan dilipat diingat di perangkat ini). */
  function pasangDasborMenu(jenis, el) {
    const salam = el.querySelector('.salam'); if (!salam) return;
    const judul = { cetak: 'Ringkasan cetak & anggaran', pengawas: 'Ringkasan pengawas', anggaran: 'Ringkasan anggaran', saya: 'Ringkasan saya' }[jenis];
    let tutup = {}; try { tutup = JSON.parse(localStorage.getItem(DAS_TUTUP_KEY) || '{}'); } catch (x) { tutup = {}; }
    salam.insertAdjacentHTML('afterend', `<details class="das-menu" data-das="${jenis}"${tutup[jenis] ? '' : ' open'}><summary>${judul}</summary><div class="das-isi"><p class="petunjuk">Memuat…</p></div></details>`);
    const box = el.querySelector(`[data-das="${jenis}"]`);
    box.addEventListener('toggle', () => { tutup[jenis] = !box.open; try { localStorage.setItem(DAS_TUTUP_KEY, JSON.stringify(tutup)); } catch (x) { /* abaikan */ } });
    const gambar = d => {
      if (!document.body.contains(box)) return;
      const h = jenis === 'saya' && !d ? dasborSayaHtml(null) : htmlDasbor(jenis, d);
      if (!h) { box.remove(); return; }
      const isi = box.querySelector('.das-isi'); isi.innerHTML = h; pasangDasbor(isi);
    };
    if (S.dasbor) gambar(S.dasbor); else if (jenis === 'saya') gambar(null);
    muatDasbor(d2 => { S.dasbor = d2; gambar(d2); }).then(d => { S.dasbor = d; gambar(d); })
      .catch(e => { if (document.body.contains(box)) box.querySelector('.das-isi').innerHTML = `<p class="petunjuk">${esc(e.message)}</p>`; });
  }

  /* ---------- Rekap ujian: kelas, mata kuliah, dan waktunya ---------- */
  async function isiRekapUjian(el) {
    el.innerHTML = '<div class="salam"><div><h1>Rekap ujian</h1><p>Kelas, mata kuliah, dan waktu ujian.</p></div></div><div id="ruIsi"><div class="kartu">Memuat rekap…</div></div>';
    const box = $('#ruIsi', el);
    try {
      const d = await API.baca('rekap.ujian', {}, d2 => { if (S.menu === 'rekapujian' && document.body.contains(box)) gambarRekapUjian(box, d2); });
      gambarRekapUjian(box, d);
    } catch (x) { box.innerHTML = `<div class="kartu">${esc(x.message)}</div>`; }
  }
  const ruDurasi = r => { const a = keMenit(r.mulai), b = keMenit(r.selesai); return a == null || b == null || b <= a ? '' : (b - a) + ' menit'; };
  const ruUrutSem = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  function gambarRekapUjian(box, d) {
    const R = S.ru = S.ru || { tampil: 'kelas', prodi: '', sem: '', tgl: '', ruang: '', dosen: '', cari: '' };
    const semua = d.rows || [];
    if (!semua.length) { box.innerHTML = '<div class="kartu">Belum ada jadwal ujian yang bisa Anda lihat. Jadwal diimpor admin di menu Mata kuliah.</div>'; return; }
    const uniq = f => [...new Set(semua.flatMap(r => { const v = f(r); return Array.isArray(v) ? v : [v]; }).filter(Boolean))];
    const opsi = {
      prodi: uniq(r => r.prodi).sort(), sem: uniq(r => r.semester).sort(ruUrutSem), tgl: uniq(r => r.tgl).sort(),
      ruang: uniq(r => r.ruang).sort(ruUrutSem), dosen: uniq(r => r.dosen).sort((a, b) => a.localeCompare(b, 'id')),
    };
    ['prodi', 'sem', 'tgl', 'ruang', 'dosen'].forEach(k => { if (R[k] && !opsi[k].includes(R[k])) R[k] = ''; });
    const pilih = (k, label, fmt) => `<select data-ru="${k}" aria-label="${label}"><option value="">${label}: semua</option>${opsi[k].map(v => `<option value="${esc(v)}"${R[k] === v ? ' selected' : ''}>${esc(fmt ? fmt(v) : v)}</option>`).join('')}</select>`;
    const cakupan = { semua: 'Semua prodi', prodi: 'Prodi ' + (d.prodi || []).join(', '), dosen: 'Kelas yang Anda ampu' }[d.cakupan] || '';
    box.innerHTML = `
      <div class="baris-tombol" style="justify-content:space-between;margin-bottom:10px">
        <span class="petunjuk">${esc(d.periode || '')} · ${esc(cakupan)}</span>
        <span class="baris-tombol"><button class="btn" type="button" id="ruExcel">Unduh Excel</button><button class="btn" type="button" id="ruCetak">Cetak jadwal (grid)</button></span>
      </div>
      <div class="baris-tombol" role="group" aria-label="Tampilan" style="margin-bottom:10px">
        ${[['kelas', 'Per kelas'], ['mk', 'Per mata kuliah'], ['hari', 'Per hari']].map(([id, t]) => `<button class="btn kecil${R.tampil === id ? ' utama' : ''}" type="button" data-ru-tampil="${id}" aria-pressed="${R.tampil === id}">${t}</button>`).join('')}
      </div>
      <div class="filter-baris">${pilih('prodi', 'Prodi')}${pilih('sem', 'Semester')}${pilih('tgl', 'Tanggal', tglIndo)}${pilih('ruang', 'Ruang')}${pilih('dosen', 'Dosen')}
        <input type="search" id="ruCari" placeholder="Cari mata kuliah, kode, kelas" aria-label="Cari" value="${esc(R.cari)}"></div>
      <div id="ruHasil"></div>`;
    const saring = () => {
      const q = R.cari.trim().toLowerCase();
      return semua.filter(r => (!R.prodi || r.prodi === R.prodi) && (!R.sem || r.semester === R.sem) && (!R.tgl || r.tgl === R.tgl) && (!R.ruang || r.ruang === R.ruang)
        && (!R.dosen || r.dosen.includes(R.dosen)) && (!q || [r.kode, r.nama, r.kelas, r.ruang, ...r.dosen].join(' ').toLowerCase().includes(q)));
    };
    const gambar = () => {
      const rs = saring(), hasil = $('#ruHasil', box);
      const nMk = new Set(rs.map(r => r.id_mk)).size, nHari = new Set(rs.map(r => r.tgl)).size, nPes = rs.reduce((a, r) => a + (r.peserta || 0), 0);
      const stat = `<div class="kisi kisi-4" style="margin-bottom:14px">${[['Kelas', rs.length], ['Mata kuliah', nMk], ['Hari ujian', nHari], ['Peserta (kursi)', nPes]].map(([t, n]) => `<div class="kartu stat"><span class="ket">${t}</span><span class="angka">${n}</span></div>`).join('')}</div>`;
      if (!rs.length) { hasil.innerHTML = stat + '<div class="kartu">Tidak ada ujian yang cocok dengan filter.</div>'; return; }
      const dsn = r => esc(r.dosen.join(', ') || '—');
      let isi = '';
      if (R.tampil === 'kelas') {
        isi = `<div class="kartu tabel-wrap"><table><thead><tr><th>Hari, tanggal</th><th>Jam</th><th>Prodi</th><th>Sem</th><th>Kode</th><th>Mata kuliah</th><th>Kelas</th><th>Ruang</th><th>Dosen</th><th class="angka-kanan">Peserta</th></tr></thead><tbody>
          ${rs.map(r => `<tr><td>${tglIndo(r.tgl)}</td><td>${esc(r.mulai)}–${esc(r.selesai)}<br><small class="petunjuk">${ruDurasi(r)}</small></td><td>${esc(r.prodi)}</td><td>${esc(r.semester || '—')}</td><td>${esc(r.kode)}</td><td>${esc(r.nama)}</td><td>${esc(r.kelas)}</td><td>${esc(r.ruang)}</td><td>${dsn(r)}</td><td class="angka-kanan">${r.peserta || ''}</td></tr>`).join('')}</tbody></table></div>`;
      } else if (R.tampil === 'mk') {
        const g = ruPerMk(rs);
        isi = `<div class="kartu tabel-wrap"><table><thead><tr><th>Prodi</th><th>Sem</th><th>Kode</th><th>Mata kuliah</th><th class="angka-kanan">Kelas</th><th class="angka-kanan">Peserta</th><th>Waktu</th><th>Ruang</th><th>Dosen</th></tr></thead><tbody>
          ${g.map(x => `<tr><td>${esc(x.prodi)}</td><td>${esc(x.semester || '—')}</td><td>${esc(x.kode)}</td><td>${esc(x.nama)}</td><td class="angka-kanan">${x.kelas.length}</td><td class="angka-kanan">${x.peserta}</td><td>${x.slot.map(t => { const [tg, jm] = t.split('|'); return `${tglIndo(tg)}<br><small class="petunjuk">${esc(jm)}</small>`; }).join('<br>')}</td><td>${esc(x.ruang.join(', '))}</td><td>${esc(x.dosen.join(', ') || '—')}</td></tr>`).join('')}</tbody></table></div>`;
      } else {
        const hari = [...new Set(rs.map(r => r.tgl))].sort();
        isi = hari.map(t => {
          const L = rs.filter(r => r.tgl === t);
          return `<section class="kartu" style="margin-bottom:14px"><h2>${tglIndo(t)}</h2><p class="petunjuk">${L.length} kelas · ${new Set(L.map(r => r.id_mk)).size} mata kuliah · ${L.reduce((a, r) => a + (r.peserta || 0), 0)} peserta · ${new Set(L.map(r => r.ruang)).size} ruang</p>
            <div class="tabel-wrap"><table><thead><tr><th>Jam</th><th>Prodi</th><th>Sem</th><th>Kode</th><th>Mata kuliah</th><th>Kelas</th><th>Ruang</th><th>Dosen</th><th class="angka-kanan">Peserta</th></tr></thead><tbody>
            ${L.map(r => `<tr><td>${esc(r.mulai)}–${esc(r.selesai)}</td><td>${esc(r.prodi)}</td><td>${esc(r.semester || '—')}</td><td>${esc(r.kode)}</td><td>${esc(r.nama)}</td><td>${esc(r.kelas)}</td><td>${esc(r.ruang)}</td><td>${dsn(r)}</td><td class="angka-kanan">${r.peserta || ''}</td></tr>`).join('')}</tbody></table></div></section>`;
        }).join('');
      }
      hasil.innerHTML = stat + isi;
    };
    $$('[data-ru]', box).forEach(x => x.onchange = () => { R[x.dataset.ru] = x.value; gambar(); });
    $('#ruCari', box).oninput = e => { R.cari = e.target.value; gambar(); };
    $$('[data-ru-tampil]', box).forEach(b => b.onclick = () => { R.tampil = b.dataset.ruTampil; $$('[data-ru-tampil]', box).forEach(x => { const on = x === b; x.classList.toggle('utama', on); x.setAttribute('aria-pressed', on); }); gambar(); });
    $('#ruExcel', box).onclick = () => unduhRekapUjian(saring(), d);
    $('#ruCetak', box).onclick = () => { const rs = saring(); if (!rs.length) return pesan('Tidak ada jadwal untuk dicetak.', true); cetakJadwalGrid(rs, d.periode); };
    gambar();
  }
  /** Satu baris per mata kuliah (gabungan semua kelasnya). */
  function ruPerMk(rs) {
    const g = {};
    rs.forEach(r => {
      const x = g[r.id_mk] = g[r.id_mk] || { prodi: r.prodi, semester: r.semester, kode: r.kode, nama: r.nama, kelas: [], peserta: 0, slot: new Set(), ruang: new Set(), dosen: new Set() };
      x.kelas.push(r.kelas); x.peserta += r.peserta || 0; x.slot.add(`${r.tgl}|${r.mulai}–${r.selesai}`); x.ruang.add(r.ruang); r.dosen.forEach(n => x.dosen.add(n));
    });
    return Object.values(g).map(x => Object.assign(x, { slot: [...x.slot].sort(), ruang: [...x.ruang].sort(ruUrutSem), dosen: [...x.dosen] }))
      .sort((a, b) => a.prodi.localeCompare(b.prodi) || ruUrutSem(a.semester, b.semester) || a.kode.localeCompare(b.kode, 'id', { numeric: true }));
  }
  function unduhRekapUjian(rs, d) {
    if (!window.SIUJI_XLSX) return pesan('Pengunduh Excel belum termuat. Muat ulang halaman.', true);
    if (!rs.length) return pesan('Tidak ada data untuk diunduh.', true);
    const hariIni = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    SIUJI_XLSX.unduh(`Rekap ujian ${(d.periode || '').replace(/\//g, '-').replace(/[^\w .-]+/g, '')} ${hariIni}.xlsx`.replace(/\s+/g, ' '), [
      { nama: 'Per kelas', kolom: [{ judul: 'Tanggal', lebar: 12 }, { judul: 'Mulai', lebar: 8 }, { judul: 'Selesai', lebar: 8 }, { judul: 'Durasi (menit)', lebar: 14 }, { judul: 'Prodi', lebar: 8 }, { judul: 'Semester', lebar: 9 }, { judul: 'Kode', lebar: 12 }, { judul: 'Mata kuliah', lebar: 34 }, { judul: 'Kelas', lebar: 9 }, { judul: 'Ruang', lebar: 12 }, { judul: 'Dosen', lebar: 34 }, { judul: 'Peserta', lebar: 9 }],
        baris: rs.map(r => { const a = keMenit(r.mulai), b = keMenit(r.selesai); return [r.tgl, r.mulai, r.selesai, a != null && b != null && b > a ? b - a : '', r.prodi, r.semester, r.kode, r.nama, r.kelas, r.ruang, r.dosen.join('; '), r.peserta || '']; }) },
      { nama: 'Per mata kuliah', kolom: [{ judul: 'Prodi', lebar: 8 }, { judul: 'Semester', lebar: 9 }, { judul: 'Kode', lebar: 12 }, { judul: 'Mata kuliah', lebar: 34 }, { judul: 'Jumlah kelas', lebar: 12 }, { judul: 'Peserta', lebar: 9 }, { judul: 'Waktu', lebar: 40 }, { judul: 'Ruang', lebar: 20 }, { judul: 'Dosen', lebar: 34 }],
        baris: ruPerMk(rs).map(x => [x.prodi, x.semester, x.kode, x.nama, x.kelas.length, x.peserta, x.slot.map(t => t.replace('|', ' ')).join('; '), x.ruang.join(', '), x.dosen.join('; ')]) },
      { nama: 'Per hari', kolom: [{ judul: 'Tanggal', lebar: 12 }, { judul: 'Jumlah kelas', lebar: 12 }, { judul: 'Jumlah mata kuliah', lebar: 18 }, { judul: 'Jumlah ruang', lebar: 13 }, { judul: 'Peserta', lebar: 9 }],
        baris: [...new Set(rs.map(r => r.tgl))].sort().map(t => { const L = rs.filter(r => r.tgl === t); return [t, L.length, new Set(L.map(r => r.id_mk)).size, new Set(L.map(r => r.ruang)).size, L.reduce((a, r) => a + (r.peserta || 0), 0)]; }) },
    ]);
    pesan('Excel terunduh.');
  }
  /** Cetak jadwal berbentuk grid (hari + jam × kelas), satu halaman per prodi dan semester. */
  function cetakJadwalGrid(rs, periode) {
    const grup = {};
    rs.forEach(r => { const k = r.prodi + '|' + (r.semester || ''); (grup[k] = grup[k] || []).push(r); });
    const kunci = Object.keys(grup).sort((a, b) => { const [pa, sa] = a.split('|'), [pb, sb] = b.split('|'); return pa.localeCompare(pb) || ruUrutSem(sa, sb); });
    const kini = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
    const halaman = kunci.map(k => {
      const [prodi, sem] = k.split('|'), L = grup[k];
      const kelasList = [...new Set(L.map(r => r.kelas))].sort(ruUrutSem);
      const slot = [...new Set(L.map(r => `${r.tgl}|${r.mulai}–${r.selesai}`))].sort();
      const perTgl = {}; slot.forEach(t => { const tg = t.split('|')[0]; perTgl[tg] = (perTgl[tg] || 0) + 1; });
      const sudah = {};
      const baris = slot.map(t => {
        const [tg, jm] = t.split('|');
        const selTgl = sudah[tg] ? '' : `<th rowspan="${perTgl[tg]}" class="cj-hari">${esc(tglIndo(tg))}</th>`; sudah[tg] = 1;
        const sel = kelasList.map(kl => {
          const it = L.filter(r => r.kelas === kl && `${r.tgl}|${r.mulai}–${r.selesai}` === t);
          return `<td>${it.map(r => `<div><b>${esc(r.nama)}</b> <small>(${esc(r.kode)})</small><br><small>${esc(r.ruang)}${r.dosen.length ? ' · ' + esc(r.dosen.join(', ')) : ''}</small></div>`).join('')}</td>`;
        }).join('');
        return `<tr>${selTgl}<th class="cj-jam">${esc(jm)}</th>${sel}</tr>`;
      }).join('');
      return `<section class="cj-halaman"><h2>JADWAL ${esc((periode || 'UJIAN').toUpperCase())}</h2><h3>Program Studi ${esc(prodi)}${sem ? ' · Semester ' + esc(sem) : ''}</h3>
        <table class="cj-tabel"><colgroup><col style="width:26mm"><col style="width:22mm"></colgroup><thead><tr><th>Hari, tanggal</th><th>Jam</th>${kelasList.map(kl => `<th>Kelas ${esc(kl)}</th>`).join('')}</tr></thead><tbody>${baris}</tbody></table>
        <p class="cj-kaki">Politeknik Ketenagakerjaan · dicetak ${esc(kini)} dari SIUJI</p></section>`;
    }).join('');
    let host = document.getElementById('cetakRekap');
    if (!host) { host = document.createElement('div'); host.id = 'cetakRekap'; document.body.appendChild(host); }
    host.innerHTML = halaman;
    document.body.classList.add('mode-cetak-rekap');
    const selesai = () => { document.body.classList.remove('mode-cetak-rekap'); host.innerHTML = ''; window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);
    setTimeout(() => window.print(), 150);
  }

  /* ---------- Jadwal harian & bentrok ---------- */
  function bolehJadwalHarian() { const u = S.user || {}; return !!(u.admin || u.superAdmin || u.pengelola || u.monitor); }
  const WARNA_PRODI = { K3: 'var(--biru)', MSDM: 'var(--hijau)', RI: 'var(--ungu)' };
  const keMenit = t => { const x = String(t || '').match(/(\d{1,2})[:.](\d{2})/); return x ? (+x[1]) * 60 + (+x[2]) : null; };
  const jamTeks = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  async function isiJadwalHarian(box) {
    box.innerHTML = '<div class="kartu">Memuat jadwal…</div>';
    try {
      const d = await API.baca('jadwal.harian', {}, d2 => { if (S.menu === 'beranda' && S.tabBeranda === 'jadwal' && document.body.contains(box)) gambarJadwal(box, d2); });
      if (document.body.contains(box)) gambarJadwal(box, d);
    } catch (e) { box.innerHTML = `<div class="kartu">Jadwal tidak bisa dimuat: ${esc(e.message)}</div>`; }
  }
  function gambarJadwal(box, d) {
    const J = S.jh = S.jh || { tgl: '', prodi: '', cari: '' };
    const rows = d.rows, B = d.bentrok;
    if (!rows.length) { box.innerHTML = '<div class="kartu">Belum ada jadwal ujian. Impor jadwal di menu Mata kuliah.</div>'; return; }
    const hari = [...new Set(rows.map(r => r.tgl))].sort();
    const kini = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
    if (!hari.includes(J.tgl)) J.tgl = hari.includes(kini) ? kini : hari[0];
    const prodiList = [...new Set(rows.map(r => r.prodi).filter(Boolean))].sort();
    const kunciKls = r => r.id_mk + '|' + r.kelas;
    const tandai = {};   // kunci kelas → {ruang, dosen, gabung, mhs}
    const beri = (x, jenis) => { const k = x.id_mk + '|' + x.kelas; (tandai[k] = tandai[k] || {})[jenis] = true; };
    B.ruang.forEach(x => { beri(x.a, 'ruang'); beri(x.b, 'ruang'); });
    B.gabung.forEach(x => { beri(x.a, 'gabung'); beri(x.b, 'gabung'); });
    B.dosen.forEach(x => { rows.filter(r => r.tgl === x.tgl && (r.id_mk === x.a.id_mk || r.id_mk === x.b.id_mk) && r.dosen.some(n => n === x.dosen)).forEach(r => beri(r, 'dosen')); });
    B.mahasiswa.forEach(x => { beri(x.a, 'mhs'); beri(x.b, 'mhs'); });
    const perHari = t => ({ ruang: B.ruang.filter(x => x.tgl === t).length, dosen: B.dosen.filter(x => x.tgl === t).length, mhs: B.mahasiswa.filter(x => x.tgl === t).length });
    const q = J.cari.trim().toLowerCase();
    const cocok = r => (!J.prodi || r.prodi === J.prodi) && (!q || [r.kode, r.nama, r.kelas, r.ruang, ...r.dosen].join(' ').toLowerCase().includes(q));
    const hariIni = rows.filter(r => r.tgl === J.tgl && cocok(r));
    // jam terpadat (per 30 menit)
    let puncak = { n: 0, t: 0 };
    for (let t = 7 * 60; t < 18 * 60; t += 30) {
      const n = new Set(rows.filter(r => r.tgl === J.tgl && keMenit(r.mulai) < t + 30 && keMenit(r.selesai) > t).map(r => r.ruang)).size;
      if (n > puncak.n) puncak = { n, t };
    }
    const MULAI = 7 * 60, AKHIR = Math.ceil(Math.max(18 * 60, ...rows.map(r => keMenit(r.selesai) || 0)) / 60) * 60, SPAN = AKHIR - MULAI, NJAM = SPAN / 60;
    const pos = m => ((m - MULAI) / SPAN * 100).toFixed(2) + '%';
    const ruangHari = [...new Set(hariIni.map(r => r.ruang))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
    const baris = ruangHari.map(ru => {
      const L = hariIni.filter(r => r.ruang === ru).sort((a, b) => keMenit(a.mulai) - keMenit(b.mulai));
      const lajur = []; L.forEach(r => { let i = lajur.findIndex(e => e <= keMenit(r.mulai)); if (i < 0) { i = lajur.length; lajur.push(0); } lajur[i] = keMenit(r.selesai); r._l = i; });
      const tinggi = Math.max(1, lajur.length);
      const balok = L.map(r => {
        const t = tandai[kunciKls(r)] || {}, a = keMenit(r.mulai), b = keMenit(r.selesai);
        const kls = ['jh-balok', t.ruang ? 'jh-merah' : '', !t.ruang && t.gabung ? 'jh-gabung' : '', t.dosen ? 'jh-dosen' : '', t.mhs ? 'jh-mhs' : '', r.tanpa ? 'jh-tanpa' : ''].join(' ');
        const ket = `${r.prodi} ${r.kode} ${r.nama} · ${r.kelas} · ${r.mulai}–${r.selesai} · ${r.ruang}${r.peserta ? ' · ' + r.peserta + ' peserta' : ''}\nDosen: ${r.dosen.join(', ') || '-'}${t.ruang ? '\n⚠ Bentrok ruang' : ''}${t.gabung ? '\nUjian gabungan lintas prodi' : ''}${t.dosen ? '\n⚠ Dosen punya ujian lain di jam yang sama' : ''}${t.mhs ? '\n⚠ Bentrok mahasiswa (satu semester)' : ''}${r.tanpa ? '\nTanpa cetak' : ''}`;
        return `<button type="button" class="${kls}" data-jh-mk="${esc(r.id_mk)}" title="${esc(ket)}" aria-label="${esc(ket)}" style="left:${pos(a)};width:calc(${((b - a) / SPAN * 100).toFixed(2)}% - 3px);top:${r._l * 34 + 3}px;--c:${WARNA_PRODI[r.prodi] || 'var(--abu)'}">
          <b>${esc(r.kode || r.nama)}</b> ${esc(r.kelas)}<small>${esc(r.mulai)}–${esc(r.selesai)}</small></button>`;
      }).join('');
      return `<div class="jh-baris"><div class="jh-ruang">${esc(ru)}</div><div class="jh-trek" style="height:${tinggi * 34 + 6}px;--n:${NJAM}">${balok}</div></div>`;
    }).join('');
    const jamKepala = []; for (let t = MULAI; t <= AKHIR; t += 60) jamKepala.push(`<span style="left:${pos(t)}">${jamTeks(t).slice(0, 2)}</span>`);
    const itemBentrok = [
      ...B.ruang.filter(x => x.tgl === J.tgl).map(x => ['merah', 'Bentrok ruang', `${esc(x.ruang)}: ${esc(x.a.prodi)} ${esc(x.a.kode)} ${esc(x.a.kelas)} (${esc(x.a.mulai)}–${esc(x.a.selesai)}) dan ${esc(x.b.prodi)} ${esc(x.b.kode)} ${esc(x.b.kelas)} (${esc(x.b.mulai)}–${esc(x.b.selesai)})`]),
      ...B.mahasiswa.filter(x => x.tgl === J.tgl).map(x => ['kuning', 'Bentrok mahasiswa', `${esc(x.prodi)} semester ${esc(x.semester)}: ${esc(x.a.kode)} ${esc(x.a.nama)} (${esc(x.a.mulai)}) dan ${esc(x.b.kode)} ${esc(x.b.nama)} (${esc(x.b.mulai)})`]),
      ...B.dosen.filter(x => x.tgl === J.tgl).map(x => ['kuning', 'Dosen dua ujian', `${esc(x.dosen)}: ${esc(x.a.prodi)} ${esc(x.a.kode)} (${esc(x.a.mulai)}–${esc(x.a.selesai)}, ${esc(x.a.ruang)}) dan ${esc(x.b.prodi)} ${esc(x.b.kode)} (${esc(x.b.mulai)}–${esc(x.b.selesai)}, ${esc(x.b.ruang)})`]),
      ...B.gabung.filter(x => x.tgl === J.tgl).map(x => ['abu', 'Gabungan (wajar)', `${esc(x.ruang)}: ${esc(x.a.prodi)} ${esc(x.a.kode)} dan ${esc(x.b.prodi)} ${esc(x.b.kode)} ${esc(x.a.mulai)}–${esc(x.a.selesai)}`]),
    ];
    box.innerHTML = `
      <div class="kisi kisi-4" style="margin-bottom:14px">
        ${kpiDas('biru', angkaID(rows.length), 'Kelas ujian', `${hari.length} hari · ${new Set(rows.map(r => r.ruang)).size} ruang`)}
        ${kpiDas(B.ruang.length ? 'merah' : 'hijau', B.ruang.length, 'Bentrok ruang', B.ruang.length ? 'harus diperbaiki' : 'aman')}
        ${kpiDas(B.mahasiswa.length ? 'kuning' : '', d.semester_terisi ? B.mahasiswa.length : '—', 'Bentrok mahasiswa', d.semester_terisi ? 'MK satu semester di jam sama' : 'kolom semester belum diisi')}
        ${kpiDas(B.dosen.length ? 'kuning' : '', B.dosen.length, 'Dosen dua ujian', 'perlu diperhatikan saat atur pengawas')}
      </div>
      <section class="kartu">
        <div class="tab-peran jh-hari" role="tablist" aria-label="Pilih hari">${hari.map(t => { const h = perHari(t), n = h.ruang + h.mhs; return `<button type="button" data-jh-tgl="${t}" aria-pressed="${t === J.tgl}">${esc(tglIndo(t))} <small>${rows.filter(r => r.tgl === t).length}</small>${n ? ` <span class="jh-lencana merah">${n}</span>` : h.dosen ? ` <span class="jh-lencana kuning">${h.dosen}</span>` : ''}</button>`; }).join('')}</div>
        <div class="jh-alat">
          <label>Prodi <select id="jhProdi"><option value="">Semua</option>${prodiList.map(p => `<option${p === J.prodi ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
          <label>Cari dosen / MK / ruang <input id="jhCari" type="search" value="${esc(J.cari)}" placeholder="mis. Suseno atau 302"></label>
          <span class="petunjuk">${hariIni.length} kelas · ${ruangHari.length} ruang${puncak.n ? ` · jam terpadat ${jamTeks(puncak.t)}–${jamTeks(puncak.t + 30)} (${puncak.n} ruang)` : ''}</span>
        </div>
        <div class="jh-legenda">${prodiList.map(p => `<span><i style="background:${WARNA_PRODI[p] || 'var(--abu)'}"></i>${esc(p)}</span>`).join('')}
          <span><i class="jh-li merah"></i>Bentrok ruang</span><span><i class="jh-li kuning"></i>Dosen dua ujian / bentrok mahasiswa</span><span><i class="jh-li abu"></i>Gabungan lintas prodi</span></div>
        <div class="jh-gulir"><div class="jh-grid">
          <div class="jh-baris jh-kepala"><div class="jh-ruang">Ruang</div><div class="jh-trek jh-jam">${jamKepala.join('')}</div></div>
          ${baris || '<p class="petunjuk" style="padding:12px">Tidak ada ujian yang cocok dengan filter.</p>'}
        </div></div>
        <p class="petunjuk">Arahkan kursor atau ketuk balok untuk melihat rincian. Ketuk dua kali untuk membuka MK.</p>
      </section>
      <section class="kartu" style="margin-top:14px"><h2>Temuan ${esc(tglIndo(J.tgl))} (${itemBentrok.length})</h2>
        ${itemBentrok.length ? `<ul class="jh-temuan">${itemBentrok.map(([w, j, t]) => `<li><span class="lencana ${w}">${j}</span> ${t}</li>`).join('')}</ul>` : '<p class="petunjuk">Tidak ada bentrok pada hari ini.</p>'}
        ${d.semester_terisi ? '' : '<p class="petunjuk">Bentrok mahasiswa belum bisa dicek karena kolom <b>semester_ke</b> di jadwal belum diisi. Isi kolom itu saat impor jadwal berikutnya.</p>'}
      </section>`;
    $$('[data-jh-tgl]', box).forEach(b => b.onclick = () => { J.tgl = b.dataset.jhTgl; gambarJadwal(box, d); });
    $('#jhProdi', box).onchange = e => { J.prodi = e.target.value; gambarJadwal(box, d); };
    let tunda; $('#jhCari', box).oninput = e => { clearTimeout(tunda); const v = e.target.value; tunda = setTimeout(() => { J.cari = v; gambarJadwal(box, d); const i = $('#jhCari', box); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } }, 250); };
    $$('[data-jh-mk]', box).forEach(b => b.ondblclick = () => { if (S.mk.some(m => m.id_mk === b.dataset.jhMk)) location.hash = '#/mk/' + b.dataset.jhMk; });
  }

  /* ---------- Mata kuliah ---------- */
  function isiMk(el) {
    const u = S.user;
    const tampilan = localStorage.getItem(TAMPILAN_KEY) === 'papan' ? 'papan' : 'daftar';
    const prodiOpsi = [...new Set(S.mk.map(m => m.prodi).filter(Boolean))].sort();
    el.innerHTML = `<div class="salam"><div><h1>Mata kuliah</h1>
      <p>${S.mk.length} MK yang bisa Anda lihat. Warna pita menunjukkan status.</p></div>
      <div class="baris-tombol">${bolehJadwalHarian() ? '<button type="button" class="btn" id="btnJadwalHarian">Jadwal harian &amp; bentrok</button>' : ''}${u && (u.admin || u.superAdmin) ? '<button type="button" class="btn" id="btnImporJadwal">Impor jadwal</button>' : ''}</div>
      </div>
      <div class="filter-baris">
        <div class="segmen" role="group" aria-label="Pilih tampilan">
          <button type="button" data-tampilan="daftar" aria-pressed="${tampilan === 'daftar'}">Daftar</button>
          <button type="button" data-tampilan="papan" aria-pressed="${tampilan === 'papan'}">Papan status</button>
        </div>
        <input id="cari" placeholder="Cari kode, nama MK, atau dosen" aria-label="Cari mata kuliah">
        <select id="filterProdi" aria-label="Filter prodi"><option value="">Semua prodi</option>${prodiOpsi.map(p => `<option>${esc(p)}</option>`).join('')}</select>
        <button type="button" class="btn chip-toggle" id="filterTerlambat" aria-pressed="false">Terlambat saja</button>
      </div>
      <div id="daftarMk"></div>`;
    $$('[data-tampilan]').forEach(b => b.onclick = () => { localStorage.setItem(TAMPILAN_KEY, b.dataset.tampilan); isiMk(el); });
    const gambar = () => {
      const q = $('#cari').value.toLowerCase().trim();
      const prodi = $('#filterProdi').value;
      const saja = $('#filterTerlambat').getAttribute('aria-pressed') === 'true';
      const hasil = S.mk.filter(m => (!q || [m.kode, m.nama, m.dosen, m.prodi, ...(m.kelas || []).map(k => k.dosen)].join(' ').toLowerCase().includes(q))
        && (!prodi || m.prodi === prodi) && (!saja || mkTerlambat(m)));
      const isi = $('#daftarMk');
      if (tampilan === 'papan') {
        isi.className = '';
        isi.innerHTML = papanHtml(hasil);
        $$('[data-buka]').forEach(b => b.onclick = () => bukaMkModal(b.dataset.buka));
      } else {
        isi.className = 'kisi-mk';
        isi.innerHTML = hasil.length ? hasil.map(kartuMk).join('') : '<div class="kartu">Tidak ada MK yang cocok.</div>';
        $$('[data-aksi]').forEach(b => b.onclick = () => aksiMk(b.dataset.aksi, b.dataset.id));
      }
    };
    $('#cari').oninput = gambar;
    if ($('#btnImporJadwal')) $('#btnImporJadwal').onclick = bukaImporJadwal;
    if ($('#btnJadwalHarian')) $('#btnJadwalHarian').onclick = () => {
      S.tabBeranda = 'jadwal'; try { sessionStorage.setItem(TAB_BERANDA_KEY, 'jadwal'); } catch (x) { /* abaikan */ }
      S.menu = 'beranda'; location.hash = '#/beranda'; render();
    };
    $('#filterProdi').onchange = gambar;
    $('#filterTerlambat').onclick = () => {
      const t = $('#filterTerlambat');
      t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      gambar();
    };
    gambar();
  }

  // Tahapan alur (Stitch W-04): indeks langkah untuk tiap status.
  const TAHAP = ['Dok 1 & 2', 'Sesprodi', 'Kaprodi', 'Cek Admin', 'Pool', 'Dicetak', 'Diterima', 'Siap amplop'];
  function tahapIdx(st) {
    return { [ST.BELUM]: 0, [ST.REVISI]: 0, [ST.NASKAH_FIX]: 0, [ST.SESPRODI]: 1, [ST.KAPRODI]: 2,
      [ST.NASKAH]: 3, [ST.COCOK]: 3, [ST.SIAP]: 4, [ST.PAKET]: 4, [ST.DICETAK]: 5, [ST.DITERIMA]: 6, [ST.AMPLOP]: 7 }[st] ?? 0;
  }
  function tahapHtml(st) {
    if (st === ST.TANPA) return '<p class="petunjuk">Tanpa cetak: alur percetakan dilewati.</p>';
    const aktif = tahapIdx(st);
    return `<ol class="tahap" aria-label="Tahap alur">${TAHAP.map((t, i) => `<li class="${i < aktif ? 'selesai' : i === aktif ? 'aktif' : ''}" ${i === aktif ? 'aria-current="step"' : ''}><span>${esc(t)}</span></li>`).join('')}</ol>`;
  }
  function kartuTugas(m) {
    const st = m.status || ST.BELUM;
    const jadwal = (m.kelas || []).map(k => `${tglIndo(k.tgl)} · ${esc(k.jam)} · ${esc(k.ruang)}`).join('<br>') || 'Jadwal belum diunggah';
    const peran = (m.tahap_saya ? `<span class="lencana biru">Perlu tindakan Anda: ${esc(m.tahap_saya)}</span>` : '')
      + (perluTindakanDosen(m) ? '<span class="lencana kuning">Perlu tindakan Anda</span>' : '') + `<span data-pesan-mk="${esc(m.id_mk)}"></span>`;
    return `<article class="mk tugas" aria-label="${esc(m.kode)} ${esc(m.nama)}">
      ${pitaMk(m)}</div>
      <div class="kepala">
        <b>${esc(m.kode)} · ${esc(m.nama)}</b>
        <small>${esc(m.prodi)} · ${m.sks || '—'} SKS · ${jadwal}</small>
        ${ringkasDok(m)}
        ${m.pengaju ? `<small>Pembuat soal: ${esc(m.pengaju)}${m.saya_dosen && !m.bisa_kerja ? ' · Anda hanya bisa melihat' : ''}</small>` : (m.tim && m.tim.length > 1 && m.bisa_tunjuk ? '<small style="color:var(--kuning)">MK tim: tentukan pembuat soal</small>' : '')}
        <div class="baris-tombol">${peran}${mkTerlambat(m) ? ' <span class="lencana merah">Terlambat</span>' : ''}</div>
      </div>
      ${tahapHtml(st)}
      <div class="aksi"><a class="btn kecil utama" href="#/mk/${esc(encodeURIComponent(m.id_mk))}">Buka</a></div>
    </article>`;
  }
  function isiTugas(el) {
    const daftar = S.mk.filter(m => m.saya_dosen || m.tahap_saya);
    el.innerHTML = `<div class="salam"><div><h1>Tugas saya</h1>
      <p>${daftar.length} MK yang Anda ampu atau verifikasi. ${S.config.batas_soal ? 'Batas pengajuan ' + tglWaktuBatas() + '.' : ''}</p></div></div>
      <div class="kisi-mk">${daftar.length ? daftar.map(kartuTugas).join('') : '<div class="kartu">Belum ada tugas. MK akan muncul di sini saat perlu tindakan Anda.</div>'}</div>`;
    if (S.user.namaDosen || S.user.namaTendik) pasangDasborMenu('saya', el);
  }

  /* Tim pengampu & pembuat soal (MK dengan lebih dari satu dosen): daftar nama, pilihan "Pembuat soal" di samping, tombol Tetapkan. */
  function kartuTim(m) {
    const tim = m.tim || [];
    if (tim.length < 2) return m.pengaju ? `<p class="petunjuk">Pembuat soal: <b>${esc(m.pengaju)}</b>${m.saya_dosen && !m.bisa_kerja ? ' · Anda hanya bisa melihat' : ''}</p>` : '';
    const nm = x => String(x || '').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
    const saya = tim.find(n => nm(n) === nm(S.user.namaDosen));
    const pembuat = m.pengaju ? (tim.find(n => nm(n) === nm(m.pengaju)) || m.pengaju) : '';
    const baris = tim.map(n => {
      const ini = !!pembuat && nm(n) === nm(pembuat);
      const kanan = m.bisa_tunjuk
        ? `<label class="tim-pilih"><input type="radio" name="pembuatSoal" value="${esc(n)}"${ini ? ' checked' : ''}> Pembuat soal</label>`
        : (ini ? '<span class="lencana hijau">Pembuat soal</span>' : '');
      return `<li><span>${esc(n)}${saya && nm(n) === nm(saya) ? ' <small class="petunjuk">(Anda)</small>' : ''}</span>${kanan}</li>`;
    }).join('');
    return `<section class="kartu kartu-tim"><div class="dok-kepala"><h2>Tim pengampu</h2>${pembuat ? '' : '<span class="lencana kuning">Pembuat soal belum dipilih</span>'}</div>
      <ul class="tim-daftar">${baris}</ul>
      ${m.bisa_tunjuk ? '<div class="baris-tombol"><button class="btn utama" type="button" id="btnTunjuk" disabled>Tetapkan</button></div>' : ''}
      ${m.saya_dosen && !m.bisa_kerja && pembuat ? '<p class="petunjuk">Anda hanya bisa melihat. Beri masukan lewat Pesan.</p>' : ''}</section>`;
  }
  function pasangTunjuk(el, m) {
    const b = el.querySelector('#btnTunjuk'); if (!b) return;
    const pilihan = () => (el.querySelector('input[name="pembuatSoal"]:checked') || {}).value || '';
    const awal = pilihan();
    $$('input[name="pembuatSoal"]', el).forEach(r => r.onchange = () => { b.disabled = !pilihan() || pilihan() === awal; });
    b.onclick = async () => {
      const nama = pilihan(); if (!nama) return;
      if (awal && !confirm(`Ganti pembuat soal menjadi ${nama}?`)) return;
      try {
        const r = await kerjakan(() => API.tulis('mk.tetapkanPembuat', { idMk: m.id_mk, nama }));
        pesan(`Pembuat soal: ${r.pembuat}.` + (r.terdaftar ? '' : ' Dosen ini belum terdaftar di SIUJI; minta admin mendaftarkan emailnya.'));
        await segarkan(); render();
      } catch (x) { /* pesan sudah tampil */ }
    };
  }

  // --- Detail MK (Stitch W-05): Dok 1, Dok 2, ringkasan, dan tindakan ---
  function isiDetailMk(el, idMk) {
    const m = S.mk.find(x => x.id_mk === idMk);
    if (!m) { el.innerHTML = `<div class="kartu">MK tidak ditemukan atau tidak bisa Anda lihat. <a href="#/tugas">Kembali ke Tugas saya</a></div>`; return; }
    const st = m.status || ST.BELUM;
    const bisaUbah = (m.bisa_kerja || m.bisa_kelola);
    const bisaSoal = bisaUbah && ([ST.BELUM, ST.REVISI].includes(st) || !!m.dok1_menyusul);
    const bisaNaskah = bisaUbah && [ST.BELUM, ST.REVISI, ST.NASKAH, ST.NASKAH_FIX].includes(st);
    const bisaAjukan = bisaUbah && [ST.BELUM, ST.REVISI, ST.NASKAH, ST.NASKAH_FIX].includes(st);
    const kq = infoKuota(m);
    const versiTeks = v => `<p class="petunjuk">Versi ${v.versi || 1} · ${esc(v.nama || '')} · ${waktuIndo(v.waktu)}</p>`;
    const tb = (aksi, label, utama) => `<button class="btn kecil${utama ? ' utama' : ''}" type="button" data-aksi="${aksi}" data-id="${esc(m.id_mk)}">${label}</button>`;
    const bisaPernyataan = bisaUbah && !m.soal && st !== ST.TANPA;
    const pil = m.dok1_menyusul ? m.dok1_menyusul.pilihan : '';
    const kartuDok1 = `<section class="kartu dok">
      <div class="dok-kepala"><h2>Dok 1 · Naskah Ujian Lengkap</h2>${m.soal ? '<span class="lencana hijau">Ada</span>' : pil ? '<span class="lencana kuning">Pernyataan</span>' : '<span class="lencana abu">Belum ada</span>'}</div>
      <p class="petunjuk">Soal + kunci jawaban + rubrik penilaian. PDF atau DOCX.</p>
      ${m.soal ? versiTeks(m.soal) : ''}
      ${bisaSoal ? `<p class="petunjuk" style="margin-bottom:4px"><b>① Unduh template</b>: isi soal, kunci jawaban, dan rubrik.</p><div class="baris-tombol">${tb('template', 'Unduh template')}</div>
      <p class="petunjuk" style="margin:10px 0 4px"><b>② ${m.soal ? 'Unggah versi baru bila ada perbaikan' : 'Unggah Dok 1'}</b>${bisaPernyataan ? ', atau pilih pernyataan di bawah' : ''}:</p>` : ''}
      <div class="baris-tombol">${bisaSoal ? tb('unggah-soal', m.soal ? 'Unggah versi baru' : 'Unggah Dok 1', !m.soal && !pil) : ''}${m.soal ? tb('lihat-soal', 'Lihat') : ''}</div>
      ${bisaPernyataan ? `<div class="pilihan-dok1" style="margin-top:10px;border:1px solid var(--garis);border-radius:10px;padding:10px 12px">
        <label class="baris-tombol"><input type="checkbox" data-pernyataan="menyusul" data-id="${esc(m.id_mk)}" ${pil === 'Menyusul' ? 'checked' : ''}> Kunci jawaban dan rubrik akan diserahkan paling lambat <b>21 Desember 2026 pukul 16.00 WIB</b></label>
        <label class="baris-tombol"><input type="checkbox" data-pernyataan="belum" data-id="${esc(m.id_mk)}" ${pil && pil !== 'Menyusul' ? 'checked' : ''}> <b>Belum bersedia</b> memberikan kunci jawaban dan rubrik</label>
        <p class="petunjuk" style="margin:4px 0 0">${pil ? '✓ Tersimpan. Silakan lanjut unggah Dok 2, lalu Ajukan. Hapus centang untuk membatalkan.' : 'Centang salah satu bila Dok 1 belum diunggah, lalu lanjut ke Dok 2.'}</p></div>`
      : (!m.soal && pil ? `<p class="info-kuota kuning">${pil === 'Menyusul' ? 'Kunci jawaban dan rubrik menyusul, paling lambat ' + esc(m.dok1_menyusul.tenggat) + '.' : 'Dosen belum bersedia memberikan kunci jawaban dan rubrik.'}</p>` : '')}
    </section>`;
    const kartuDok2 = `<section class="kartu dok">
      <div class="dok-kepala"><h2>Dok 2 · Naskah Ujian Cetak</h2>${m.naskah ? '<span class="lencana hijau">Ada</span>' : '<span class="lencana abu">Belum ada</span>'}</div>
      <p class="petunjuk">Soal saja, tanpa kunci jawaban dan rubrik. PDF A4. Dok 2 inilah yang dicetak. Pakai template yang sama, hapus kunci dan rubrik, lalu simpan sebagai PDF.</p>
      ${m.naskah ? versiTeks(m.naskah) : ''}
      ${m.naskah && m.naskah.ganti_admin ? `<p class="petunjuk"><span class="lencana kuning">Diganti Admin</span> ${esc(m.naskah.ganti_admin)}</p>` : ''}
      ${kq ? `<p class="info-kuota ${kq.kelas}">${esc(kq.teks)}</p>` : ''}
      <div class="baris-tombol">${bisaNaskah ? tb('unggah-naskah', m.naskah ? 'Unggah versi baru' : 'Unggah Dok 2', !m.naskah && !!m.soal) : ''}${m.naskah && m.bisa_buka ? tb('lihat-naskah', 'Lihat') : ''}${m.naskah && adminGantiDok2(m) ? tb('ganti-dok2-admin', 'Unggah Dok 2 pengganti') : ''}</div>
    </section>`;
    const blokAjukan = bisaAjukan ? `<section class="kartu ajukan-blok">
      <p class="petunjuk">${m.soal && m.naskah ? 'Dok 1 dan Dok 2 sudah ada. Periksa sekali lagi, lalu ajukan.' : m.naskah && m.dok1_menyusul ? 'Dok 2 sudah ada dan pernyataan Dok 1 sudah dipilih. Periksa sekali lagi, lalu ajukan.' : 'Unggah Dok 1 (atau pilih pernyataan) dan Dok 2, lalu ajukan. Ujian tanpa cetak boleh langsung diajukan.'}${S.config.batas_soal ? ' Batas: ' + tglWaktuBatas() + '.' : ''}</p>
      <div class="baris-tombol">${tb('ajukan', st === ST.REVISI || st === ST.NASKAH_FIX ? 'Ajukan ulang' : 'Ajukan', true)}</div>
    </section>` : '';
    const lain = tombolMk(m).filter(b => !/data-aksi="(template|unggah|unggah-soal|ajukan|lihat-soal|lihat-naskah)"/.test(b));
    el.innerHTML = `<nav class="jejak" aria-label="Lokasi"><a href="#/${S.menu === 'mk' ? 'mk' : 'tugas'}">${S.menu === 'mk' ? 'Mata kuliah' : 'Tugas saya'}</a> › <b>${esc(m.kode)}</b></nav>
      ${pitaMk(m, 'pita-besar')}
        ${m.ajukan_terlambat || mkTerlambat(m) ? '<span class="lencana merah">Terlambat</span>' : ''}</div>
      <h1 class="judul-mk">${esc(m.kode)} · ${esc(m.nama)}${m.uji ? ' <span class="lencana kuning">UJI COBA · tidak dihitung</span>' : ''}</h1>
      ${tahapHtml(st)}
      <div class="kisi kisi-2 detail-mk">
        <div class="kisi">
          ${m.catatan ? `<section class="kartu catatan-mk"><h2>Catatan pemeriksa</h2><p>${esc(m.catatan)}</p></section>` : ''}
          ${m.famili ? kartuPembagian(m) : kartuKelas(m) + kartuTim(m)}
          <div class="kisi kisi-dok">${kartuDok1}${kartuDok2}</div>
          ${kartuBa(m)}
          ${blokAjukan}
          ${lain.length ? `<section class="kartu"><h2>Tindakan lain</h2><div class="aksi">${lain.join('')}</div></section>` : ''}
        </div>
        <section class="kartu"><h2>Ringkasan MK</h2>
          <ul class="legenda">
            <li><span>Kode</span><span class="n">${esc(m.kode)}</span></li>
            <li><span>SKS</span><span class="n">${m.sks || '—'}</span></li>
            <li><span>Prodi</span><span class="n">${esc(m.prodi)}</span></li>
            <li><span>Dosen</span><span class="n">${esc(m.dosen || 'belum ditetapkan')}</span></li>
            <li><span>Bentuk ujian</span><span class="n">${esc(m.bentuk || 'Tertulis')}</span></li>
            ${m.eks_total ? `<li><span>Eksemplar</span><span class="n">${m.eks_total}</span></li>` : ''}
          </ul>
          <h2 style="margin-top:14px">Kelas & jadwal</h2>
          ${(m.kelas || []).map(k => `<p class="petunjuk">${esc(k.kelas)} · ${esc(k.peserta)} mhs · ${tglIndo(k.tgl)} ${esc(k.jam)} · ${esc(k.ruang)}</p>`).join('') || '<p class="petunjuk">Jadwal belum diunggah.</p>'}
        </section>
      </div>`;
    $$('[data-aksi]', el).forEach(b => b.onclick = () => aksiMk(b.dataset.aksi, b.dataset.id));
    $$('[data-pernyataan]', el).forEach(cb => cb.onchange = async () => {
      const pilihan = cb.checked ? cb.dataset.pernyataan : '';
      $$('[data-pernyataan]', el).forEach(x => { if (x !== cb) x.checked = false; });
      try { await kerjakan(() => API.tulis('dok1.pernyataan', { idMk: cb.dataset.id, pilihan })); pesan(pilihan ? 'Pernyataan Dok 1 tersimpan.' : 'Pernyataan Dok 1 dihapus.'); }
      catch (x) { /* pesan galat sudah tampil */ }
      await segarkan(); render();
    });
    $$('[data-ubah-kelas]', el).forEach(b => b.onclick = () => formDosenKelas(m, b.dataset.ubahKelas));
    if ($('#bPisah', el)) $('#bPisah', el).onclick = () => formPisahKelas(m);
    if ($('#bKlaim', el)) $('#bKlaim', el).onclick = () => formKlaim(m, false);
    if ($('#bKlaimAtas', el)) $('#bKlaimAtas', el).onclick = () => formKlaim(m, true);
    $$('[data-lepas]', el).forEach(b => b.onclick = () => lepasKelasMk(m, b.dataset.lepas));
    if ($('#bGabung', el)) $('#bGabung', el).onclick = () => gabungKelasMk(m);
    pasangTunjuk(el, m);
    el.insertAdjacentHTML('beforeend', `<div class="kisi kisi-2" style="margin-top:14px">
      <section class="kartu" id="pesanMk"><h2>Pesan</h2>${bisaCatatanLabel(m) ? `<form id="fCatatanLabel" class="formulir" novalidate style="margin-bottom:12px"><label>Catatan untuk label cetak, mis. sifat ujian (maks 150 karakter)<input name="teks" maxlength="150" value="${esc(m.catatan_label || '')}"></label><input type="hidden" name="pesan" value="${esc(m.catatan_label_pesan || '')}"><p class="petunjuk">${m.catatan_label ? 'Saat ini: ' + esc(m.catatan_label) : 'Belum ada catatan label.'} Pilih pesan dosen di bawah lalu klik "Jadikan catatan label", atau ketik sendiri.</p><p class="pesan-error" id="errCatatanLabel" hidden></p><div class="baris-tombol"><button class="btn utama" type="submit">Simpan catatan label</button></div></form>` : ''}<div id="pesanIsi" class="petunjuk">Memuat...</div>
        <form id="fPesan" class="formulir" novalidate><label>Tulis pesan<textarea name="isi" rows="2" maxlength="1000"></textarea></label>
        <p class="pesan-error" id="errPesan" hidden></p><div class="baris-tombol"><button class="btn utama" type="submit">Kirim</button></div></form></section>
      <section class="kartu" id="riwayatMk"><h2>Riwayat</h2><div id="riwayatIsi" class="petunjuk">Memuat...</div></section></div>`);
    const muatPesan = async () => {
      try {
        const d = await API.baca('pesan.daftar', { idMk }, d2 => { if (S.detailMk === idMk) tampilPesan(d2); });
        tampilPesan(d);
      } catch (x) { const t = $('#pesanIsi'); if (t) t.textContent = x.message; }
    };
    const tampilPesan = d => { const t = $('#pesanIsi'); if (!t) return; t.innerHTML = d.length ? d.map(x => `<p style="margin:0 0 8px;${x.saya ? 'text-align:right' : ''}"><b>${esc(x.nama)}</b> <small>${esc(waktuIndo(x.waktu))}</small><br>${esc(x.isi)}</p>${bisaCatatanLabel(m) && !x.saya ? `<button class="btn kecil" type="button" data-jadikan="${esc(x.id)}" data-isi="${esc(x.isi)}" style="margin:-4px 0 8px">Jadikan catatan label</button>` : ''}`).join('') : 'Belum ada pesan.'; };
    $('#fPesan').onsubmit = async e => {
      e.preventDefault();
      const isi = e.target.isi.value.trim(), er = $('#errPesan'); er.hidden = true;
      if (!isi) { er.textContent = 'Pesan tidak boleh kosong.'; er.hidden = false; return; }
      try { await kerjakan(() => API.tulis('pesan.kirim', { idMk, isi })); e.target.isi.value = ''; await muatPesan(); }
      catch (x) { er.textContent = x.message; er.hidden = false; }
    };
    if (bisaCatatanLabel(m)) {
      $('#pesanIsi').addEventListener('click', e => {
        const b = e.target.closest('[data-jadikan]'); if (!b) return;
        const f = $('#fCatatanLabel'); f.teks.value = String(b.dataset.isi || '').slice(0, 150); f.pesan.value = b.dataset.jadikan;
      });
      $('#fCatatanLabel').onsubmit = async e => {
        e.preventDefault();
        const f = e.target, er = $('#errCatatanLabel'); er.hidden = true;
        try { await kerjakan(() => API.tulis('catatan.label', { idMk, teks: f.teks.value, idPesan: f.pesan.value })); pesan('Catatan label disimpan.'); await segarkan(); render(); }
        catch (x) { er.textContent = x.message; er.hidden = false; }
      };
    }
    muatPesan();
    API.baca('mk.riwayat', { idMk }).then(r => { const t = $('#riwayatIsi'); if (!t) return;
      t.innerHTML = r.length ? '<ul class="riwayat">' + r.map(x => `<li><b>${esc(x.aksi)}</b> <small>${esc(waktuIndo(x.waktu))} · ${esc(x.oleh)}</small>${x.catatan ? `<br><small>${esc(x.catatan)}</small>` : ''}</li>`).join('') + '</ul>' : 'Belum ada riwayat.'; })
      .catch(x => { const t = $('#riwayatIsi'); if (t) t.textContent = x.message; });
  }

  /* ---------- Penampil PDF: bawaan peramban bila ada, kalau tidak (Chrome Android) digambar dengan PDF.js ---------- */
  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  let pdfJsMuat = null;
  function muatPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfJsMuat) return pdfJsMuat;
    pdfJsMuat = new Promise((ok, gagal) => {
      const sc = document.createElement('script');
      sc.src = PDFJS + 'pdf.min.js';
      sc.onload = () => { if (!window.pdfjsLib) { pdfJsMuat = null; return gagal(new Error('PDF.js tidak tersedia')); } window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; ok(window.pdfjsLib); };
      sc.onerror = () => { pdfJsMuat = null; gagal(new Error('PDF.js gagal dimuat')); };
      document.head.appendChild(sc);
    });
    return pdfJsMuat;
  }
  /** Tampilkan PDF dari blob URL ke wadah. Selalu ada tombol Buka di tab baru dan Unduh sebagai cadangan. */
  async function tampilPdf(wadah, url, nama, kelas) {
    const aksi = `<div class="baris-tombol" style="margin-top:8px"><a class="btn kecil" href="${url}" target="_blank" rel="noopener">Buka di tab baru</a><a class="btn kecil" href="${url}" download="${esc(nama || 'dokumen.pdf')}">Unduh</a></div>`;
    if (navigator.pdfViewerEnabled === true) { wadah.innerHTML = `<iframe class="${kelas}" src="${url}" title="Pratinjau dokumen"></iframe>${aksi}`; return; }
    wadah.innerHTML = `<p class="petunjuk" id="pdfStatus">Memuat pratinjau…</p><div class="pdf-halaman" id="pdfIsi"></div>${aksi}`;
    const isi = wadah.querySelector('#pdfIsi'), st = wadah.querySelector('#pdfStatus');
    try {
      const lib = await muatPdfJs();
      const buf = await (await fetch(url)).arrayBuffer();
      const pdf = await lib.getDocument({ data: new Uint8Array(buf) }).promise;
      const lebar = Math.max(280, (isi.clientWidth || wadah.clientWidth || 340) - 4), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      for (let i = 1; i <= pdf.numPages; i++) {
        if (!document.body.contains(isi)) return;           // modal ditutup
        st.textContent = `Memuat halaman ${i} dari ${pdf.numPages}…`;
        const hal = await pdf.getPage(i), v1 = hal.getViewport({ scale: 1 }), sk = lebar / v1.width, v = hal.getViewport({ scale: sk * dpr });
        const c = document.createElement('canvas'); c.width = Math.floor(v.width); c.height = Math.floor(v.height);
        c.style.cssText = `width:${lebar}px;height:${Math.floor(v.height / dpr)}px;display:block;margin:0 auto 8px;background:#fff`;
        isi.appendChild(c);
        await hal.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
      }
      st.textContent = `${pdf.numPages} halaman.`;
    } catch (x) {
      st.innerHTML = 'Pratinjau tidak bisa ditampilkan di perangkat ini. Pakai tombol <b>Buka di tab baru</b> atau <b>Unduh</b> di bawah.';
    }
  }

  /* ---------- Halaman split (Stitch W-06, W-07): antrean | pratinjau | keputusan ---------- */
  let urlDok = null;
  async function ambilDok(m, jenis) {
    const d = await kerjakan(() => API.panggil('dok.buka', { idMk: m.id_mk, jenis }));
    const bytes = Uint8Array.from(atob(d.b64), c => c.charCodeAt(0));
    if (urlDok) URL.revokeObjectURL(urlDok);
    urlDok = URL.createObjectURL(new Blob([bytes], { type: d.mime || 'application/octet-stream' }));
    return { url: urlDok, nama: d.nama, versi: d.versi, pdf: (d.mime || '').includes('pdf') };
  }
  async function muatPratinjau(m, jenis, wadah) {
    if (!wadah) return;
    wadah.innerHTML = '<p class="petunjuk">Memuat dokumen…</p>';
    try {
      const d = await ambilDok(m, jenis);
      if (d.pdf) await tampilPdf(wadah, d.url, d.nama, 'pratinjau-split');
      else wadah.innerHTML = `<p class="petunjuk">Pratinjau tidak tersedia. <a href="${d.url}" download="${esc(d.nama)}">Unduh berkas</a>.</p>`;
    } catch (x) { wadah.innerHTML = `<p class="petunjuk">${esc(x.message)}</p>`; }
  }
  function antreanHtml(daftar, aktif) {
    return daftar.map(x => `<button type="button" class="antre ${x.id_mk === aktif ? 'aktif' : ''}" data-pilih="${esc(x.id_mk)}">
      <span class="kode">${esc(x.kode)}${mkTerlambat(x) ? ' <span class="lencana merah">Terlambat</span>' : ''}</span>
      <span class="nama">${esc(x.nama)}</span><small>${esc(x.dosen || 'belum ditetapkan')}</small></button>`).join('');
  }
  function tataSplit(judul, sub, kiri, tengah, kanan) {
    return `<div class="salam"><div><h1>${judul}</h1><p>${sub}</p></div></div>
      <div class="split">
        <aside class="kartu split-kiri" aria-label="Antrean">${kiri}</aside>
        <section class="kartu split-tengah" aria-label="Pratinjau dokumen">${tengah}</section>
        <aside class="kartu split-kanan" aria-label="Keputusan">${kanan}</aside>
      </div>`;
  }
  function metadataHtml(m) {
    return `<ul class="legenda">
      <li><span>MK</span><span class="n">${esc(m.kode)}</span></li>
      <li><span>Dosen</span><span class="n">${esc(m.dosen || '—')}</span></li>
      <li><span>Prodi</span><span class="n">${esc(m.prodi)}</span></li>
      <li><span>Versi Dok 1</span><span class="n">${m.soal ? 'v' + m.soal.versi : m.dok1_menyusul ? (m.dok1_menyusul.pilihan !== 'Menyusul' ? 'Belum bersedia memberikan kunci & rubrik' : 'Menyusul, batas ' + esc(m.dok1_menyusul.tenggat)) : '—'}</span></li>
      <li><span>Versi Dok 2</span><span class="n">${m.naskah ? 'v' + m.naskah.versi : '—'}</span></li>
      <li><span>Halaman</span><span class="n">${m.naskah && m.naskah.halaman ? m.naskah.halaman : '—'}</span></li>
    </ul>`;
  }

  // Verifikasi (Sesprodi / Kaprodi), W-06
  function antreVerifikasi() {
    return S.mk.filter(m => (m.tahap_saya === 'Sesprodi' && m.status === ST.SESPRODI) || (m.tahap_saya === 'Kaprodi' && m.status === ST.KAPRODI));
  }
  async function isiVerifikasi(el) {
    const antre = antreVerifikasi();
    if (!antre.length) { el.innerHTML = `<div class="salam"><div><h1>Verifikasi</h1><p>Tidak ada naskah yang menunggu verifikasi Anda.</p></div></div>`; return; }
    const m = antre.find(x => x.id_mk === S.pilihVer) || antre[0];
    S.pilihVer = m.id_mk;
    S.verJenis = m.naskah && (S.verJenis === 'naskah' || !m.soal) ? 'naskah' : 'soal';
    const pemeriksa = m.tahap_saya === 'Sesprodi' || m.peran_verif === 'pemeriksa';   // Kaprodi menggantikan Sesprodi bila tahap Sesprodi dilewati
    const butir = pemeriksa ? butirUntuk(m) : [];
    const kanan = `<h2>Metadata naskah</h2>${metadataHtml(m)}
      <h2 style="margin-top:12px">${pemeriksa ? `Checklist (${butir.length} butir)${m.tahap_saya === 'Kaprodi' ? ' · menggantikan Sesprodi' : ''}` : 'Tinjauan Kaprodi'}</h2>
      ${butir.length ? butir.map((b, i) => `<label class="cek"><input type="checkbox" name="c${i}"> ${esc(b)}</label>`).join('') : '<p class="petunjuk">Buka Dok 1, lalu setujui atau minta revisi.</p>'}
      <label style="margin-top:10px">Catatan (wajib bila minta revisi)<textarea name="catatan" rows="3"></textarea></label>
      <p class="pesan-error" id="errVer" hidden></p>
      <div class="baris-tombol" style="margin-top:10px"><button class="btn utama" type="button" id="btnSetuju">Setujui</button><button class="btn bahaya" type="button" id="btnRevisi">Kembalikan</button></div>`;
    const tengah = `<div class="baris-tombol" style="margin-bottom:8px">
        ${m.soal ? `<button type="button" class="btn kecil ${S.verJenis === 'soal' ? 'utama' : ''}" data-jenis="soal">Dok 1 · Naskah lengkap</button>` : `<span class="lencana kuning">${m.dok1_menyusul && m.dok1_menyusul.pilihan !== 'Menyusul' ? 'Belum bersedia memberikan kunci & rubrik' : 'Dok 1 menyusul'}</span>`}
        ${m.naskah ? `<button type="button" class="btn kecil ${S.verJenis === 'naskah' ? 'utama' : ''}" data-jenis="naskah">Dok 2 · Naskah cetak</button>` : ''}
      </div><div id="pratinjau"></div>`;
    el.innerHTML = tataSplit('Verifikasi naskah ujian', `${antre.length} naskah menunggu tindakan Anda.`,
      `<h2>Antrean (${antre.length})</h2>${antreanHtml(antre, m.id_mk)}`, tengah, kanan);
    $$('[data-pilih]', el).forEach(b => b.onclick = () => { S.pilihVer = b.dataset.pilih; isiVerifikasi(document.getElementById('isi')); });
    $$('[data-jenis]', el).forEach(b => b.onclick = () => { S.verJenis = b.dataset.jenis; isiVerifikasi(document.getElementById('isi')); });
    muatPratinjau(m, S.verJenis, $('#pratinjau', el));
    const kirim = async aksi => {
      const f = el.querySelector('textarea[name="catatan"]');
      const checks = butir.map((_, i) => !!el.querySelector('input[name="c' + i + '"]').checked);
      const err = el.querySelector('#errVer');
      if (aksi === 'setuju' && pemeriksa && checks.some(x => !x)) { err.textContent = 'Centang semua butir checklist sebelum menyetujui.'; err.hidden = false; return; }
      if (aksi === 'revisi' && !f.value.trim()) { err.textContent = 'Tulis catatan untuk dosen.'; err.hidden = false; return; }
      try {
        await kerjakan(() => API.tulis('verifikasi', { idMk: m.id_mk, aksi, catatan: f.value, checks }));
        pesan(aksi === 'setuju' ? 'Tersetujui.' : 'Naskah dikembalikan ke dosen.');
        S.pilihVer = null;
        await segarkan(); render();
      } catch (x) { err.textContent = x.message; err.hidden = false; }
    };
    el.querySelector('#btnSetuju').onclick = () => kirim('setuju');
    el.querySelector('#btnRevisi').onclick = () => kirim('revisi');
  }

  // Cocokkan naskah (admin akademik), W-07
  async function isiCocokkan(el) {
    const antre = S.mk.filter(m => m.status === ST.COCOK);
    if (!antre.length) { el.innerHTML = `<div class="salam"><div><h1>Cocokkan naskah</h1><p>Tidak ada naskah yang menunggu pencocokan.</p></div></div>`; return; }
    const m = antre.find(x => x.id_mk === S.pilihCocok) || antre[0];
    S.pilihCocok = m.id_mk;
    S.dok2Dibuka = S.dok2Dibuka || {};
    const dibuka = !!S.dok2Dibuka[m.id_mk];
    const cadangan = Number((S.config && S.config.cadangan_per_kelas) || 0);
    const kelas = m.kelas || [];
    const kanan = `<h2>Eksemplar per kelas</h2>
      <div class="tabel-wrap"><table><thead><tr><th>Kelas</th><th>Peserta</th><th>Eksemplar</th></tr></thead><tbody>
        ${kelas.map((k, i) => `<tr><td>${esc(k.kelas)}</td><td>${esc(k.peserta)}</td><td><input type="number" min="1" name="e${i}" value="${Number(k.peserta) + cadangan}" aria-label="Eksemplar kelas ${esc(k.kelas)}"></td></tr>`).join('')}</tbody></table></div>
      <label style="margin-top:10px">Jumlah halaman naskah<input type="number" min="1" name="halaman" value="${m.naskah && m.naskah.halaman ? m.naskah.halaman : ''}"></label>
      <label class="cek" style="margin-top:10px"><input type="checkbox" name="tanpaJawaban"> Naskah cetak tanpa jawaban, kunci, atau rubrik</label>
      <label style="margin-top:10px">Alasan bila tidak cocok<textarea name="catatan" rows="3"></textarea></label>
      <p class="pesan-error" id="errCocok" hidden></p>
      <div class="baris-tombol" style="margin-top:10px">
        <button class="btn utama" type="button" id="btnCocok" disabled>Cocok · siap cetak</button>
        <button class="btn bahaya" type="button" id="btnTidak">Tidak cocok</button>
      </div>
      <p class="petunjuk">${dibuka ? '' : 'Buka Dok 2 dulu untuk mengaktifkan tombol Cocok.'}</p>
      <p class="petunjuk" style="margin-top:10px">Hanya perlu perbaikan kecil (kop, salah ketik, format)? <button class="btn kecil" type="button" id="btnGantiAdmin">Unggah Dok 2 pengganti</button></p>`;
    const tengah = `<div class="baris-tombol" style="margin-bottom:8px">
        <button type="button" class="btn kecil ${dibuka ? '' : 'utama'}" id="bukaDok2" ${dibuka ? 'disabled' : ''}>${dibuka ? 'Dok 2 sudah dibuka' : 'Buka & periksa Dok 2'}</button>
      </div><div id="pratinjau">${dibuka ? '' : '<p class="petunjuk">Dok 2 belum dibuka. Buka dulu untuk memeriksa naskah.</p>'}</div>`;
    el.innerHTML = tataSplit('Cocokkan naskah', `${antre.length} naskah menunggu pencocokan.`,
      `<h2>Antrean (${antre.length})</h2>${antreanHtml(antre, m.id_mk)}`, tengah, kanan);
    $$('[data-pilih]', el).forEach(b => b.onclick = () => { S.pilihCocok = b.dataset.pilih; isiCocokkan(document.getElementById('isi')); });
    const btnCocok = el.querySelector('#btnCocok');
    const cekSiap = () => { btnCocok.disabled = !(S.dok2Dibuka[m.id_mk] && el.querySelector('input[name="tanpaJawaban"]').checked); };
    el.querySelector('input[name="tanpaJawaban"]').onchange = cekSiap;
    if (!dibuka && m.naskah && m.bisa_buka) {
      el.querySelector('#bukaDok2').onclick = async () => {
        await muatPratinjau(m, 'naskah', $('#pratinjau', el));
        S.dok2Dibuka[m.id_mk] = true;
        cekSiap();
        el.querySelector('#bukaDok2').textContent = 'Dok 2 sudah dibuka';
        el.querySelector('#bukaDok2').disabled = true;
      };
    } else if (dibuka) {
      muatPratinjau(m, 'naskah', $('#pratinjau', el));
    }
    const kirim = async aksi => {
      const f = el.querySelector('textarea[name="catatan"]');
      const eksemplar = {};
      kelas.forEach((k, i) => { eksemplar[k.kelas] = Number(el.querySelector('input[name="e' + i + '"]').value) || 0; });
      const err = el.querySelector('#errCocok');
      if (aksi === 'tidak' && !f.value.trim()) { err.textContent = 'Tulis alasan bila tidak cocok.'; err.hidden = false; return; }
      try {
        await kerjakan(() => API.tulis('cocokkan', { idMk: m.id_mk, aksi, eksemplar, catatan: f.value,
          tanpaJawaban: el.querySelector('input[name="tanpaJawaban"]').checked, halaman: el.querySelector('input[name="halaman"]').value }));
        pesan(aksi === 'cocok' ? 'Naskah cocok. Siap cetak.' : 'Naskah dikembalikan untuk diperbaiki.');
        S.pilihCocok = null; delete S.dok2Dibuka[m.id_mk];
        await segarkan(); render();
      } catch (x) { err.textContent = x.message; err.hidden = false; }
    };
    btnCocok.onclick = () => kirim('cocok');
    el.querySelector('#btnTidak').onclick = () => kirim('tidak');
    el.querySelector('#btnGantiAdmin').onclick = () => formGantiDok2Admin(m);
  }

  // Paket cetak dengan pool (Stitch W-08)
  let poolPilih = null;
  function isiPaket(el) {
    const pool = S.mkNyata.filter(m => m.status === ST.SIAP);
    if (poolPilih === null) poolPilih = new Set(pool.map(m => m.id_mk));
    poolPilih = new Set([...poolPilih].filter(id => pool.some(m => m.id_mk === id)));
    el.innerHTML = `<div class="salam"><div><h1>Pool & paket cetak</h1>
      <p>Pilih naskah siap cetak untuk dibuat paket. Paket dikirim ke percetakan luar.</p></div></div>
      <section class="kartu" style="margin-bottom:14px">
        <div class="dok-kepala"><h2>Pool siap cetak <span class="lencana hijau">${pool.length} naskah</span></h2>
          <button class="btn utama" type="button" id="btnPaket" ${poolPilih.size ? '' : 'disabled'}>Buat paket cetak (${poolPilih.size})</button></div>
        ${pool.length ? `<div class="tabel-wrap"><table><thead><tr><th><span class="sr">Pilih</span></th><th>MK</th><th>Prodi</th><th>Jadwal</th><th class="angka-kanan">Eksemplar</th><th class="angka-kanan">Halaman</th></tr></thead><tbody>
          ${pool.map(m => `<tr><td><input type="checkbox" data-pool="${esc(m.id_mk)}" ${poolPilih.has(m.id_mk) ? 'checked' : ''} aria-label="Pilih ${esc(m.kode)}"></td>
            <td><b>${esc(m.kode)}</b> ${esc(m.nama)}</td><td>${esc(m.prodi)}</td>
            <td>${(m.kelas || []).slice(0, 1).map(k => `${tglIndo(k.tgl)} ${esc(k.jam)}`).join('') || '—'}</td>
            <td class="angka-kanan">${m.eks_total || m.eks_default || '—'}</td>
            <td class="angka-kanan">${m.naskah && m.naskah.halaman ? m.naskah.halaman : '—'}</td></tr>`).join('')}</tbody></table></div>`
          : '<p class="petunjuk">Belum ada naskah siap cetak.</p>'}
      </section>
      <section class="kartu"><h2>Daftar paket</h2><div id="paketIsi"><p class="petunjuk">Memuat paket…</p></div></section>`;
    $$('[data-pool]', el).forEach(c => c.onchange = () => { c.checked ? poolPilih.add(c.dataset.pool) : poolPilih.delete(c.dataset.pool); isiPaket(document.getElementById('isi')); });
    const tombol = el.querySelector('#btnPaket');
    if (tombol) tombol.onclick = () => aksiPaket([...poolPilih]);
    pasangDasborMenu('cetak', el);
    muatPaket();
  }

  function papanHtml(list) {
    return `<div class="papan">${GRUP.map(g => {
      const semua = list.filter(m => g.st.includes(m.status || ST.BELUM));
      // Kolom "Siap cetak": yang sudah dicetak dipisah ke bagian sendiri (diciutkan) agar tidak tercampur
      const pisah = g.st.includes(ST.DICETAK) && g.st.length > 1;
      const isi = pisah ? semua.filter(m => (m.status || ST.BELUM) !== ST.DICETAK) : semua;
      const cetak = pisah ? semua.filter(m => (m.status || ST.BELUM) === ST.DICETAK) : [];
      const bagianCetak = cetak.length ? `<details class="sudah-cetak" style="margin-top:12px;border-top:1px dashed currentColor;padding-top:8px">
          <summary style="cursor:pointer;font-weight:600;opacity:.8;padding:4px 0">Sudah dicetak (${cetak.length})</summary>
          <div class="isi-kolom" style="margin-top:8px">${cetak.map(kartuPapan).join('')}</div></details>` : '';
      const label = pisah ? 'Menunggu cetak' : '';
      return `<section class="kolom ${g.w}" aria-label="${esc(g.nama)}">
        <header><span>${esc(g.nama)}</span><span class="jml">${isi.length}</span></header>
        <div class="isi-kolom">${isi.length ? isi.map(kartuPapan).join('') : `<p class="kosong">${label ? 'Tidak ada yang menunggu cetak.' : 'Tidak ada MK.'}</p>`}</div>${bagianCetak}</section>`;
    }).join('')}</div>`;
  }
  function kartuPapan(m) {
    const st = m.status || ST.BELUM;
    const dosen = m.dosen || 'Belum ditetapkan';
    const inisial = (m.dosen || '').split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
    return `<button type="button" class="kartu-papan" data-buka="${esc(m.id_mk)}" aria-label="${esc(m.kode)} ${esc(m.nama)}, ${esc(st)}">
      <span class="kode">${esc(m.kode)}${mkTerlambat(m) ? ' <span class="lencana merah">Terlambat</span>' : ''}</span>
      <span class="nama">${esc(m.nama)}</span>
      <span class="bawah"><span>${esc(m.prodi)} · ${esc(st)}</span><span class="inisial" title="${esc(dosen)}">${esc(inisial)}</span></span></button>`;
  }
  function bukaMkModal(idMk) {
    const m = S.mk.find(x => x.id_mk === idMk);
    if (!m) return;
    const { el, tutup } = modal(`${m.kode} · ${m.nama}`, `<div class="kisi-mk">${kartuMk(m)}</div>`);
    el.querySelectorAll('[data-aksi]').forEach(b => b.onclick = () => { tutup(); aksiMk(b.dataset.aksi, b.dataset.id); });
  }

  const TEMPLATE_URL = 'templat/Template%20Naskah%20Ujian%20dan%20Rubrik%20Penilaian%20UAS.docx';
  const tglPanjang = t => { const d = new Date(String(t).length === 10 ? t + 'T00:00:00+07:00' : t); return isNaN(d) ? String(t || '') : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }); };
  const jamWib = j => String(j || '').replace(/:/g, '.') + (j ? ' WIB' : '');
  /** Isian kop template dari data MK. Hari/tanggal: satu isian (jadwal paling awal), tanpa nama kelas. Waktu dikosongkan untuk diisi dosen. */
  function isianTemplate(m) {
    const kl = (m.kelas || []).filter(k => k.tgl).slice().sort((x, y) => (x.tgl + x.jam).localeCompare(y.tgl + y.jam));
    const waktu = '', hari = kl.length ? tglPanjang(kl[0].tgl) : '';   // Waktu (lama ujian) diisi dosen; jam di jadwal hanya slot ruang
    // MK tim teaching / hasil pisah kelas: cantumkan kelas, mis. "Pengantar K3 (PT102) · Kelas A, C"
    const namaAsal = m.pisah_dari ? String(m.nama).replace(/\s*\([^)]*\)\s*$/, '') : m.nama;
    const kls = (m.kelas || []).map(k => String(k.kelas).replace(/^kelas\s*/i, '').replace(String(m.kode) + '-', '').trim()).filter(Boolean);
    const labelKls = (m.famili || m.pisah_dari) && kls.length ? ` · Kelas ${kls.join(', ')}` : '';
    return { mk: `${namaAsal} (${m.kode})${labelKls}`, prodi: m.prodi || '', dosen: m.pengaju || (m.saya_dosen && S.user.nama ? S.user.nama : (m.dosen || '')), waktu, hari };
  }
  async function unduhTemplate(m) {
    const simpan = (blob, nama) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    try {
      const r = await fetch(TEMPLATE_URL); if (!r.ok) throw new Error('Template tidak ditemukan.');
      const blob = await window.SIUJI_DOCX.isiTemplate(await r.arrayBuffer(), isianTemplate(m));
      simpan(blob, `Naskah ${m.kode} ${m.nama}`.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + '.docx');
      pesan('Template terunduh. Kop sudah terisi; lengkapi petunjuk dan soal.');
    } catch (x) { pesan('Template tidak bisa diisi otomatis. Mengunduh template kosong.', true); location.href = TEMPLATE_URL; }
  }

  function tombolMk(m) {
    const st = m.status;
    const btn = [];
    const bisaUnggah = (m.bisa_kerja || m.bisa_kelola) && [ST.BELUM, ST.REVISI, ST.NASKAH_FIX].includes(st);
    if (!bisaUnggah && m.dok1_menyusul && (m.bisa_kerja || m.bisa_kelola)) btn.push(`<button class="btn kecil utama" data-aksi="unggah-soal" data-id="${esc(m.id_mk)}" type="button">Unggah Dok 1</button>`);
    if (bisaUnggah) {
      btn.push(`<button class="btn kecil" data-aksi="template" data-id="${esc(m.id_mk)}" type="button">Unduh template</button>`);
      btn.push(`<button class="btn kecil" data-aksi="unggah" data-id="${esc(m.id_mk)}" type="button">Unggah dokumen</button>`);
      btn.push(`<button class="btn kecil utama" data-aksi="ajukan" data-id="${esc(m.id_mk)}" type="button">Ajukan</button>`);
    }
    if (m.soal) btn.push(`<button class="btn kecil" data-aksi="lihat-soal" data-id="${esc(m.id_mk)}" type="button">Lihat Dok 1</button>`);
    if (m.naskah && m.bisa_buka) btn.push(`<button class="btn kecil" data-aksi="lihat-naskah" data-id="${esc(m.id_mk)}" type="button">Lihat Dok 2</button>`);
    if (m.tahap_saya === 'Sesprodi' && st === ST.SESPRODI) btn.push(`<button class="btn kecil utama" data-aksi="verifikasi" data-id="${esc(m.id_mk)}" type="button">Verifikasi (Sesprodi)</button>`);
    if (m.tahap_saya === 'Kaprodi' && st === ST.KAPRODI) btn.push(`<button class="btn kecil utama" data-aksi="verifikasi" data-id="${esc(m.id_mk)}" type="button">Tinjau (Kaprodi)</button>`);
    if (m.ambil_alih && ((m.ambil_alih === 'Sesprodi' && st === ST.SESPRODI) || (m.ambil_alih === 'Kaprodi' && st === ST.KAPRODI))) btn.push(`<button class="btn kecil bahaya" data-aksi="ambilalih" data-id="${esc(m.id_mk)}" type="button">Ambil alih (a.n. ${esc(m.ambil_alih)})</button>`);
    if (S.user.admin && st === ST.COCOK) btn.push(`<button class="btn kecil utama" data-aksi="cocokkan" data-id="${esc(m.id_mk)}" type="button">Cocokkan naskah</button>`);
    if (S.user.superAdmin && m.lembar_izin === 'Menunggu') btn.push(`<button class="btn kecil bahaya" data-aksi="lembar" data-id="${esc(m.id_mk)}" type="button">Putuskan lembar</button>`);
    if (S.user.admin || S.user.superAdmin) {
      if (st === ST.DICETAK) btn.push(`<button class="btn kecil utama" data-aksi="terima" data-id="${esc(m.id_mk)}" type="button">Terima naskah dari percetakan</button>`);
    }
    if (st === ST.DITERIMA && bisaSiapAmplop(m)) btn.push(`<button class="btn kecil utama" data-aksi="amplop" data-id="${esc(m.id_mk)}" type="button">Siap amplop</button>`);
    if (m.bisa_kelola) btn.push(`<button class="btn kecil" data-aksi="ganti-pengampu" data-id="${esc(m.id_mk)}" type="button">Ganti pengampu</button>`);
    return btn;
  }

  function kartuMk(m) {
    const st = m.status;
    const jadwal = (m.kelas || []).map(k => `${tglIndo(k.tgl)} ${esc(k.jam)} · ${esc(k.ruang)} (${esc(k.kelas)})`).join('<br>') || 'Jadwal belum diunggah';
    const btn = tombolMk(m);
    const terlambat = m.ajukan_terlambat ? ' <span class="lencana merah">Terlambat</span>' : '';
    const revisi = m.revisi ? ' <span class="lencana kuning">Perlu revisi</span>' : '';
    return `<article class="mk" aria-label="${esc(m.kode)} ${esc(m.nama)}">
      ${pitaMk(m)}</div>
      <div class="kepala">
        <b>${esc(m.kode)} · ${esc(m.nama)}</b>
        <small>${esc(m.prodi)} · ${m.sks || '—'} SKS · Dosen: ${esc(m.dosen || 'belum ditetapkan')}${terlambat}${revisi}</small>
        <small>${jadwal}</small>
        ${m.eks_total ? `<small>Eksemplar: ${m.eks_total}</small>` : ''}
        <span data-pesan-mk="${esc(m.id_mk)}"></span>
        ${m.catatan ? `<small>Catatan: ${esc(m.catatan)}</small>` : ''}
        ${m.pengaju ? `<small>Pembuat soal: ${esc(m.pengaju)}${m.saya_dosen && !m.bisa_kerja ? ' · Anda hanya bisa melihat' : ''}</small>` : (m.tim && m.tim.length > 1 && m.bisa_tunjuk ? '<small style="color:var(--kuning)">MK tim: tentukan pembuat soal</small>' : '')}
      </div>
      <div class="aksi">${btn.join('')}</div>
    </article>`;
  }

  async function aksiMk(aksi, idMk) {
    const m = S.mk.find(x => x.id_mk === idMk);
    if (!m) return;
    if (aksi === 'unggah') return formUnggahDua(m);
    if (aksi === 'unggah-soal') return formUnggah(m, 'soal');
    if (aksi === 'unggah-naskah') return formUnggah(m, 'naskah');
    if (aksi === 'ganti-dok2-admin') return formGantiDok2Admin(m);
    if (aksi === 'ajukan') return formAjukan(m);
    if (aksi === 'lihat-soal') return lihatDok(m, 'soal');
    if (aksi === 'lihat-naskah') return lihatDok(m, 'naskah');
    if (aksi === 'template') return unduhTemplate(m);
    if (aksi === 'verifikasi') return formVerifikasi(m);
    if (aksi === 'ambilalih') return formVerifikasi(m, true);
    if (aksi === 'cocokkan') return formCocokkan(m);
    if (aksi === 'lembar') return formLembar(m);
    if (aksi === 'terima') return terimaSatu(m);
    if (aksi === 'amplop') return formAmplop(m);
    if (aksi === 'ganti-pengampu') return formGantiPengampu(m);
  }

  const PENJELASAN_KLAIM = `<details class="penjelasan"><summary>Cara membagi pembuat soal</summary>
      <p><b>Membuat soal sendiri</b> (hanya kelas yang Anda ampu): klik <b>Saya buat soal</b>, centang <b>kelas Anda saja</b>, lalu Simpan. Kelas itu menjadi naskah sendiri. Unggah Dok 1 dan Dok 2, lalu ajukan seperti biasa. Kelas lain tidak terpengaruh.</p>
      <p><b>Satu soal bersama</b> (gabung): sepakati dulu siapa pembuat soalnya. Hanya <b>satu dosen</b> yang klik <b>Saya buat soal</b> dan mencentang <b>semua kelas yang digabung</b>. Dosen lain tidak perlu mengunggah; mereka mendapat notifikasi dan tetap bisa melihat naskahnya.</p>
      <ul><li>Kelas yang sudah dipilih dosen lain tertulis <i>dipilih …</i> dan tidak bisa dicentang lagi.</li>
      <li>Kelas Anda diambil tanpa kesepakatan? Klik <b>Lepas</b> pada kelas itu, lalu centang sendiri.</li>
      <li>Salah centang bisa dilepas selama Dok 1 dan Dok 2 belum diunggah.</li>
      <li>Sesprodi atau Admin Prodi bisa mencentang atas nama dosen. Kelas yang belum dipilih diingatkan setiap hari sampai batas pengajuan.</li></ul></details>`;
  /** Kartu "Pembagian pembuat soal" untuk MK tim teaching (MK asal + hasil pisahnya). */
  function kartuPembagian(m) {
    const f = m.famili, nm = x => String(x || '').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
    const saya = nm(S.user.namaDosen), kelola = f.bisa_atur;
    const bebas = f.kelas.filter(k => !k.pembuat).length;
    const baris = f.kelas.map(k => {
      const ini = k.id_mk === m.id_mk, punyaSaya = !!k.pembuat && nm(k.pembuat) === saya, pengampuSaya = String(k.dosen).split(';').some(n => nm(n) === saya);
      const bisaLepas = k.pembuat && !k.kunci && (kelola || punyaSaya || pengampuSaya);
      const pembuat = k.pembuat ? `${esc(k.pembuat)}${punyaSaya ? ' <small class="petunjuk">(Anda)</small>' : ''}` : '<span class="lencana kuning">Belum dipilih</span>';
      const naskah = k.pembuat ? (ini ? '<small class="petunjuk">naskah ini</small>' : `<a href="#/mk/${esc(k.id_mk)}"><small>buka naskah</small></a>`) : '';
      return `<tr${ini ? ' style="background:var(--nested)"' : ''}><td><b>${esc(k.kelas)}</b><br><small class="petunjuk">${k.peserta} mhs</small></td><td>${esc(k.dosen || '—')}</td><td>${pembuat}<br>${naskah}</td>
        <td>${bisaLepas ? `<button class="btn kecil" type="button" data-lepas="${esc(k.kelas)}">Lepas</button>` : k.kunci && k.pembuat ? '<small class="petunjuk">terkunci</small>' : ''}${kelola && ini ? ` <button class="btn kecil" type="button" data-ubah-kelas="${esc(k.kelas)}">Ubah pengampu</button>` : ''}</td></tr>`;
    }).join('');
    return `<section class="kartu"><h2>Pembagian pembuat soal</h2>
      <p class="petunjuk">MK tim teaching. Setiap dosen mencentang kelas yang ia buatkan soalnya. Kelas yang dicentang oleh dosen yang sama menjadi satu naskah.${bebas ? ` <b>${bebas} kelas belum dipilih.</b>` : ''}</p>
      <div class="tabel-wrap"><table><thead><tr><th>Kelas</th><th>Pengampu</th><th>Pembuat soal</th><th></th></tr></thead><tbody>${baris}</tbody></table></div>
      <div class="baris-tombol" style="margin-top:10px">
        ${f.saya_tim ? `<button class="btn utama kecil" type="button" id="bKlaim">Saya buat soal</button>` : ''}
        ${kelola ? `<button class="btn kecil" type="button" id="bKlaimAtas">Centang atas nama dosen</button>` : ''}</div>
      ${PENJELASAN_KLAIM}
    </section>`;
  }
  async function formKlaim(m, atasNama) {
    const f = m.famili, nm = x => String(x || '').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
    let daftar = [];
    if (atasNama) { try { daftar = await kerjakan(() => API.baca('mk.daftarDosen', { prodi: m.prodi })); } catch (x) { return; } }
    const tim = f.tim.map(n => (daftar.find(d => nm(d.nama) === nm(n)) || { nama: n }).nama);
    const opsiDosen = [...new Set(tim.concat(daftar.map(d => d.nama)))];
    const untuk = () => atasNama ? (w0 && w0.querySelector('[name=dosen]').value) : S.user.namaDosen;
    let w0 = null;
    const isi = () => f.kelas.map(k => {
      const milikLain = k.pembuat && nm(k.pembuat) !== nm(untuk());
      const milikIni = k.pembuat && nm(k.pembuat) === nm(untuk());
      const pengampuIni = String(k.dosen).split(';').some(n => nm(n) === nm(untuk()));
      return `<label class="cek"${milikLain ? ' style="opacity:.55"' : ''}><input type="checkbox" name="k" value="${esc(k.kelas)}" ${milikIni ? 'checked disabled' : milikLain || k.kunci ? 'disabled' : pengampuIni ? 'checked' : ''}>
        ${esc(k.kelas)} · pengampu ${esc(k.dosen || '—')}${milikLain ? ` <span class="lencana abu">dipilih ${esc(k.pembuat)}</span>` : milikIni ? ' <span class="lencana hijau">sudah Anda pilih</span>' : !pengampuIni ? ' <small class="petunjuk">(centang bila sepakat gabung)</small>' : ''}</label>`;
    }).join('');
    modal(`${atasNama ? 'Centang atas nama dosen' : 'Saya buat soal'} · ${m.kode}`, `<form class="formulir" id="fKlaim" novalidate>
      ${atasNama ? `<label>Dosen pembuat soal<select name="dosen">${opsiDosen.map(n => `<option>${esc(n)}</option>`).join('')}</select></label>` : ''}
      <fieldset class="blok-dok"><legend>Kelas yang ${atasNama ? 'ia' : 'Anda'} buatkan soalnya</legend><div id="dafKlaim">${isi()}</div></fieldset>
      <p class="petunjuk"><b>Buat sendiri:</b> centang kelas ${atasNama ? 'yang ia ampu' : 'Anda'} saja. <b>Satu soal bersama:</b> centang semua kelas yang sudah disepakati digabung. Kelas yang dicentang menjadi satu naskah${atasNama ? '' : ' milik Anda'}; pengampu kelas lain mendapat notifikasi.</p>
      <p class="pesan-error" id="errKlaim" hidden></p><div class="baris-tombol"><button class="btn utama" type="submit">Simpan</button></div></form>`, (w, tutup) => {
      w0 = w;
      const sel = w.querySelector('[name=dosen]');
      if (sel) { const pertama = f.kelas.find(k => !k.pembuat); if (pertama) { const n = String(pertama.dosen).split(';')[0].trim(); const o = [...sel.options].find(o => nm(o.value) === nm(n)); if (o) sel.value = o.value; } sel.onchange = () => { w.querySelector('#dafKlaim').innerHTML = isi(); }; w.querySelector('#dafKlaim').innerHTML = isi(); }
      w.querySelector('#fKlaim').onsubmit = async e => {
        e.preventDefault();
        const er = w.querySelector('#errKlaim'); er.hidden = true;
        const kelas = [...w.querySelectorAll('[name=k]:checked:not(:disabled)')].map(x => x.value);
        if (!kelas.length) { er.textContent = 'Centang minimal satu kelas yang belum dipilih.'; er.hidden = false; return; }
        try {
          const r = await kerjakan(() => API.tulis('mk.klaimKelas', { idMk: m.id_mk, kelas, atasNama: atasNama ? sel.value : '' }));
          tutup(); pesan('Tersimpan. Kelas yang dicentang sekarang satu naskah.'); await segarkan();
          if (r && r.id_mk && r.id_mk !== m.id_mk) location.hash = '#/mk/' + r.id_mk; render();
        } catch (x) { er.textContent = x.message; er.hidden = false; }
      };
    });
  }
  async function lepasKelasMk(m, kelas) {
    if (!confirm(`Lepas ${kelas} dari pembuat soalnya? Kelas ini menjadi belum dipilih dan bisa dicentang dosen lain.`)) return;
    try { await kerjakan(() => API.tulis('mk.lepasKelas', { idMk: m.id_mk, kelas: [kelas] })); pesan(`${kelas} dilepas.`); await segarkan(); render(); }
    catch (x) { /* pesan sudah tampil */ }
  }

  /** Kartu kelas & pengampu per kelas di halaman MK, dengan Pisah kelas / Gabung kembali untuk pengelola. */
  function kartuKelas(m) {
    const kl = m.kelas || [], bisaUbah = !!m.bisa_kelola, awal = [ST.BELUM, ST.REVISI].includes(m.status || ST.BELUM);
    const asal = m.pisah_dari ? S.mk.find(x => x.id_mk === m.pisah_dari) : null;
    const pisahan = (m.pisahan || []).map(id => S.mk.find(x => x.id_mk === id)).filter(Boolean);
    if (!bisaUbah && !m.pisah_dari && !pisahan.length) return '';
    return `<section class="kartu"><h2>Kelas &amp; pengampu</h2>
      ${m.pisah_dari ? `<p class="pita biru" style="margin:6px 0 10px">Naskah tersendiri hasil pisah kelas dari <a href="#/mk/${esc(m.pisah_dari)}">${esc(asal ? asal.kode + ' · ' + asal.nama : m.pisah_dari)}</a>.</p>` : ''}
      ${pisahan.length ? `<p class="petunjuk">Kelas yang punya naskah sendiri: ${pisahan.map(x => `<a href="#/mk/${esc(x.id_mk)}">${esc(x.nama)}</a>`).join(', ')}.</p>` : ''}
      <div class="tabel-wrap"><table><thead><tr><th>Kelas</th><th>Peserta</th><th>Pengampu</th>${bisaUbah ? '<th></th>' : ''}</tr></thead><tbody>
        ${kl.map(k => `<tr><td>${esc(k.kelas)}</td><td>${esc(k.peserta)}</td><td>${esc(k.dosen || '—')}</td>${bisaUbah ? `<td><button class="btn kecil" type="button" data-ubah-kelas="${esc(k.kelas)}">Ubah</button></td>` : ''}</tr>`).join('') || '<tr><td colspan="4">Jadwal belum diunggah.</td></tr>'}
      </tbody></table></div>
      ${bisaUbah ? `<div class="baris-tombol" style="margin-top:10px">
        ${!m.pisah_dari && kl.length > 1 && awal ? '<button class="btn kecil" type="button" id="bPisah">Pisah kelas…</button>' : ''}
        ${m.pisah_dari && awal && !m.soal && !m.naskah ? '<button class="btn kecil" type="button" id="bGabung">Gabung kembali</button>' : ''}</div>
        <p class="petunjuk">Pisah kelas: kelas yang dipilih mendapat naskah, verifikasi, dan cetak sendiri. Hanya sebelum MK diajukan.</p>` : ''}
    </section>`;
  }
  async function formDosenKelas(m, kelas) {
    let daftar; try { daftar = await kerjakan(() => API.baca('mk.daftarDosen', { prodi: m.prodi })); } catch (x) { return; }
    const k = (m.kelas || []).find(x => String(x.kelas) === String(kelas)) || {};
    modal(`Pengampu ${kelas} · ${m.kode}`, `<form class="formulir" id="fDK" novalidate>
      <label>Dosen pengampu<select name="nama">${daftar.map(d => `<option value="${esc(d.nama)}" ${d.nama.toLowerCase() === String(k.dosen || '').toLowerCase() ? 'selected' : ''}>${esc(d.nama)}${d.prodi ? ' · ' + esc(d.prodi) : ''}</option>`).join('')}</select></label>
      <p class="petunjuk">Hanya kelas ini yang berubah. Tetap berlaku walau jadwal SIAKAD diunggah ulang.</p>
      <p class="pesan-error" id="errDK" hidden></p><div class="baris-tombol"><button class="btn utama" type="submit">Simpan</button></div></form>`, (w, tutup) => {
      w.querySelector('#fDK').onsubmit = async e => {
        e.preventDefault();
        try { await kerjakan(() => API.tulis('mk.dosenKelas', { idMk: m.id_mk, kelas, nama: e.target.nama.value })); tutup(); pesan('Pengampu kelas disimpan.'); await segarkan(); render(); }
        catch (x) { const er = w.querySelector('#errDK'); er.textContent = x.message; er.hidden = false; }
      };
    });
  }
  async function formPisahKelas(m) {
    let daftar; try { daftar = await kerjakan(() => API.baca('mk.daftarDosen', { prodi: m.prodi })); } catch (x) { return; }
    const kl = m.kelas || [];
    modal(`Pisah kelas · ${m.kode} ${m.nama}`, `<form class="formulir" id="fPisah" novalidate>
      <p class="petunjuk">Kelas yang dicentang menjadi naskah tersendiri (Dok 1, Dok 2, verifikasi, dan cetak sendiri). Kelas lain tetap di MK ini.</p>
      <fieldset class="blok-dok"><legend>Kelas yang dipisah</legend>${kl.map(k => `<label class="cek"><input type="checkbox" name="k" value="${esc(k.kelas)}"> ${esc(k.kelas)} · ${esc(k.dosen || '—')}</label>`).join('')}</fieldset>
      <label>Pembuat soal kelas yang dipisah<select name="pembuat"><option value="">Pilih dosen</option>${daftar.map(d => `<option value="${esc(d.nama)}">${esc(d.nama)}${d.prodi ? ' · ' + esc(d.prodi) : ''}</option>`).join('')}</select></label>
      <p class="pesan-error" id="errPisah" hidden></p><div class="baris-tombol"><button class="btn utama" type="submit">Pisahkan</button></div></form>`, (w, tutup) => {
      const f = w.querySelector('#fPisah'), er = w.querySelector('#errPisah');
      f.querySelectorAll('[name=k]').forEach(cb => cb.onchange = () => {   // usulkan pembuat = dosen kelas yang dicentang pertama
        const k = kl.find(x => x.kelas === cb.value); if (cb.checked && k && k.dosen && !f.pembuat.value) { const o = [...f.pembuat.options].find(o => o.value.toLowerCase() === k.dosen.toLowerCase()); if (o) f.pembuat.value = o.value; }
      });
      f.onsubmit = async e => {
        e.preventDefault(); er.hidden = true;
        const kelas = [...f.querySelectorAll('[name=k]:checked')].map(x => x.value);
        if (!kelas.length) { er.textContent = 'Centang minimal satu kelas.'; er.hidden = false; return; }
        if (kelas.length >= kl.length) { er.textContent = 'Sisakan minimal satu kelas di MK ini.'; er.hidden = false; return; }
        if (!f.pembuat.value) { er.textContent = 'Pilih pembuat soal.'; er.hidden = false; return; }
        try { const r = await kerjakan(() => API.tulis('mk.pisahKelas', { idMk: m.id_mk, kelas, pembuat: f.pembuat.value })); tutup(); pesan('Kelas dipisah. Naskahnya sekarang tersendiri.'); await segarkan(); location.hash = '#/mk/' + r.id_mk; render(); }
        catch (x) { er.textContent = x.message; er.hidden = false; }
      };
    });
  }
  async function gabungKelasMk(m) {
    if (!confirm(`Gabungkan ${m.nama} kembali ke MK asal? Kelas ini kembali memakai satu naskah bersama.`)) return;
    try { const r = await kerjakan(() => API.tulis('mk.gabungKelas', { idMk: m.id_mk })); pesan('Kelas digabung kembali.'); await segarkan(); location.hash = '#/mk/' + r.id_mk; render(); }
    catch (x) { /* pesan sudah tampil */ }
  }

  /** Admin Akademik, Sesprodi, atau Admin Prodi mengganti pengampu MK. */
  async function formGantiPengampu(m) {
    let daftar;
    try { daftar = await kerjakan(() => API.baca('mk.daftarDosen', { prodi: m.prodi })); } catch (x) { return; }
    const diKelas = [];
    (m.kelas || []).forEach(k => String(k.dosen || '').split(';').map(x => x.trim()).filter(Boolean).forEach(n => { if (!diKelas.includes(n)) diKelas.push(n); }));
    const pilihan = daftar.map(d => `<option value="${esc(d.nama)}" ${d.nama === m.dosen ? 'selected' : ''}>${esc(d.nama)}${d.prodi ? ' · ' + esc(d.prodi) : ''}</option>`).join('');
    const daftarKelas = (m.kelas || []).map(k => `<li>Kelas ${esc(k.kelas)}: ${esc(k.dosen || '—')}</li>`).join('');
    modal(`Ganti pengampu · ${m.kode}`, `
      <form class="formulir" id="fPengampu" novalidate>
        <p class="petunjuk">Pengampu utama sekarang: <b>${esc(m.dosen || 'belum ditetapkan')}</b>${m.pengaju ? `. Pembuat soal: <b>${esc(m.pengaju)}</b>` : ''}.</p>
        ${daftarKelas ? `<div class="petunjuk">Dosen per kelas:<ul style="margin:4px 0 0 18px">${daftarKelas}</ul></div>` : ''}
        <label>Pengampu baru<select name="nama" required>${pilihan}</select></label>
        <label class="baris-tombol" style="font-weight:600;align-items:flex-start"><input type="checkbox" name="satu">
          <span>Jadikan satu-satunya pengampu di semua kelas. <b>Nama dosen di semua kelas ditimpa</b>; dosen lain tidak lagi melihat MK ini. Untuk tim teaching dengan dosen berbeda per kelas, pakai <b>Kelas &amp; pengampu</b> atau <b>Pisah kelas</b> di halaman MK.</span></label>
        <p class="petunjuk" id="infoPengampu"></p>
        <p class="pesan-error" id="errPengampu" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Simpan pengampu</button></div>
      </form>`, (w, tutup) => {
      const f = w.querySelector('#fPengampu'), info = w.querySelector('#infoPengampu');
      const perbarui = () => {
        const baru = f.nama.value, keluar = diKelas.filter(n => n.toLowerCase() !== baru.toLowerCase());
        const teks = [];
        if (f.satu.checked && keluar.length) teks.push(`Dikeluarkan dari MK ini: ${keluar.join(', ')}.`);
        if (m.pengaju && m.pengaju.toLowerCase() !== baru.toLowerCase()) teks.push(`Naskah yang dipegang ${m.pengaju} dilepas supaya ${baru} bisa mengunggah. Berkas yang sudah ada tidak dihapus.`);
        teks.push('Dosen terkait akan mendapat notifikasi.');
        info.textContent = teks.join(' ');
      };
      f.nama.onchange = perbarui; f.satu.onchange = perbarui; perbarui();
      f.onsubmit = async e => {
        e.preventDefault();
        const err = w.querySelector('#errPengampu');
        try {
          const h = await kerjakan(() => API.tulis('mk.gantiPengampu', { idMk: m.id_mk, nama: f.nama.value, satuSatunya: f.satu.checked }));
          tutup(); pesan(h && h.tidakBerubah ? 'Tidak ada yang berubah.' : 'Pengampu diganti.'); await segarkan(); render();
        } catch (x) { err.textContent = x.message; err.hidden = false; }
      };
    });
  }

  /** Satu jendela berisi Dok 1 dan Dok 2 sekaligus (tanpa dropdown). Boleh mengisi salah satu atau keduanya. */
  function formUnggahDua(m) {
    const st = d => d ? `<span class="ok-teks">Sudah ada · v${d.versi}${d.halaman ? ', ' + d.halaman + ' lembar' : ''}</span>` : '<span class="belum-teks">Belum diunggah</span>';
    const kq = m.kuota ? `; kuota ${m.kuota} lembar per naskah` : '';
    modal(`Unggah dokumen · ${m.kode}`, `
      <form class="formulir" id="fUnggah2" novalidate>
        <fieldset class="blok-dok"><legend>Dok 1 · Naskah Ujian Lengkap</legend>
          <p class="petunjuk">${st(m.soal)}. Soal, kunci jawaban, dan rubrik dalam satu berkas. PDF atau DOCX, maks 20 MB.</p>
          <label>Berkas Dok 1${m.soal ? ' (kosongkan bila tidak diganti)' : ''}<input type="file" name="soal" accept=".pdf,.docx"></label>
        </fieldset>
        <fieldset class="blok-dok"><legend>Dok 2 · Naskah Ujian Cetak</legend>
          <p class="petunjuk">${st(m.naskah)}. Soal saja, tanpa kunci jawaban dan rubrik. PDF A4, maks 20 MB. Jumlah halaman dihitung otomatis${kq}.</p>
          <label>Berkas Dok 2${m.naskah ? ' (kosongkan bila tidak diganti)' : ''}<input type="file" name="naskah" accept=".pdf"></label>
          <label class="baris-tombol" style="font-weight:600"><input type="checkbox" name="pernyataan"> Saya menyatakan Dok 2 sama dengan soal di Dok 1 dan tidak memuat kunci jawaban atau rubrik.</label>
        </fieldset>
        <p class="info-kuota kuning" id="warnDok2" hidden>Dok 2 belum diunggah. Naskah belum bisa diajukan sampai Dok 2 ada.</p>
        <p class="pesan-error" id="errUnggah2" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Unggah</button></div>
      </form>`, (w, tutup) => {
      const f = w.querySelector('#fUnggah2'), warn = w.querySelector('#warnDok2'), er = w.querySelector('#errUnggah2');
      const cekWarn = () => { warn.hidden = !!(m.naskah || f.naskah.files[0]); };
      f.soal.onchange = cekWarn; f.naskah.onchange = cekWarn; cekWarn();
      f.onsubmit = async e => {
        e.preventDefault();
        const salah = t => { er.textContent = t; er.hidden = false; };
        er.hidden = true;
        const d1 = f.soal.files[0], d2 = f.naskah.files[0];
        if (!d1 && !d2) return salah('Pilih berkas Dok 1, Dok 2, atau keduanya.');
        for (const b of [d1, d2]) if (b && b.size > 20 * 1048576) return salah(`${b.name} lebih dari 20 MB.`);
        if (d2 && d2.name.split('.').pop().toLowerCase() !== 'pdf') return salah('Dok 2 harus berformat PDF.');
        if (d2 && !f.pernyataan.checked) return salah('Centang pernyataan Dok 2 dulu.');
        const kirim = async (berkas, jenis) => {
          const b64 = await bacaBase64(berkas), ext = berkas.name.split('.').pop().toLowerCase();
          await API.tulis('dok.unggah', { idMk: m.id_mk, jenis, namaFile: berkas.name, ext, b64, pernyataan: jenis === 'soal' ? true : f.pernyataan.checked });
        };
        const selesai = [];
        try {
          await kerjakan(async () => {
            if (d1) { await kirim(d1, 'soal'); selesai.push('Dok 1'); }
            if (d2) { await kirim(d2, 'naskah'); selesai.push('Dok 2'); }
          });
        } catch (x) { if (selesai.length) segarkan().then(render); return salah((selesai.length ? selesai.join(' dan ') + ' sudah terunggah, tetapi ' : '') + x.message); }
        tutup();
        await segarkan(); render();
        const baru = S.mk.find(x => x.id_mk === m.id_mk) || m, q = d2 ? infoKuota(baru) : null;
        if (q && q.kelas === 'kuning') pesan(q.teks, true);
        else if (!baru.naskah) pesan(`${selesai.join(' dan ')} terunggah. Dok 2 belum ada, jadi naskah belum bisa diajukan.`, true);
        else pesan(`${selesai.join(' dan ')} terunggah.`);
      };
    });
  }

  /** Kartu "Catatan pengawas" (BA digital) di halaman MK. */
  function kartuBa(m) {
    const ba = m.ba || [];
    if (!ba.length) return '';
    const ada = ba.filter(x => !x.hadir_semua || x.catatan).length;
    return `<section class="kartu"><h2>Catatan pengawas (BA)</h2>
      <p class="petunjuk">${ba.length} ruang sudah mengisi presensi &amp; BA${ada ? `, <b>${ada} dengan catatan atau ketidakhadiran</b>` : ', semua lancar'}.</p>
      <div class="tabel-wrap"><table><thead><tr><th>Ruang &amp; waktu</th><th>Kehadiran</th><th>Catatan</th></tr></thead><tbody>
      ${ba.map(x => `<tr><td><b>${esc(x.ruang)}</b><br><small class="petunjuk">${esc(rkPendek(x.tgl))} ${esc(x.mulai)} · ${esc(x.kelas.join(', '))}<br>${esc(x.pengawas)}${x.manual ? ' (manual)' : ''}</small></td>
        <td>${x.hadir_semua ? '<span class="lencana hijau">Hadir semua</span>' : x.tidak_hadir.map(t => `<div><b>${esc(t.kelas)}</b>: ${t.jumlah} tidak hadir${t.nama ? `<br><small>${esc(t.nama)}</small>` : ''}</div>`).join('')}</td>
        <td>${x.catatan ? esc(x.catatan) : '<span class="petunjuk">Tidak ada</span>'}${x.foto ? '<br><small class="petunjuk">Foto BA tersimpan</small>' : ''}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  }
  /** Admin boleh mengganti Dok 2 (perbaikan kecil) saat Menunggu Cocok / Siap Cetak dan belum masuk paket. */
  function adminGantiDok2(m) {
    return !!(S.user.admin || S.user.superAdmin) && [ST.COCOK, ST.SIAP].includes(m.status) && !m.paket_id;
  }
  function formGantiDok2Admin(m) {
    modal(`Unggah Dok 2 pengganti · ${m.kode}`, `<form class="formulir" id="fGanti" novalidate>
      <p class="petunjuk">Untuk <b>perbaikan kecil</b> yang tidak mengubah isi soal: kop, salah ketik nama MK/kode/tanggal, format atau halaman bergeser. Bila isi soal salah, kembalikan ke dosen (<b>Tidak cocok</b>).</p>
      <p class="petunjuk">Cara: unduh Dok 2 (tombol Lihat), perbaiki, simpan sebagai PDF, lalu unggah di sini. Versi lama tetap tersimpan. Status tidak berubah; dosen mendapat notifikasi.</p>
      <label>Berkas PDF<input type="file" name="berkas" accept=".pdf" required></label>
      <label>Alasan perbaikan (wajib)<input type="text" name="alasan" maxlength="200" placeholder="Kop dirapikan, isi soal tidak diubah" required></label>
      <p class="pesan-error" id="errGanti" hidden></p>
      <div class="baris-tombol"><button class="btn utama" type="submit">Unggah pengganti</button></div></form>`, (w, tutup) => {
      w.querySelector('#fGanti').onsubmit = async e => {
        e.preventDefault();
        const f = e.target, berkas = f.berkas.files[0], er = w.querySelector('#errGanti'), salah = t => { er.textContent = t; er.hidden = false; };
        er.hidden = true;
        if (!berkas) return salah('Pilih berkas PDF dulu.');
        if (berkas.name.split('.').pop().toLowerCase() !== 'pdf') return salah('Dok 2 harus PDF.');
        if (berkas.size > 20 * 1048576) return salah('Berkas maksimal 20 MB.');
        if (!f.alasan.value.trim()) return salah('Tulis alasan perbaikan.');
        try {
          const b64 = await bacaBase64(berkas);
          const r = await kerjakan(() => API.tulis('dok.gantiAdmin', { idMk: m.id_mk, namaFile: berkas.name, ext: 'pdf', b64, alasan: f.alasan.value.trim() }));
          tutup(); await segarkan(); render();
          pesan(`Dok 2 diganti menjadi v${r.versi}. Dosen sudah diberi tahu.`);
        } catch (x) { salah(x.message); }
      };
    });
  }
  function formUnggah(m, jenisTetap) {
    const pilih = !jenisTetap;
    const judul = jenisTetap === 'soal' ? 'Dok 1 · Naskah Ujian Lengkap' : jenisTetap === 'naskah' ? 'Dok 2 · Naskah Ujian Cetak' : 'Unggah dokumen';
    modal(`${judul} · ${m.kode}`, `
      <form class="formulir" id="fUnggah" novalidate>
        ${pilih ? `<p class="petunjuk">Dok 1 = Naskah Ujian Lengkap (PDF atau DOCX). Dok 2 = Naskah Ujian Cetak (PDF saja, tanpa kunci jawaban dan rubrik).</p>
        <label>Jenis dokumen<select name="jenis"><option value="soal">Dok 1 · Naskah Ujian Lengkap</option><option value="naskah">Dok 2 · Naskah Ujian Cetak</option></select></label>`
        : jenisTetap === 'soal' ? '<p class="petunjuk">Soal, kunci jawaban, dan rubrik penilaian dalam satu berkas. PDF atau DOCX, maksimal 20 MB.</p>'
        : `<p class="petunjuk">Soal saja, tanpa kunci jawaban dan rubrik. PDF A4, maksimal 20 MB. Jumlah halaman dihitung otomatis${m.kuota ? `; kuota ${m.kuota} lembar per naskah` : ''}.</p>`}
        <label>Berkas<input type="file" name="berkas" accept="${jenisTetap === 'naskah' ? '.pdf' : '.pdf,.docx'}" required></label>
        <label class="baris-tombol" style="font-weight:600" ${jenisTetap === 'soal' ? 'hidden' : ''}><input type="checkbox" name="pernyataan" ${jenisTetap === 'soal' ? 'checked' : ''}> Saya menyatakan Dok 2 sama dengan soal di Dok 1 dan tidak memuat kunci jawaban atau rubrik.</label>
        <p class="pesan-error" id="errUnggah" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Unggah</button></div>
      </form>`, (w, tutup) => {
      w.querySelector('#fUnggah').onsubmit = async e => {
        e.preventDefault();
        const f = e.target, berkas = f.berkas.files[0], er = $('#errUnggah');
        const jenis = jenisTetap || f.jenis.value;
        const salah = t => { er.textContent = t; er.hidden = false; };
        if (!berkas) return salah('Pilih berkas dulu.');
        if (berkas.size > 20 * 1048576) return salah('Berkas maksimal 20 MB.');
        const ext = berkas.name.split('.').pop().toLowerCase();
        if (jenis === 'naskah' && ext !== 'pdf') return salah('Dok 2 harus berformat PDF.');
        if (jenis === 'naskah' && !f.pernyataan.checked) return salah('Centang pernyataan dulu.');
        try {
          const b64 = await bacaBase64(berkas);
          await kerjakan(() => API.tulis('dok.unggah', { idMk: m.id_mk, jenis, namaFile: berkas.name, ext, b64, pernyataan: jenis === 'soal' ? true : f.pernyataan.checked }));
          tutup();
          await segarkan(); render();
          const baru = S.mk.find(x => x.id_mk === m.id_mk) || m, kq = jenis === 'naskah' ? infoKuota(baru) : null;
          if (kq && kq.kelas === 'kuning') pesan(kq.teks, true);
          else pesan(jenis === 'soal' ? 'Dok 1 terunggah.' : 'Dok 2 terunggah.');
        } catch (x) { salah(x.message); }
      };
    });
  }

  function formAjukan(m) {
    modal(`Ajukan · ${m.kode}`, `
      <form class="formulir" id="fAjukan" novalidate>
        <p class="petunjuk">Pengajuan lewat batas tetap diterima, tetapi ditandai terlambat.</p>
        ${(() => { const kq = infoKuota(m); return kq && kq.kelas === 'kuning' ? `<p class="info-kuota kuning">${esc(kq.teks)}</p>` : ''; })()}
        <label>Bentuk ujian<select name="bentuk"><option>Tertulis</option><option>Tanpa cetak</option></select></label>
        <label>Keterangan (wajib untuk tanpa cetak, mis. tugas proyek, presentasi, ujian online)<textarea name="keterangan"></textarea></label>
        <label class="baris-tombol" style="font-weight:600"><input type="checkbox" name="naskahTetap"> Naskah Ujian Cetak sama dengan versi yang sudah pernah diverifikasi</label>
        
        <label ${(() => { const kq = infoKuota(m); return kq && kq.kelas === 'kuning' && m.lembar_izin !== 'Menunggu' ? '' : 'hidden'; })()}>Alasan kelebihan lembar (dikirim ke Subbag AAKK untuk disetujui)<textarea name="alasanLembar"></textarea></label>
        <p class="pesan-error" id="errAjukan" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Ajukan sekarang</button></div>
      </form>`, (w, tutup) => {
      w.querySelector('#fAjukan').onsubmit = async e => {
        e.preventDefault();
        const f = e.target;
        try {
          if (f.bentuk.value === 'Tertulis' && m.naskah && !m.soal && !m.dok1_menyusul) { $('#errAjukan').textContent = 'Unggah Dok 1 atau pilih pernyataan di kartu Dok 1.'; $('#errAjukan').hidden = false; return; }
          const r = await kerjakan(() => API.tulis('ajukan', { idMk: m.id_mk, bentuk: f.bentuk.value, keterangan: f.keterangan.value, naskahTetap: f.naskahTetap.checked, alasanLembar: f.alasanLembar.value, dok1Menyusul: '' }));
          tutup();
          if (r && r.menunggu_izin) pesan('Jumlah lembar melebihi kuota. Menunggu persetujuan Subbag AAKK.');
          else pesan('Pengajuan terkirim.');
          await segarkan(); render();
        } catch (x) { $('#errAjukan').textContent = x.message; $('#errAjukan').hidden = false; }
      };
    });
  }

  async function lihatDok(m, jenis) {
    try {
      const d = await kerjakan(() => API.panggil('dok.buka', { idMk: m.id_mk, jenis }));
      const bytes = Uint8Array.from(atob(d.b64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: d.mime || 'application/octet-stream' }));
      const pdf = (d.mime || '').includes('pdf');
      const { el, tutup } = modal(`${jenis === 'soal' ? 'Dok 1' : 'Dok 2'} · ${m.kode} · v${d.versi}`, `
        <div class="baris-tombol"><a class="btn utama" href="${url}" download="${esc(d.nama)}">Unduh</a></div>
        <div id="wadahPdf">${pdf ? '' : '<p class="petunjuk">Pratinjau tidak tersedia untuk jenis berkas ini. Gunakan tombol Unduh.</p>'}</div>`);
      if (pdf) tampilPdf(el.querySelector('#wadahPdf'), url, d.nama, 'pratinjau');
      const bersih = () => URL.revokeObjectURL(url);
      el.addEventListener('click', e => { if (e.target === el || e.target.hasAttribute('data-tutup')) bersih(); }, { once: true });
      await segarkan();
    } catch (x) { pesan(x.message, true); }
  }

  /** Butir checklist untuk satu naskah. Dok 1 pernyataan (belum diunggah): hanya butir identitas MK, waktu, sifat ujian. */
  function butirUntuk(m) {
    const pernyataan = !m.soal && !!(m.dok1_menyusul && m.dok1_menyusul.pilihan);
    return pernyataan ? S.butir.filter(b => /identitas|sifat ujian/i.test(b)) : S.butir;
  }

  function formVerifikasi(m, ambil) {
    const tahap = ambil ? m.ambil_alih : m.tahap_saya;
    const pemeriksa = tahap === 'Sesprodi' || m.peran_verif === 'pemeriksa';
    const butir = pemeriksa ? butirUntuk(m) : [];
    modal(`${ambil ? 'Ambil alih verifikasi' : 'Verifikasi'} · ${m.kode}`, `
      <form class="formulir" id="fVer" novalidate>
        ${ambil ? `<p class="info-kuota kuning">Anda bertindak <b>atas nama ${esc(tahap)}</b> ${esc(m.prodi)}. Alasan dan nama Anda tercatat di riwayat MK, dan ${esc(tahap)} mendapat notifikasi.</p>
        <label>Alasan mengambil alih (wajib)<textarea name="alasan" rows="2" placeholder="contoh: Kaprodi dinas luar sampai batas waktu"></textarea></label>` : ''}
        <p class="petunjuk">${pemeriksa ? 'Buka Dok 1 dan Dok 2 versi terbaru, lalu centang semua butir.' : 'Tinjau Dok 1. Anda cukup membukanya sebelum menyetujui.'}</p>
        ${butir.map((b, i) => `<label class="baris-tombol" style="font-weight:600"><input type="checkbox" name="c${i}"> ${esc(b)}</label>`).join('')}
        <label>Catatan (wajib bila minta revisi)<textarea name="catatan"></textarea></label>
        <p class="pesan-error" id="errVer" hidden></p>
        <div class="baris-tombol">
          <button class="btn utama" type="submit" name="aksi" value="setuju">Setujui</button>
          <button class="btn bahaya" type="submit" name="aksi" value="revisi">Minta revisi</button>
        </div>
      </form>`, (w, tutup) => {
      w.querySelector('#fVer').onsubmit = async e => {
        e.preventDefault();
        const f = e.target, aksi = e.submitter ? e.submitter.value : 'setuju';
        const checks = butir.map((_, i) => !!f['c' + i].checked);
        if (ambil && !f.alasan.value.trim()) { $('#errVer').textContent = 'Tulis alasan mengambil alih.'; $('#errVer').hidden = false; return; }
        const data = { idMk: m.id_mk, aksi, catatan: f.catatan.value, checks };
        if (ambil) data.alasanAmbilAlih = f.alasan.value.trim();
        try {
          await kerjakan(() => API.tulis('verifikasi', data));
          tutup(); pesan(aksi === 'setuju' ? 'Tersetujui.' : 'Permintaan revisi terkirim.');
          await segarkan(); render();
        } catch (x) { $('#errVer').textContent = x.message; $('#errVer').hidden = false; }
      };
    });
  }

  function formCocokkan(m) {
    const kelas = (m.kelas || []).map(k => k.kelas);
    modal(`Cocokkan naskah · ${m.kode}`, `
      <form class="formulir" id="fCocok" novalidate>
        <p class="petunjuk">Pastikan Dok 2 cocok dengan Dok 1. Isi jumlah eksemplar per kelas.</p>
        ${kelas.map((k, i) => `<label>Eksemplar kelas ${esc(k)}<input type="number" min="1" name="e${i}" value="${(m.kelas[i] || {}).peserta || ''}" required></label>`).join('')}
        <label>Jumlah halaman naskah (opsional)<input type="number" min="1" name="halaman" value="${m.naskah && m.naskah.halaman ? m.naskah.halaman : ''}"></label>
        <label class="baris-tombol" style="font-weight:600"><input type="checkbox" name="tanpaJawaban" required> Naskah Ujian Cetak tanpa jawaban, kunci, atau rubrik</label>
        <label>Alasan bila tidak cocok<textarea name="catatan"></textarea></label>
        <p class="pesan-error" id="errCocok" hidden></p>
        <div class="baris-tombol">
          <button class="btn utama" type="submit" name="aksi" value="cocok">Cocok · siap cetak</button>
          <button class="btn bahaya" type="submit" name="aksi" value="tidak">Tidak cocok</button>
        </div>
      </form>`, (w, tutup) => {
      w.querySelector('#fCocok').onsubmit = async e => {
        e.preventDefault();
        const f = e.target, aksi = e.submitter ? e.submitter.value : 'cocok';
        const eksemplar = {};
        kelas.forEach((k, i) => { eksemplar[k] = Number(f['e' + i].value) || 0; });
        try {
          await kerjakan(() => API.tulis('cocokkan', { idMk: m.id_mk, aksi, eksemplar, catatan: f.catatan.value, tanpaJawaban: f.tanpaJawaban.checked, halaman: f.halaman.value }));
          tutup(); pesan(aksi === 'cocok' ? 'Naskah cocok. Siap cetak.' : 'Naskah dikembalikan untuk diperbaiki.');
          await segarkan(); render();
        } catch (x) { $('#errCocok').textContent = x.message; $('#errCocok').hidden = false; }
      };
    });
  }

  function formLembar(m) {
    modal(`Persetujuan lembar · ${m.kode}`, `
      <form class="formulir" id="fLembar" novalidate>
        <p class="petunjuk">Alasan dari dosen: ${esc(m.lembar_izin_catatan || '—')}</p>
        <label>Catatan keputusan<textarea name="catatan"></textarea></label>
        <div class="baris-tombol">
          <button class="btn utama" type="submit" name="aksi" value="setuju">Setujui</button>
          <button class="btn bahaya" type="submit" name="aksi" value="tolak">Tolak</button>
        </div>
      </form>`, (w, tutup) => {
      w.querySelector('#fLembar').onsubmit = async e => {
        e.preventDefault();
        const f = e.target, aksi = e.submitter.value;
        try {
          await kerjakan(() => API.tulis('lembar.putuskan', { idMk: m.id_mk, aksi, catatan: f.catatan.value }));
          tutup(); pesan('Keputusan tersimpan.'); await segarkan(); render();
        } catch (x) { pesan(x.message, true); }
      };
    });
  }

  function bisaCatatanLabel(m) {
    const u = S.user || {};
    return !!(u.superAdmin || u.admin || (u.roles || []).some(r => (r.peran === 'Admin Prodi' || r.peran === 'Sesprodi') && r.prodi === m.prodi));
  }
  function bisaSiapAmplop(m) {
    return (S.user.roles || []).some(r => r.peran === 'Admin Prodi' && r.prodi === m.prodi) || S.user.superAdmin;
  }

  async function muatPaket() {
    const wadah = $('#paketIsi');
    if (!wadah) return;
    try {
      const d = await API.baca('paket.daftar', {}, d2 => gambarPaket(wadah, d2));
      gambarPaket(wadah, d);
    } catch (x) { wadah.innerHTML = `<p class="petunjuk">${esc(x.message)}</p>`; }
  }
  function gambarPaket(wadah, daftar) {
    if (!daftar.length) { wadah.innerHTML = '<p class="petunjuk">Belum ada paket. Buat paket setelah MK berstatus Siap Cetak.</p>'; return; }
    const lamaBelum = daftar.filter(p => !/^P-/.test(p.paket_id) && !['Sudah dicetak', 'Digabung'].includes(p.status));
    wadah.innerHTML = `<p class="petunjuk">Satu paket per tanggal ujian (mis. P-15DES). MK Siap Cetak yang ditambahkan masuk ke paket tanggal ujiannya selama paket itu belum dicetak.</p>
      ${lamaBelum.length ? `<div class="info-kuota kuning" style="margin-bottom:10px">Ada ${lamaBelum.length} paket lama (${lamaBelum.map(p => esc(p.paket_id)).join(', ')}) yang belum dicetak. <button class="btn kecil utama" type="button" id="gabungPaket">Gabungkan per tanggal ujian</button></div>` : ''}
      <div class="tabel-wrap"><table><thead><tr><th>Paket</th><th>Status</th><th class="angka-kanan">MK</th><th class="angka-kanan">Eksemplar</th><th>Aksi</th></tr></thead><tbody>
      ${daftar.map(p => `<tr>
        <td><b>${esc(p.paket_id)}</b><br><small>${waktuIndo(p.dibuat_waktu)}</small></td>
        <td>${p.status === 'Sudah dicetak' ? '<span class="lencana hijau">Sudah dicetak</span>' : p.status === 'Digabung' ? '<span class="lencana abu">Digabung</span>' : '<span class="lencana kuning">Dibuat</span>'}</td>
        <td class="angka-kanan">${p.jumlah_mk}</td>
        <td class="angka-kanan">${p.jml_eksemplar}</td>
        <td><div class="baris-tombol">
          ${p.folder_url ? `<a class="btn kecil" href="${esc(p.folder_url)}" target="_blank" rel="noopener">Buka folder</a>` : ''}
          ${!['Sudah dicetak', 'Digabung'].includes(p.status) ? `<button class="btn kecil utama" type="button" data-cetak="${esc(p.paket_id)}">Tandai dicetak</button>` : ''}
        </div></td></tr>`).join('')}
      </tbody></table></div>`;
    if ($('#gabungPaket', wadah)) $('#gabungPaket', wadah).onclick = async () => {
      if (!confirm('Gabungkan paket lama yang belum dicetak ke paket per tanggal ujian? Folder lama ditandai "(digabung)" dan akses percetakan ke folder lama dicabut.')) return;
      try { const r = await kerjakan(() => API.tulis('paket.gabung', {})); pesan(`Digabung ke ${r.ke.map(h => h.paket).join(', ')}.`); await segarkan(); render(); }
      catch (x) { /* pesan sudah tampil */ }
    };
    $$('[data-cetak]', wadah).forEach(b => b.onclick = async () => {
      if (!confirm('Tandai ' + b.dataset.cetak + ' sudah dicetak? Akses percetakan akan dicabut.')) return;
      try { await kerjakan(() => API.tulis('paket.dicetak', { paketId: b.dataset.cetak })); pesan('Paket ditandai dicetak.'); await segarkan(); render(); }
      catch (x) { /* pesan sudah tampil */ }
    });
  }

  async function terimaSatu(m) {
    if (!confirm(`Terima naskah ${m.kode} dari percetakan?`)) return;
    try { await kerjakan(() => API.tulis('naskah.terima', { idMks: [m.id_mk] })); pesan('Naskah diterima.'); await segarkan(); render(); }
    catch (x) { /* pesan sudah tampil */ }
  }

  // ---- Siap amplop + cetak label (format label UTS/UAS) ----
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const KATA = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan'];
  function tglLabel(t) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t || '')); if (!m) return String(t || '');
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return `${HARI[d.getUTCDay()]}, ${+m[3]} ${BULAN[+m[2] - 1]} ${m[1]}`;
  }
  function judulLabel() {
    const c = S.config || {};
    const mt = /(UTS|UAS)\s+(Ganjil|Genap)\s+T\.?A\.?\s*([0-9]{4}\/[0-9]{4})/i.exec(c.periode_nama || '');
    const judul = c.label_judul || (mt ? `${/^uts$/i.test(mt[1]) ? 'UJIAN TENGAH SEMESTER' : 'UJIAN AKHIR SEMESTER'} ${mt[2].toUpperCase()}` : 'UJIAN SEMESTER');
    const ta = c.label_ta || (mt ? `TAHUN AKADEMIK ${mt[3]}` : '');
    return { judul, ta };
  }
  function ruangLabel(r) { r = String(r || '').trim(); return /^(ruang|aula|lab)/i.test(r) ? r : 'Ruang ' + r; }
  function semesterLabel(v) { const n = parseInt(v, 10); return n ? `${n}${KATA[n] ? ' (' + KATA[n] + ')' : ''}` : '-'; }
  function labelHtml(m, k, kode) {
    const { judul, ta } = judulLabel();
    const jam = String(k.jam || '').replace(/:/g, '.').replace(/\s*[–-]\s*/, ' - ');
    const namaMk = m.kelas.length > 1 ? `${m.nama} (${k.kelas})` : m.nama;
    const baris = [['Mata Kuliah', namaMk], ['Dosen Pengampu', m.dosen], ['Program Studi', m.prodi], ['Semester', semesterLabel(m.semester_ke)],
      ['Hari, Tanggal', tglLabel(k.tgl)], ['Jam/Ruang', `${jam} / ${ruangLabel(k.ruang)}`]];
    if (m.catatan_label) baris.push(['Catatan Dosen', m.catatan_label]);
    return `<section class="label-ujian"><div class="kop"><img src="img/logo-terang.png" alt=""><div><div>KEMENTERIAN KETENAGAKERJAAN RI</div><div>SEKRETARIAT JENDERAL</div><div>POLITEKNIK KETENAGAKERJAAN</div></div></div>
      <div class="judul"><div>${esc(judul)}</div><div>${esc(ta)}</div></div>
      <div class="isi-label"><table>${baris.map(([a, b]) => `<tr><th>${esc(a)}</th><td>:</td><td>${esc(b)}</td></tr>`).join('')}</table>
      <div class="label-edom">Pengawas: ingatkan mahasiswa mengisi <b>Evaluasi Dosen (EDOM)</b>. Presensi &amp; BA diisi di SIUJI setelah ujian.</div>
      ${kode ? `<div class="kode-kotak"><div class="kode-judul">KODE PRESENSI</div><div class="kode-isi">${esc(kode)}</div><div class="kode-ket">Ketik kode ini di aplikasi SIUJI, menu Pengawas ujian, untuk presensi.</div></div>` : ''}</div></section>`;
  }
  function cetakLabel(daftarMk, kodeMap, perHalaman) {
    let host = document.getElementById('cetakLabel');
    if (!host) { host = document.createElement('div'); host.id = 'cetakLabel'; document.body.appendChild(host); }
    const semua = [];
    daftarMk.forEach(m => m.kelas.forEach(k => semua.push(labelHtml(m, k, kodeMap && kodeMap[[k.ruang, k.tgl, String(k.jam).split('–')[0]].join('|')]))));
    const n = perHalaman === 2 ? 2 : 3, halaman = [];
    for (let i = 0; i < semua.length; i += n) halaman.push(`<div class="halaman-label">${semua.slice(i, i + n).join('')}</div>`);
    host.innerHTML = halaman.join('');
    document.body.classList.add('mode-cetak');
    const selesai = () => { document.body.classList.remove('mode-cetak'); host.innerHTML = ''; window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);
    setTimeout(() => window.print(), 150);
  }
  async function ambilKodeMap() {
    try {
      const d = await API.baca('pengawas.kodeAmplop', {});
      const mp = {}; d.forEach(r => { mp[[r.ruang, r.tgl, r.mulai].join('|')] = r.kode; }); return mp;
    } catch (x) { return null; }
  }
  function isiAmplop(el) {
    const layak = S.mkNyata.filter(m => [ST.DITERIMA, ST.AMPLOP].includes(m.status));
    el.innerHTML = `<div class="salam"><div><h1>Siap amplop</h1><p>Naskah yang sudah diterima dari percetakan. Tandai siap amplop, lalu cetak label per kelas.</p></div>
      <button class="btn utama" type="button" id="btnCetakLabel" disabled>Cetak label terpilih</button></div>
      <div class="kartu">${layak.length ? `<label class="baris-tombol" style="font-weight:600"><input type="checkbox" id="pilihSemua"> Pilih semua (${layak.length} MK)</label>
      <label class="baris-tombol"><input type="checkbox" id="sertakanKode" checked> Sertakan kode presensi bila tersedia</label>
      <label class="baris-tombol">Label per kertas A4 <select id="perHalaman" aria-label="Jumlah label per kertas"><option value="3" selected>3 label</option><option value="2">2 label</option></select></label>
      <ul class="daftar-amplop">${layak.map(m => `<li><label><input type="checkbox" data-pilih="${esc(m.id_mk)}"> <b>${esc(m.kode)}</b> ${esc(m.nama)}</label>
        <small>${m.kelas.length} kelas · ${esc(m.dosen)} · ${m.status === ST.AMPLOP ? 'Siap amplop' : 'Diterima'}</small>
        ${m.status === ST.DITERIMA && bisaSiapAmplop(m) ? `<button class="btn kecil" type="button" data-aksi-amplop="${esc(m.id_mk)}">Tandai siap amplop</button>` : ''}</li>`).join('')}</ul>`
      : '<p>Belum ada naskah yang diterima. Naskah muncul di sini setelah ditandai Diterima di menu Paket cetak.</p>'}</div>`;
    const pilih = () => $$('[data-pilih]:checked').map(b => layak.find(m => m.id_mk === b.dataset.pilih));
    const ubah = () => { const n = pilih().length; const t = $('#btnCetakLabel'); if (t) { t.disabled = !n; t.textContent = n ? `Cetak label (${n} MK)` : 'Cetak label terpilih'; } };
    $$('[data-pilih]').forEach(b => b.onchange = ubah);
    if ($('#pilihSemua')) $('#pilihSemua').onchange = e => { $$('[data-pilih]').forEach(b => { b.checked = e.target.checked; }); ubah(); };
    $$('[data-aksi-amplop]').forEach(b => b.onclick = () => formAmplop(layak.find(m => m.id_mk === b.dataset.aksiAmplop)));
    if ($('#btnCetakLabel')) $('#btnCetakLabel').onclick = async () => {
      const kode = $('#sertakanKode').checked ? await ambilKodeMap() : null;
      cetakLabel(pilih(), kode, Number($('#perHalaman').value));
    };
  }

  // ---- Persetujuan (Super Admin / Subbag AAKK) ----
  /** Pratinjau biaya cetak saat angka cadangan diubah (sebelum disimpan). */
  function simulasiCadangan(f) {
    const inp = f && f.cadangan_per_kelas, out = $('#simCadangan'); if (!inp || !out) return;
    const dasar = 'Eksemplar tiap kelas = peserta + cadangan. Berlaku untuk MK yang belum dicocokkan admin.';
    const tulis = d => {
      const c = d && d.cetak; if (!c || !document.body.contains(out)) return;
      const v = Number(inp.value);
      if (!Number.isInteger(v) || v < 0) { out.textContent = dasar; return; }
      const delta = v - c.cadangan, biaya = c.total_biaya + delta * c.per_cadangan.biaya, eks = c.total_eks + delta * c.per_cadangan.eks;
      const status = c.status === 'Menunggu naskah' ? 'belum bisa dinilai: belum ada naskah masuk, perkiraan memakai kuota penuh' : !(c.plafon > 0) ? 'plafon belum diisi' : biaya > c.plafon ? `melebihi plafon ${rp(biaya - c.plafon)}` : `di bawah plafon, sisa ${rp(c.plafon - biaya)}`;
      out.innerHTML = `${dasar}<br>Dengan cadangan <b>${v}</b>: ±${angkaID(eks)} eksemplar, perkiraan biaya cetak <b>${rp(biaya)}</b> (${esc(status)}).${c.harga > 0 ? '' : ' Harga per lembar belum diisi.'}`;
    };
    inp.oninput = () => tulis(S.dasbor);
    muatDasbor(d2 => { S.dasbor = d2; tulis(d2); }).then(d => { S.dasbor = d; tulis(d); }).catch(() => { /* pratinjau opsional */ });
  }
  async function isiPersetujuan(el) {
    el.innerHTML = '<div class="salam"><div><h1>Persetujuan</h1><p>Permintaan yang menunggu keputusan Anda.</p></div></div><div id="daftarSetuju" class="kartu">Memuat...</div>';
    let d;
    try { d = await API.baca('persetujuan.daftar', {}, () => { if (S.menu === 'persetujuan') isiPersetujuan(el); }); }
    catch (x) { $('#daftarSetuju').textContent = x.message; return; }
    const n = d.lembar.length + (d.rencana ? 1 : 0);
    const lembarHtml = d.lembar.map(l => `<article class="kartu" style="margin-bottom:12px">
        <span class="lencana kuning">Kelebihan lembar</span>
        <h3 style="margin:8px 0 4px">${esc(l.kode)} · ${esc(l.nama)}</h3>
        <p class="petunjuk">${esc(l.halaman)} halaman dari kuota ${esc(l.kuota)} · Dosen: ${esc(l.dosen)} · ${esc(l.prodi)}</p>
        <p><b>Alasan dosen:</b> ${esc(l.alasan || '-')}</p>
        <div class="baris-tombol"><button class="btn utama" type="button" data-lembar="setuju" data-id="${esc(l.id_mk)}">Setujui</button>
        <button class="btn" type="button" data-lembar="tolak" data-id="${esc(l.id_mk)}">Tolak</button></div></article>`).join('');
    const r = d.rencana;
    const rencanaHtml = r ? `<article class="kartu" style="margin-bottom:12px">
        <span class="lencana kuning">Jadwal pengawas</span>
        <h3 style="margin:8px 0 4px">Jadwal pengawas perlu persetujuan</h3>
        <p class="petunjuk">${esc(r.orang_hari)} orang-hari · biaya ${rp(r.biaya)}${r.plafon ? ' · plafon ' + rp(r.plafon) : ' · plafon belum diisi'}</p>
        <p><b>Alasan:</b> ${esc(r.alasan || '-')}</p>
        <div class="baris-tombol"><button class="btn utama" type="button" data-rencana="setuju">Setujui</button>
        <button class="btn" type="button" data-rencana="tolak">Tolak</button></div></article>` : '';
    $('#daftarSetuju').outerHTML = `<h2 style="font-size:17px;margin:0 0 10px">Menunggu keputusan (${n})</h2>` + (n ? lembarHtml + rencanaHtml : '<div class="kartu">Tidak ada permintaan yang menunggu.</div>');
    const c0 = S.config || {};
    el.insertAdjacentHTML('beforeend', `<section class="kartu" style="margin-top:14px"><h2>Pengaturan periode</h2>
      <form class="formulir" id="fPeriode" novalidate>
        <label>Nama periode<input name="periode_nama" value="${esc(c0.periode_nama || '')}" required></label>
        <label>Status<select name="periode_status"><option${c0.periode_status !== 'Selesai' ? ' selected' : ''}>Aktif</option><option${c0.periode_status === 'Selesai' ? ' selected' : ''}>Selesai</option></select></label>
        <label>Batas pengajuan soal (yyyy-mm-dd hh:mm WIB)<input name="batas_soal" value="${esc(c0.batas_soal || '')}" placeholder="2026-12-09 16:00"></label>
        <label>Cadangan eksemplar per kelas<input type="number" min="0" max="50" step="1" name="cadangan_per_kelas" value="${esc(c0.cadangan_per_kelas === undefined || c0.cadangan_per_kelas === '' ? 5 : c0.cadangan_per_kelas)}" inputmode="numeric"></label>
        <p class="petunjuk" id="simCadangan">Eksemplar tiap kelas = peserta + cadangan. Berlaku untuk MK yang belum dicocokkan admin.</p>
        <label>Target siap amplop (kosong = tidak ditampilkan)<input name="target_amplop" value="${esc(c0.target_amplop || '')}" placeholder="2026-12-12 16:00"></label>
        <label>Judul label ujian (kosong = otomatis dari nama periode)<input name="label_judul" value="${esc(c0.label_judul || '')}" placeholder="UJIAN TENGAH SEMESTER GANJIL"></label>
        <label>Tahun akademik di label (kosong = otomatis)<input name="label_ta" value="${esc(c0.label_ta || '')}" placeholder="TAHUN AKADEMIK 2026/2027"></label>
        <p class="pesan-error" id="errPeriode" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Simpan pengaturan</button></div></form></section>`);
    $('#fPeriode').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, er = $('#errPeriode'); er.hidden = true;
      const payload = {}; ['periode_nama', 'periode_status', 'batas_soal', 'cadangan_per_kelas', 'target_amplop', 'label_judul', 'label_ta'].forEach(k => { payload[k] = f[k].value; });
      try { await kerjakan(() => API.tulis('periode.simpan', payload)); S.dasbor = null; pesan('Pengaturan periode tersimpan.'); await segarkan(); render(); }
      catch (x) { er.textContent = x.message; er.hidden = false; }
    };
    simulasiCadangan($('#fPeriode'));
    const keputusan = (judul, perluAlasan, kirim) => modal(judul, `<form class="formulir" id="fPutus" novalidate>
        <label>Catatan${perluAlasan ? ' (wajib)' : ' (opsional)'}<textarea name="cat" rows="3"></textarea></label>
        <p class="pesan-error" id="errPutus" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Kirim keputusan</button></div></form>`, (w, tutup) => {
      w.querySelector('#fPutus').onsubmit = async e => {
        e.preventDefault();
        const cat = e.target.cat.value.trim();
        if (perluAlasan && !cat) { const er = w.querySelector('#errPutus'); er.textContent = 'Alasan wajib diisi.'; er.hidden = false; return; }
        try { await kerjakan(() => kirim(cat)); tutup(); pesan('Keputusan tersimpan.'); await segarkan(); render(); }
        catch (x) { const er = w.querySelector('#errPutus'); er.textContent = x.message; er.hidden = false; }
      };
    });
    $$('[data-lembar]').forEach(b => b.onclick = () => { const aksi = b.dataset.lembar, id = b.dataset.id;
      keputusan(aksi === 'setuju' ? 'Setujui kelebihan lembar' : 'Tolak kelebihan lembar', aksi === 'tolak', cat => API.tulis('lembar.putuskan', { idMk: id, aksi, catatan: cat })); });
    $$('[data-rencana]').forEach(b => b.onclick = () => { const aksi = b.dataset.rencana;
      keputusan(aksi === 'setuju' ? 'Setujui jadwal pengawas' : 'Tolak jadwal pengawas', aksi === 'tolak', cat => API.tulis('pengawas.putuskanAnggaran', { aksi, catatan: cat })); });
  }

  // ---- Impor jadwal (CSV) ----
  const KOLOM_JADWAL = ['prodi', 'kode_mk', 'nama_mk', 'sks', 'jenis', 'semester_ke', 'kelas', 'peserta', 'dosen', 'tgl_ujian', 'jam_mulai', 'jam_selesai', 'ruang'];
  function parseCsv(teks) {
    const baris = []; let f = '', r = [], q = false;
    const sep = (teks.split('\n')[0] || '').split(';').length > (teks.split('\n')[0] || '').split(',').length ? ';' : ',';
    for (let i = 0; i < teks.length; i++) {
      const ch = teks[i];
      if (q) { if (ch === '"' && teks[i + 1] === '"') { f += '"'; i++; } else if (ch === '"') q = false; else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { r.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && teks[i + 1] === '\n') i++; r.push(f); f = ''; if (r.some(x => x.trim() !== '')) baris.push(r); r = []; }
      else f += ch;
    }
    r.push(f); if (r.some(x => x.trim() !== '')) baris.push(r);
    if (!baris.length) return [];
    const kep = baris[0].map(x => x.replace(/^\uFEFF/, '').trim().toLowerCase());
    return baris.slice(1).map(b => { const o = {}; kep.forEach((k, i) => { if (k) o[k] = (b[i] || '').trim(); }); return o; });
  }
  function bukaImporJadwal() {
    modal('Impor jadwal ujian', `
      <form class="formulir" id="fImpor" novalidate>
        <p class="petunjuk">Unggah berkas CSV dengan kolom: <code>${KOLOM_JADWAL.join(', ')}</code>. Tanggal ditulis yyyy-mm-dd, jam hh:mm. Kolom <code>semester_ke</code> berisi angka semester (1, 3, 5) untuk label. Kolom wajib: prodi, kode_mk, nama_mk, kelas, tgl_ujian, jam_mulai, jam_selesai, ruang.</p>
        <p class="petunjuk"><button type="button" class="btn kecil" id="btnContoh">Unduh contoh CSV</button></p>
        <label>Berkas CSV<input type="file" id="berkasJadwal" accept=".csv,text/csv" required></label>
        <p id="ringkasImpor" class="petunjuk" aria-live="polite"></p>
        <p class="pesan-error" id="errImpor" hidden></p>
        <p class="petunjuk"><b>Perhatian:</b> impor menggantikan seluruh daftar MK dan jadwal kelas periode ini. Status dan dokumen MK yang sudah ada tidak dihapus.</p>
        <div class="baris-tombol"><button class="btn utama" type="submit" id="btnKirimImpor" disabled>Terapkan jadwal</button></div>
      </form>`, (w, tutup) => {
      let rows = [];
      w.querySelector('#btnContoh').onclick = () => {
        const csv = KOLOM_JADWAL.join(',') + '\nK3,K3101,Dasar Pemrograman,2,T,1,A,30,Nama Dosen,2026-12-15,08:30,10:30,K101\n';
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'contoh-jadwal.csv'; a.click();
      };
      w.querySelector('#berkasJadwal').onchange = async e => {
        const f = e.target.files[0], ring = w.querySelector('#ringkasImpor'), err = w.querySelector('#errImpor');
        err.hidden = true; rows = []; w.querySelector('#btnKirimImpor').disabled = true;
        if (!f) return;
        try {
          rows = parseCsv(await f.text());
          if (!rows.length) throw new Error('Berkas kosong atau tidak terbaca.');
          const mk = new Set(rows.map(r => r.prodi + '-' + r.kode_mk)).size;
          ring.textContent = `${rows.length} baris kelas, ${mk} mata kuliah siap diterapkan. Memeriksa bentrok…`;
          w.querySelector('#btnKirimImpor').disabled = false;
          try {
            const b = await API.panggil('jadwal.cekBentrok', { rows });
            const n = b.ruang.length;
            ring.innerHTML = `${rows.length} baris kelas, ${mk} mata kuliah siap diterapkan.<br>` + (n
              ? `<b style="color:var(--merah)">${n} bentrok ruang</b>: ` + b.ruang.slice(0, 5).map(x => `${esc(tglIndo(x.tgl))} ${esc(x.ruang)} (${esc(x.a.kode || x.a.nama)} ${esc(x.a.mulai)} &amp; ${esc(x.b.kode || x.b.nama)} ${esc(x.b.mulai)})`).join('; ') + (n > 5 ? ' …' : '') + '. Perbaiki berkas dulu, atau tetap terapkan.'
              : '<span style="color:var(--hijau)">Tidak ada bentrok ruang.</span>')
              + (b.mahasiswa.length ? ` <b style="color:var(--kuning)">${b.mahasiswa.length} bentrok mahasiswa</b> (MK satu semester di jam yang sama).` : '')
              + (b.dosen.length ? ` ${b.dosen.length} dosen punya dua ujian di jam yang sama.` : '');
          } catch (x) { ring.textContent = `${rows.length} baris kelas, ${mk} mata kuliah siap diterapkan.`; }
        } catch (x) { ring.textContent = ''; err.textContent = x.message; err.hidden = false; }
      };
      w.querySelector('#fImpor').onsubmit = async e => {
        e.preventDefault();
        try {
          const h = await kerjakan(() => API.tulis('jadwal.terapkan', { rows }));
          tutup(); pesan(`Jadwal diterapkan: ${h.mk} MK, ${h.kelas} kelas.` + (h.yatim && h.yatim.length ? ` ${h.yatim.length} MK lama tidak ada di jadwal baru.` : '')); await segarkan(); render();
        } catch (x) { const er = w.querySelector('#errImpor'); er.textContent = x.message; er.hidden = false; }
      };
    });
  }

  function formAmplop(m) {
    modal(`Siap amplop · ${m.kode}`, `
      <form class="formulir" id="fAmplop" novalidate>
        <p class="petunjuk">Pastikan ketiga hal berikut sudah dicek sebelum amplop disiapkan.</p>
        <label class="baris-tombol" style="font-weight:600"><input type="checkbox" name="naskah" required> Naskah sesuai label amplop</label>
        <label class="baris-tombol" style="font-weight:600"><input type="checkbox" name="daftar_hadir" required> Daftar hadir sudah ada</label>
        <label class="baris-tombol" style="font-weight:600"><input type="checkbox" name="berita_acara" required> Berita acara sudah ada</label>
        <p class="pesan-error" id="errAmplop" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Tandai siap amplop</button></div>
      </form>`, (w, tutup) => {
      w.querySelector('#fAmplop').onsubmit = async e => {
        e.preventDefault();
        const f = e.target;
        const cek = { naskah: f.naskah.checked, daftar_hadir: f.daftar_hadir.checked, berita_acara: f.berita_acara.checked };
        try {
          await kerjakan(() => API.tulis('amplop.siap', { idMk: m.id_mk, cek }));
          tutup(); pesan('MK siap amplop.'); await segarkan(); render();
        } catch (x) { $('#errAmplop').textContent = x.message; $('#errAmplop').hidden = false; }
      };
    });
  }

  async function aksiPaket(idMks) {
    if (!confirm(`Buat paket cetak dari ${idMks.length} naskah yang dipilih?`)) return;
    try {
      const r = await kerjakan(() => API.tulis('paket.buat', { idMks }));
      poolPilih = null;
      pesan(`${r.mk || 0} MK masuk ke paket ${r.paket || ''}.`);
      await segarkan(); render();
    } catch (x) { /* pesan sudah tampil */ }
  }

  /* ---------- Pengawas ---------- */
  function isiPengawas(el) {
    const pengelola = S.user.pengelola || S.user.superAdmin || S.user.admin;
    const rekap = pengelola || S.user.keuangan;
    const tabs = [['saya', 'Jadwal saya']].concat(pengelola ? [['kelola', 'Kelola jadwal']] : []).concat(rekap ? [['rekap', 'Rekap pengawas']] : []);
    el.innerHTML = `<div class="salam"><div><h1>Pengawas ujian</h1><p>Jadwal mengawas Anda dan presensi.</p></div></div>
      ${tabs.length > 1 ? `<div class="baris-tombol" role="tablist" style="margin-bottom:14px">${tabs.map(([id, t]) => `<button class="btn" type="button" data-tab-pg="${id}" id="tab${id[0].toUpperCase() + id.slice(1)}">${t}</button>`).join('')}</div>` : ''}
      <div id="pgIsi"></div>`;
    if (S.user.pengelola || S.user.admin || S.user.superAdmin || S.user.keuangan) {
      pasangDasborMenu('pengawas', el);
      let tutup = {}; try { tutup = JSON.parse(localStorage.getItem(DAS_TUTUP_KEY) || '{}'); } catch (x) { tutup = {}; }
      const ring = el.querySelector('[data-das="pengawas"]') || el.querySelector('.salam');
      ring.insertAdjacentHTML('afterend', `<details class="das-menu" data-das="simpg"${tutup.simpg ? '' : ' open'}><summary>Simulasi honor & aturan sesi</summary><div id="simPgWadah"></div></details>`);
      const det = el.querySelector('[data-das="simpg"]');
      det.addEventListener('toggle', () => { tutup.simpg = !det.open; try { localStorage.setItem(DAS_TUTUP_KEY, JSON.stringify(tutup)); } catch (x) { /* abaikan */ } });
      pasangSimPengawas($('#simPgWadah'));
    }
    $$('[data-tab-pg]', el).forEach(b => b.onclick = () => tampilTab(b.dataset.tabPg));
    tampilTab(S.tabPg && tabs.some(t => t[0] === S.tabPg) ? S.tabPg : 'saya');
  }
  function tampilTab(tab) {
    S.tabPg = tab;
    $$('[data-tab-pg]').forEach(b => { const on = b.dataset.tabPg === tab; b.classList.toggle('utama', on); b.setAttribute('aria-pressed', on); });
    if (tab === 'kelola') return kelolaPengawas($('#pgIsi'));
    if (tab === 'rekap') return rekapPengawas($('#pgIsi'));
    return jadwalSaya($('#pgIsi'));
  }

  /* ---------- Rekap pengawas ---------- */
  async function rekapPengawas(el) {
    el.innerHTML = '<div class="kartu">Memuat rekap…</div>';
    try {
      const d = await API.baca('pengawas.rekap', {}, d2 => { if (S.tabPg === 'rekap' && document.body.contains(el)) gambarRekap(el, d2); });
      gambarRekap(el, d);
    } catch (x) { el.innerHTML = `<div class="kartu">${esc(x.message)}</div>`; }
  }
  function gambarRekap(el, d) {
    const r = d.ringkas, saring = S.rk = S.rk || { jenis: 'semua', cari: '', kel: '' };
    const model = rkModel(d), keyScroll = window.scrollY;
    const bk = S.rkBuka = S.rkBuka || { beban: false, tanggal: false, matriks: true, daftar: false };   // bagian yang terbuka; awalnya hanya Matriks pembagian
    if (!d.orang.length && !d.tanggal.length) { el.innerHTML = '<div class="kartu">Belum ada jadwal ujian atau draf pengawas.</div>'; return; }
    const statusTeks = { Terbit: 'Terbit', Draf: 'Draf (belum terbit)', Diajukan: 'Menunggu persetujuan', Disetujui: 'Disetujui, belum terbit', Ditolak: 'Ditolak', 'Belum ada': 'Belum ada draf' }[d.status] || d.status;
    el.innerHTML = `
      <div class="baris-tombol" style="justify-content:space-between;margin-bottom:10px">
        <span class="petunjuk">Status jadwal: <b>${esc(statusTeks)}</b> · ketuk judul bagian untuk membuka atau menutup · rata-rata ${String(d.rata).replace('.', ',')} sesi per orang · diperbarui setiap ada perubahan</span>
        <span class="baris-tombol"><button class="btn" type="button" id="unduhRekap">Unduh Excel</button>${d.bisa_pindah ? '<button class="btn" type="button" id="unduhEdit">Unduh untuk diedit</button><button class="btn" type="button" id="unggahEdit">Unggah perbaikan</button><input type="file" id="berkasEdit" accept=".xlsx" hidden>' : ''}<button class="btn" type="button" id="cetakDaftar">Cetak daftar</button><button class="btn" type="button" id="cetakMatriks">Cetak matriks</button></span>
      </div>
      <div class="kisi kisi-4" style="margin-bottom:14px">
        <div class="kartu stat"><span class="ket">Pengawas</span><span class="angka">${r.pengawas}</span></div>
        <div class="kartu stat"><span class="ket">Sesi terisi</span><span class="angka">${r.sesi_terisi}<small style="font-size:15px;color:var(--teks-2)"> / ${r.sesi_total}</small></span></div>
        <div class="kartu stat"><span class="ket">Ruang kosong</span><span class="angka" style="color:${r.kosong ? 'var(--merah)' : 'inherit'}">${r.kosong}</span></div>
        <div class="kartu stat"><span class="ket">Belum konfirmasi</span><span class="angka" style="color:${r.belum_konfirmasi ? 'var(--kuning)' : 'inherit'}">${r.belum_konfirmasi}</span></div>
      </div>
      <details class="kartu rk-lipat" data-lp="beban"${bk.beban ? ' open' : ''}><summary><h2>Beban per orang</h2><span class="rk-ring">${r.pengawas} pengawas</span>${r.tinggi ? `<span class="lencana kuning">${r.tinggi} beban tinggi</span>` : ''}${r.rendah ? `<span class="lencana biru">${r.rendah} beban rendah</span>` : ''}</summary>
        <div class="baris-tombol" style="margin:6px 0 10px">
          ${[['semua', 'Semua'], ['Dosen', 'Dosen'], ['Tendik', 'Tendik']].map(([k, t]) => `<button class="btn kecil${saring.jenis === k ? ' utama' : ''}" type="button" data-jenis="${k}">${t}</button>`).join('')}
          <select id="kelRekap" aria-label="Kelompok" style="min-height:36px;border-radius:8px;border:1px solid var(--garis);background:var(--kartu);padding:4px 8px"><option value="">Kelompok: semua</option>${model.kelompok.map(([k, t]) => `<option value="${esc(k)}"${saring.kel === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
          <input type="search" id="cariRekap" placeholder="Cari nama" aria-label="Cari nama" style="max-width:200px" value="${esc(saring.cari)}">
        </div>
        <div class="rk-legenda"><span>Angka di kotak = sesi pada hari itu:</span><span><i class="rk-s1"></i>1 sesi</span><span><i class="rk-s2"></i>2 sesi</span><span><i class="rk-s3"></i>3 sesi</span>
          <span class="lencana kuning">Beban tinggi</span><span class="lencana biru">Beban rendah</span></div>
        <div id="rkEkstrem" class="kisi kisi-2" style="margin:10px 0"></div>
        <div id="rkBatang"></div>
      </details>
      <details class="kartu rk-lipat" data-lp="tanggal"${bk.tanggal ? ' open' : ''}><summary><h2>Per tanggal</h2><span class="rk-ring">${r.sesi_terisi} / ${r.sesi_total} ruang terisi</span>${r.kosong ? `<span class="lencana merah">${r.kosong} ruang kosong</span>` : ''}</summary>
        <div class="rk-legenda"><span><i class="rk-isi"></i>Ruang terisi</span><span><i class="rk-kosong"></i>Ruang kosong</span></div>
        ${(() => { const mx = Math.max(1, ...d.tanggal.map(t => t.total)); return d.tanggal.map(t => `<div class="rk-baris">
          <div class="rk-nama">${tglIndo(t.tgl)}</div>
          <div class="rk-jalur"><div class="rk-tgl" style="width:${t.total / mx * 100}%"><span class="rk-isi" style="flex:${t.terisi}">${t.terisi || ''}</span>${t.kosong ? `<span class="rk-kosong" style="flex:${t.kosong}">${t.kosong}</span>` : ''}</div></div>
          <div class="rk-angka">${t.terisi}/${t.total} ruang<br>${t.pengawas} pengawas</div></div>`).join(''); })()}
      </details>
      <details class="kartu rk-lipat" data-lp="matriks"${bk.matriks ? ' open' : ''}><summary><h2>Matriks pembagian</h2><span class="rk-ring">${model.orang.length} nama</span>${model.orang.filter(o => !o.jml).length ? `<span class="lencana merah">${model.orang.filter(o => !o.jml).length} belum dijadwalkan</span>` : ''}</summary>
        <p class="petunjuk" id="rkMatInfo"></p>
        <div id="rkUndo"></div>
        <div id="rkMatriks"></div></details>
      <details class="kartu rk-lipat" data-lp="daftar"${bk.daftar ? ' open' : ''}><summary><h2>Jadwal per orang</h2><span class="rk-ring">${d.orang.length} orang</span>${r.belum_konfirmasi ? `<span class="lencana kuning">${r.belum_konfirmasi} belum konfirmasi</span>` : ''}</summary><div id="rkDaftar"></div></details>`;
    $$('details[data-lp]', el).forEach(x => x.addEventListener('toggle', () => { S.rkBuka[x.dataset.lp] = x.open; }));
    const gambar = () => {
      const q = saring.cari.toLowerCase();
      const kelOk = n => !saring.kel || (model.peta[n] && model.peta[n].kelompok.includes(saring.kel));
      const daftar = d.orang.filter(o => (saring.jenis === 'semua' || o.jenis === saring.jenis) && (!q || o.nama.toLowerCase().includes(q)) && kelOk(o.nama));
      rkGambarMatriks(el, d, model, saring);
      const mx = Math.max(1, ...d.orang.map(o => o.jml_hari));
      const tanda = o => o.tanda === 'tinggi' ? ' <span class="lencana kuning">Beban tinggi</span>' : o.tanda === 'rendah' ? ' <span class="lencana biru">Beban rendah</span>' : o.satu_sesi ? ` <span class="lencana abu">${o.sesi_tetap || 1} sesi/hari</span>` : '';
      $('#rkBatang', el).innerHTML = daftar.length ? daftar.map(o => `<div class="rk-baris">
          <div class="rk-nama">${esc(o.nama)}<small>${esc(o.jenis)}${tanda(o)}</small></div>
          <div class="rk-jalur">${o.hari.map(h => `<span class="rk-hari rk-s${Math.min(h.sesi, 3)}" style="width:${100 / mx}%" title="${esc(tglIndo(h.tgl) + ': ' + h.sesi + ' sesi (' + h.rincian.map(x => x.mulai + ' ' + x.ruang).join(', ') + ')')}"><b>${h.sesi}</b></span>`).join('')}</div>
          <div class="rk-angka">${o.jml_hari} hari<br>${o.jml_sesi} sesi</div></div>`).join('')
        + `<div class="rk-baris rk-sumbu"><div class="rk-nama"></div><div class="rk-jalur">${Array.from({ length: mx }, (_, i) => `<span style="width:${100 / mx}%">${i + 1}</span>`).join('')}</div><div class="rk-angka"></div></div>
           <p class="petunjuk" style="text-align:center;margin:0">Jumlah hari bertugas</p>` : '<p class="petunjuk">Tidak ada yang cocok.</p>';
      const urut = daftar.slice().sort((a, b) => b.jml_sesi - a.jml_sesi || b.jml_hari - a.jml_hari);
      $('#rkEkstrem', el).innerHTML = urut.length ? `<div class="pita hijau"><span>Terbanyak: <b>${esc(urut[0].nama)}</b> · ${urut[0].jml_hari} hari, ${urut[0].jml_sesi} sesi</span></div>
        <div class="pita kuning"><span>Tersedikit: <b>${esc(urut[urut.length - 1].nama)}</b> · ${urut[urut.length - 1].jml_hari} hari, ${urut[urut.length - 1].jml_sesi} sesi</span></div>` : '';
      $('#rkDaftar', el).innerHTML = daftar.map(o => `<details class="faq-item"><summary>${esc(o.nama)} <small class="petunjuk">· ${o.jml_hari} hari · ${o.jml_sesi} sesi${o.belum_konfirmasi ? ' · ' + o.belum_konfirmasi + ' belum konfirmasi' : ''}</small></summary>
        <div class="faq-jawab">${o.hari.map(h => `<b>${tglIndo(h.tgl)}</b>: ${h.rincian.map(x => `${esc(x.mulai)}–${esc(x.selesai)} ${esc(x.ruang)} (${esc(x.mk)})`).join('; ')}`).join('<br>')}</div></details>`).join('') || '<p class="petunjuk">Tidak ada yang cocok.</p>';
    };
    $$('[data-jenis]', el).forEach(b => b.onclick = () => { saring.jenis = b.dataset.jenis; $$('[data-jenis]', el).forEach(x => x.classList.toggle('utama', x === b)); gambar(); });
    $('#cariRekap', el).oninput = e => { saring.cari = e.target.value.trim(); gambar(); };
    $('#kelRekap', el).onchange = e => { saring.kel = e.target.value; gambar(); };
    $('#unduhRekap', el).onclick = () => unduhRekap(d);
    if (d.bisa_pindah) {
      $('#unduhEdit', el).onclick = () => unduhEditPengawas(d);
      $('#unggahEdit', el).onclick = () => { const f = $('#berkasEdit', el); f.value = ''; f.click(); };
      $('#berkasEdit', el).onchange = e => { const f = e.target.files[0]; if (f) unggahEditPengawas(f, el); };
    }
    $('#cetakDaftar', el).onclick = () => cetakRekapPengawas(d, model, saring, 'daftar');
    $('#cetakMatriks', el).onclick = () => cetakRekapPengawas(d, model, saring, 'matriks');
    gambar();
    window.scrollTo(0, keyScroll);
  }
  const rkNamaKel = k => k.startsWith('jenis:') ? k.slice(6) : k === 'pengampu' ? 'Pengampu mata kuliah' : k.startsWith('prodi:') ? 'Dosen prodi ' + k.slice(6) : k.startsWith('unit:') ? 'Tendik unit ' + k.slice(5) : k;
  /** Gabungan kandidat (semua yang bisa mengawas) dan jadwalnya, plus daftar kelompok untuk filter. */
  function rkModel(d) {
    const peta = {};
    (d.kandidat || []).forEach(k => { peta[k.nama] = { nama: k.nama, jenis: k.jenis, unit: k.unit, kelompok: k.kelompok || [], sesi_tetap: k.sesi_tetap || 0, hari_maks: k.hari_maks || 0, hari: {}, jml: 0 }; });
    d.orang.forEach(o => {
      const x = peta[o.nama] = peta[o.nama] || { nama: o.nama, jenis: o.jenis, unit: o.unit, kelompok: [], sesi_tetap: o.sesi_tetap || 0, hari_maks: o.hari_maks || 0, hari: {}, jml: 0 };
      o.hari.forEach(h => { x.hari[h.tgl] = h.rincian; x.jml += h.sesi; });
    });
    const orang = Object.values(peta).sort((a, b) => a.jenis.localeCompare(b.jenis) || a.nama.localeCompare(b.nama, 'id'));
    const JAB = ['Admin Prodi', 'Admin Akademik', 'Kaprodi dan Sesprodi', 'Wadir', 'Kasubbag UK', 'Kasubbag AAKK'];
    const kunci = [...new Set(orang.flatMap(o => o.kelompok))];
    const urut = k => JAB.includes(k) ? JAB.indexOf(k) : k.startsWith('jenis:') ? 20 : k === 'pengampu' ? 30 : k.startsWith('prodi:') ? 40 : 50;
    const kelompok = kunci.sort((a, b) => urut(a) - urut(b) || a.localeCompare(b)).map(k => [k, `${rkNamaKel(k)} (${orang.filter(o => o.kelompok.includes(k)).length})`]);
    const slot = {}; (d.jadwal || []).forEach(j => { slot[j.slot_id] = j; });
    return { peta, orang, kelompok, slot, tanggal: d.tanggal.map(t => t.tgl) };
  }
  const rkPendek = t => { const x = new Date(t + 'T00:00:00+07:00'); return isNaN(x) ? t : x.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'Asia/Jakarta' }); };
  /** Matriks nama × tanggal. Pengelola Pengawas dan Super Admin bisa menyeret sesi ke nama lain (atau ketuk sesi, lalu ketuk nama tujuan). */
  function rkGambarMatriks(el, d, model, saring) {
    const q = saring.cari.toLowerCase(), box = $('#rkMatriks', el), bisa = !!d.bisa_pindah;
    const tampil = model.orang.filter(o => (saring.jenis === 'semua' || o.jenis === saring.jenis) && (!q || o.nama.toLowerCase().includes(q)) && (!saring.kel || o.kelompok.includes(saring.kel)));
    const belum = tampil.filter(o => !o.jml).length;
    $('#rkMatInfo', el).innerHTML = bisa
      ? `Seret sesi (kotak biru) ke baris nama lain untuk memindahkan, atau ke sesi lain untuk menukar. Atau ketuk sesi lalu ketuk nama tujuan (pindah) atau sesi lain (tukar). ★ oranye = pengawas adalah pengampu MK itu. Hijau = aman, kuning = melebihi sesi per hari atau maksimal hari, merah = bentrok jam. ${tampil.length} nama${belum ? `, <b>${belum} belum dijadwalkan</b> (baris bertanda merah)` : ''}.`
      : `★ oranye = pengawas adalah pengampu MK itu. ${tampil.length} nama${belum ? `, <b>${belum} belum dijadwalkan</b>` : ''}. Memindahkan sesi hanya bisa dilakukan Pengelola Pengawas dan Super Admin.`;
    const u = S.rkUndo;
    $('#rkUndo', el).innerHTML = u ? `<div class="pita kuning" style="margin-bottom:10px"><span>${u.tukar ? `Ditukar: ${esc(u.teks)} · ${esc(u.ket)}` : `Dipindah: ${esc(u.teks)} · ${esc(u.dari || '(kosong)')} → ${esc(u.ke)}`}</span><span><button class="btn kecil" type="button" id="rkUrung">Urungkan</button> <button class="btn kecil" type="button" id="rkTutupUndo">Tutup</button></span></div>` : '';
    if (!tampil.length) { box.innerHTML = '<p class="petunjuk">Tidak ada yang cocok.</p>'; return; }
    const cap = o => o.sesi_tetap || 3;
    const sel = S.rkPilih || '';
    box.innerHTML = `<div class="rk-mat-wrap"><table class="rk-mat"><thead><tr><th class="rk-n">Nama</th>${model.tanggal.map(t => `<th>${esc(rkPendek(t))}</th>`).join('')}<th>Sesi</th></tr></thead><tbody>
      ${tampil.map((o, i) => `<tr data-p="${i}" class="${o.jml ? '' : 'rk-belum'}"><th class="rk-n">${esc(o.nama)}<small>${esc(o.jenis)}${o.unit ? ' · ' + esc(o.unit) : ''}${o.sesi_tetap ? ` · <b>${o.sesi_tetap} sesi/hari</b>` : ''}${o.hari_maks ? ` · <b>maks ${o.hari_maks} hari</b>` : ''}${o.jml ? '' : ' · belum dijadwalkan'}</small></th>
        ${model.tanggal.map(t => { const rin = (o.hari[t] || []).slice().sort((a, b) => a.mulai.localeCompare(b.mulai)); return `<td class="${rin.length > cap(o) ? 'rk-lebih' : ''}">${rin.map(x => `<button type="button" class="rk-chip${x.pengampu ? ' pengampu' : ''}${sel === x.slot_id ? ' pilih' : ''}" data-slot="${esc(x.slot_id)}" ${bisa && x.slot_id ? 'draggable="true"' : ''} title="${esc(x.mulai + '–' + x.selesai + ' · ' + x.ruang + ' · ' + x.mk + (x.kelas ? ' (' + x.kelas + ')' : '') + (x.pengampu ? ' · Pengampu MK ini' : ''))}">${x.pengampu ? '★ ' : ''}${esc(x.mulai)} ${esc(x.ruang)}</button>`).join('')}</td>`; }).join('')}
        <td class="rk-tot">${o.jml}</td></tr>`).join('')}</tbody></table></div>`;
    const cek = (slotId, o) => {
      const sl = model.slot[slotId]; if (!sl) return { bentrok: true, lebih: false };
      const lain = (o.hari[sl.tgl] || []).filter(x => x.slot_id !== slotId);
      const hariLain = Object.keys(o.hari).filter(t => t !== sl.tgl && (o.hari[t] || []).some(x => x.slot_id !== slotId)).length;
      return { bentrok: lain.some(x => keMenit(x.mulai) < keMenit(sl.selesai) && keMenit(sl.mulai) < keMenit(x.selesai)), lebih: lain.length + 1 > cap(o) || (!!o.hari_maks && !lain.length && !(o.hari[sl.tgl] || []).length && hariLain + 1 > o.hari_maks) };
    };
    const pindah = async (slotId, nama) => {
      const sl = model.slot[slotId]; if (!sl) return;
      const dari = sl.pengawas || '';
      if (nama === dari) return;
      const y = scrollMat(box), tahan = window.scrollY;
      try {
        const r = await kerjakan(() => API.tulis('pengawas.pindah', { slotId, nama, paksa: true }));
        S.rkUndo = { slotId, dari, ke: nama || '(kosong)', teks: `${sl.mk} · ${rkPendek(sl.tgl)} ${sl.mulai} ${sl.ruang}` }; S.rkPilih = '';
        const d2 = await API.baca('pengawas.rekap', {});
        gambarRekap(el, d2); scrollMat($('#rkMatriks', el), y); window.scrollTo(0, tahan);
        pesan(r.peringatan && r.peringatan.length ? 'Dipindahkan. Perhatian: ' + r.peringatan[0] : 'Sesi dipindahkan.');
      } catch (x) { /* pesan sudah tampil */ }
    };
    const tukar = async (slotA, slotB, undo) => {
      const a = model.slot[slotA], b = model.slot[slotB]; if (!a || !b || slotA === slotB) return;
      if (!a.pengawas || !b.pengawas) return pesan('Menukar hanya untuk dua sesi yang sudah ada pengawasnya.', true);
      if (a.pengawas === b.pengawas) return pesan('Kedua sesi sudah milik orang yang sama.', true);
      const y = scrollMat(box), tahan = window.scrollY, nA = a.pengawas, nB = b.pengawas;
      try {
        const r = await kerjakan(() => API.tulis('pengawas.tukar', { slotA, slotB, paksa: true }));
        S.rkUndo = undo ? null : { tukar: [slotA, slotB], teks: `${nA} ⇄ ${nB}`, ket: `${rkPendek(a.tgl)} ${a.mulai} ${a.ruang} ⇄ ${rkPendek(b.tgl)} ${b.mulai} ${b.ruang}` }; S.rkPilih = '';
        const d2 = await API.baca('pengawas.rekap', {});
        gambarRekap(el, d2); scrollMat($('#rkMatriks', el), y); window.scrollTo(0, tahan);
        pesan(r.peringatan && r.peringatan.length ? 'Ditukar. Perhatian: ' + r.peringatan[0] : (undo ? 'Penukaran dibatalkan.' : 'Dua sesi ditukar.'));
      } catch (x) { /* pesan sudah tampil */ }
    };
    const scrollMat = (b, y) => { const w = b && b.querySelector('.rk-mat-wrap'); if (!w) return null; if (y) { w.scrollLeft = y.x; w.scrollTop = y.y; return y; } return { x: w.scrollLeft, y: w.scrollTop }; };
    if ($('#rkUrung', el)) $('#rkUrung', el).onclick = async () => {
      const un = S.rkUndo; S.rkUndo = null;
      if (un.tukar) return tukar(un.tukar[0], un.tukar[1], true);
      const y = scrollMat(box);
      try { await kerjakan(() => API.tulis('pengawas.pindah', { slotId: un.slotId, nama: un.dari, paksa: true })); const d2 = await API.baca('pengawas.rekap', {}); gambarRekap(el, d2); scrollMat($('#rkMatriks', el), y); pesan('Dibatalkan, sesi kembali ke ' + (un.dari || '(kosong)') + '.'); } catch (x) { /* pesan tampil */ }
    };
    if ($('#rkTutupUndo', el)) $('#rkTutupUndo', el).onclick = () => { S.rkUndo = null; $('#rkUndo', el).innerHTML = ''; };
    if (!bisa) return;
    const tandai = (tr, slotId) => { tr.classList.remove('rk-ok', 'rk-warn', 'rk-no'); if (!tr || !slotId) return; const c = cek(slotId, tampil[+tr.dataset.p]); tr.classList.add(c.bentrok ? 'rk-no' : c.lebih ? 'rk-warn' : 'rk-ok'); };
    let seret = '';
    box.ondragstart = e => { const c = e.target.closest && e.target.closest('.rk-chip'); if (!c) return; seret = c.dataset.slot; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', seret); } catch (x) { /* abaikan */ } };
    box.ondragover = e => { const tr = e.target.closest && e.target.closest('tr[data-p]'); if (!tr || !seret) return; e.preventDefault(); if (e.target.closest('.rk-chip')) { $$('.rk-ok,.rk-warn,.rk-no', box).forEach(x => x.classList.remove('rk-ok', 'rk-warn', 'rk-no')); return; } $$('.rk-ok,.rk-warn,.rk-no', box).forEach(x => { if (x !== tr) x.classList.remove('rk-ok', 'rk-warn', 'rk-no'); }); tandai(tr, seret); };
    box.ondrop = e => { const tr = e.target.closest && e.target.closest('tr[data-p]'); if (!tr || !seret) return; e.preventDefault(); const id = seret; seret = ''; const tc = e.target.closest('.rk-chip'); if (tc && tc.dataset.slot !== id) { $$('.rk-ok,.rk-warn,.rk-no', box).forEach(x => x.classList.remove('rk-ok', 'rk-warn', 'rk-no')); return tukar(id, tc.dataset.slot); } $$('.rk-ok,.rk-warn,.rk-no', box).forEach(x => x.classList.remove('rk-ok', 'rk-warn', 'rk-no')); const o = tampil[+tr.dataset.p]; if (cek(id, o).bentrok) return pesan(`${o.nama} sudah punya sesi yang bentrok jamnya.`, true); pindah(id, o.nama); };
    box.ondragend = () => { seret = ''; $$('.rk-ok,.rk-warn,.rk-no', box).forEach(x => x.classList.remove('rk-ok', 'rk-warn', 'rk-no')); };
    box.onclick = e => {
      const c = e.target.closest('.rk-chip');
      if (c && bisa && S.rkPilih && S.rkPilih !== c.dataset.slot) return tukar(S.rkPilih, c.dataset.slot);
      if (c) { S.rkPilih = S.rkPilih === c.dataset.slot ? '' : c.dataset.slot; $$('.rk-chip', box).forEach(x => x.classList.toggle('pilih', x.dataset.slot === S.rkPilih)); return; }
      const tr = e.target.closest('tr[data-p]');
      if (tr && S.rkPilih) { const o = tampil[+tr.dataset.p], id = S.rkPilih; if (cek(id, o).bentrok) return pesan(`${o.nama} sudah punya sesi yang bentrok jamnya.`, true); pindah(id, o.nama); }
    };
  }
  /** Lembar tambahan Excel: per orang per hari, matriks, belum dijadwalkan, ruang tanpa pengawas. */
  function rkSheetTambahan(d) {
    const m = rkModel(d), hariNama = t => tglIndo(t);
    const baris = [];
    m.orang.forEach(o => {
      const tgls = Object.keys(o.hari).sort();
      if (!tgls.length) { baris.push([o.nama, o.jenis, o.unit, '', '', '', '', '', '(belum dijadwalkan)', '', 0, '']); return; }
      tgls.forEach(t => o.hari[t].slice().sort((a, b) => a.mulai.localeCompare(b.mulai)).forEach(x => baris.push([o.nama, o.jenis, o.unit, t, hariNama(t), x.mulai, x.selesai, x.ruang, x.prodi || '', x.kode || '', x.mk, x.kelas || '', o.hari[t].length, x.pengampu ? 'Ya' : ''])));
    });
    const tgl = m.tanggal;
    return [
      { nama: 'Per orang per hari', kolom: [{ judul: 'Nama', lebar: 30 }, { judul: 'Jenis', lebar: 9 }, { judul: 'Unit/prodi', lebar: 16 }, { judul: 'Tanggal', lebar: 12 }, { judul: 'Hari', lebar: 18 }, { judul: 'Mulai', lebar: 8 }, { judul: 'Selesai', lebar: 8 }, { judul: 'Ruang', lebar: 12 }, { judul: 'Prodi', lebar: 12 }, { judul: 'Kode MK', lebar: 10 }, { judul: 'Mata kuliah', lebar: 34 }, { judul: 'Kelas', lebar: 10 }, { judul: 'Sesi hari itu', lebar: 13 }, { judul: 'Pengampu MK', lebar: 12 }], baris },
      { nama: 'Matriks', kolom: [{ judul: 'Nama', lebar: 30 }, { judul: 'Jenis', lebar: 9 }, { judul: 'Unit/prodi', lebar: 16 }].concat(tgl.map(t => ({ judul: t, lebar: 26 })), [{ judul: 'Jumlah hari', lebar: 12 }, { judul: 'Jumlah sesi', lebar: 12 }]),
        baris: m.orang.map(o => [o.nama, o.jenis, o.unit].concat(tgl.map(t => (o.hari[t] || []).slice().sort((a, b) => a.mulai.localeCompare(b.mulai)).map(x => `${x.pengampu ? '★ ' : ''}${x.ruang} ${x.mulai}-${x.selesai} · ${[x.prodi, x.kode].filter(Boolean).join(' ')} ${x.mk}`).join(' | ')), [Object.keys(o.hari).length, o.jml])) },
      { nama: 'Belum dijadwalkan', kolom: [{ judul: 'Nama', lebar: 30 }, { judul: 'Jenis', lebar: 9 }, { judul: 'Unit/prodi', lebar: 16 }, { judul: 'Sesi per hari', lebar: 14 }], baris: m.orang.filter(o => !o.jml).map(o => [o.nama, o.jenis, o.unit, o.sesi_tetap ? o.sesi_tetap + ' sesi' : 'otomatis']) },
      { nama: 'Ruang tanpa pengawas', kolom: [{ judul: 'Tanggal', lebar: 12 }, { judul: 'Mulai', lebar: 8 }, { judul: 'Selesai', lebar: 8 }, { judul: 'Ruang', lebar: 12 }, { judul: 'Prodi', lebar: 12 }, { judul: 'Kode MK', lebar: 10 }, { judul: 'Mata kuliah', lebar: 34 }, { judul: 'Kelas', lebar: 10 }], baris: d.jadwal.filter(j => !j.pengawas).map(j => [j.tgl, j.mulai, j.selesai, j.ruang, j.prodi || '', j.kode || '', j.mk, j.kelas]) },
    ];
  }
  /** Cetak rekap pengawas: 'daftar' (per orang per hari) atau 'matriks' (nama × tanggal). Mengikuti filter di layar. */
  function cetakRekapPengawas(d, m, saring, jenis) {
    const q = saring.cari.toLowerCase();
    const orang = m.orang.filter(o => (saring.jenis === 'semua' || o.jenis === saring.jenis) && (!q || o.nama.toLowerCase().includes(q)) && (!saring.kel || o.kelompok.includes(saring.kel)));
    if (!orang.length) return pesan('Tidak ada data untuk dicetak.', true);
    const kini = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
    const judul = `<h2>REKAP PENGAWAS UJIAN</h2><h3>${esc(d.periode || '')}${saring.kel ? ' · ' + esc(rkNamaKel(saring.kel)) : ''}</h3>`;
    const kaki = `<p class="cj-kaki">Politeknik Ketenagakerjaan · dicetak ${esc(kini)} dari SIUJI</p>`;
    const urutR = l => l.slice().sort((a, b) => a.mulai.localeCompare(b.mulai));
    let isi;
    if (jenis === 'matriks') {
      isi = `<section class="cj-halaman">${judul}<h3>Matriks nama × tanggal</h3><table class="cj-tabel cj-mat"><thead><tr><th class="cj-nama">Nama</th>${m.tanggal.map(t => `<th>${esc(rkPendek(t))}</th>`).join('')}<th>Sesi</th></tr></thead><tbody>
        ${orang.map(o => `<tr><th class="cj-nama">${esc(o.nama)}<br><small>${esc(o.jenis)}${o.unit ? ' · ' + esc(o.unit) : ''}</small></th>${m.tanggal.map(t => `<td>${urutR(o.hari[t] || []).map(x => `${x.pengampu ? '★ ' : ''}${esc(x.ruang)}<br><small>${esc(x.mulai)}–${esc(x.selesai)}</small>`).join('<hr>')}</td>`).join('')}<td>${o.jml || '—'}</td></tr>`).join('')}</tbody></table><p class="cj-kaki">★ = pengawas adalah pengampu MK tersebut.</p>${kaki}</section>`;
    } else {
      const baris = orang.map(o => {
        const tg = Object.keys(o.hari).sort();
        if (!tg.length) return `<tr><th>${esc(o.nama)}</th><td colspan="5"><i>belum dijadwalkan</i></td></tr>`;
        let n = 0; const rows = [];
        tg.forEach(t => urutR(o.hari[t]).forEach((x, i) => { rows.push(`<td>${i ? '' : esc(tglIndo(t))}</td><td>${esc(x.mulai)}–${esc(x.selesai)}</td><td>${esc(x.ruang)}</td><td>${x.pengampu ? '★ ' : ''}${esc(x.mk)}</td><td>${esc(x.kelas || '')}</td>`); n++; }));
        return rows.map((r, i) => `<tr>${i ? '' : `<th rowspan="${n}">${esc(o.nama)}<br><small>${esc(o.jenis)}${o.unit ? ' · ' + esc(o.unit) : ''}</small></th>`}${r}</tr>`).join('');
      }).join('');
      const kosong = d.jadwal.filter(j => !j.pengawas);
      isi = `<section class="cj-halaman">${judul}<h3>Per orang per hari</h3><table class="cj-tabel cj-daftar"><thead><tr><th>Nama</th><th>Hari, tanggal</th><th>Jam</th><th>Ruang</th><th>Mata kuliah</th><th>Kelas</th></tr></thead><tbody>${baris}</tbody></table>
        ${kosong.length ? `<h3 style="margin-top:10px">Ruang belum ada pengawas (${kosong.length})</h3><table class="cj-tabel cj-daftar"><tbody>${kosong.map(j => `<tr><td>${esc(tglIndo(j.tgl))}</td><td>${esc(j.mulai)}–${esc(j.selesai)}</td><td>${esc(j.ruang)}</td><td>${esc(j.mk)}</td></tr>`).join('')}</tbody></table>` : ''}${kaki}</section>`;
    }
    let host = document.getElementById('cetakRekap');
    if (!host) { host = document.createElement('div'); host.id = 'cetakRekap'; document.body.appendChild(host); }
    host.innerHTML = isi;
    document.body.classList.add('mode-cetak-rekap');
    const selesai = () => { document.body.classList.remove('mode-cetak-rekap'); host.innerHTML = ''; window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);
    setTimeout(() => window.print(), 150);
  }
  /** Excel untuk diedit: hanya kolom Pengawas yang dibaca saat diunggah kembali. */
  function unduhEditPengawas(d) {
    const hariIni = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    const nm = `Edit pengawas ${(d.periode || '').replace(/\//g, '-').replace(/[^\w .-]+/g, '')} ${hariIni}.xlsx`.replace(/\s+/g, ' ');
    SIUJI_XLSX.unduh(nm, [
      { nama: 'Jadwal', kolom: [{ judul: 'ID sesi', lebar: 26 }, { judul: 'Tanggal', lebar: 12 }, { judul: 'Mulai', lebar: 8 }, { judul: 'Selesai', lebar: 8 }, { judul: 'Ruang', lebar: 12 }, { judul: 'Prodi', lebar: 12 }, { judul: 'Kode MK', lebar: 10 }, { judul: 'Mata kuliah', lebar: 34 }, { judul: 'Kelas', lebar: 12 }, { judul: 'Pengawas', lebar: 34 }, { judul: 'Sudah presensi', lebar: 14 }],
        baris: d.jadwal.map(j => [j.slot_id, j.tgl, j.mulai, j.selesai, j.ruang, j.prodi || '', j.kode || '', j.mk, j.kelas, j.pengawas || '', j.hadir || '']) },
      { nama: 'Daftar nama', kolom: [{ judul: 'Nama', lebar: 40 }, { judul: 'Jenis', lebar: 10 }, { judul: 'Unit/prodi', lebar: 18 }],
        baris: (d.kandidat || []).slice().sort((a, b) => a.nama.localeCompare(b.nama, 'id')).map(o => [o.nama, o.jenis, o.unit || '']) },
      { nama: 'Petunjuk', kolom: [{ judul: 'Petunjuk', lebar: 100 }], baris: [
        ['1. Ubah hanya kolom Pengawas di lembar Jadwal. Tanggal, jam, dan ruang yang diubah akan diabaikan.'],
        ['2. Salin nama persis dari lembar Daftar nama. Kosongkan sel untuk mengosongkan sesi.'],
        ['3. Jangan ubah kolom ID sesi dan jangan menambah atau menghapus baris.'],
        ['4. Sesi yang sudah presensi tidak bisa diubah.'],
        ['5. Simpan tetap sebagai .xlsx, lalu klik Unggah perbaikan di menu Rekap pengawas. Bila ada satu saja kesalahan, tidak ada yang disimpan.']] },
    ]);
    pesan('Excel untuk diedit terunduh.');
  }
  async function unggahEditPengawas(berkas, el) {
    const hariIni = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    let baris;
    try {
      const sheets = await SIUJI_XLSX.baca(await berkas.arrayBuffer());
      const sh = sheets.find(s => /^jadwal$/i.test(s.nama.trim())) || sheets[0];
      if (!sh || !sh.baris.length) throw new Error('Lembar Jadwal tidak ditemukan.');
      const kepala = (sh.baris[0] || []).map(x => String(x).trim().toLowerCase());
      const iId = kepala.indexOf('id sesi'), iNama = kepala.indexOf('pengawas');
      if (iId < 0 || iNama < 0) throw new Error('Kolom "ID sesi" dan "Pengawas" tidak ditemukan. Pakai berkas dari tombol Unduh untuk diedit.');
      baris = sh.baris.slice(1).map((r, i) => ({ no: i + 2, slot_id: (r[iId] || '').trim(), pengawas: (r[iNama] || '').trim() })).filter(b => b.slot_id || b.pengawas);
    } catch (x) { pesan(x.message || 'Berkas tidak bisa dibaca.', true); return; }
    let r;
    try { r = await kerjakan(() => API.tulis('pengawas.impor', { baris, terapkan: false })); } catch (x) { return; }
    const tabel = (kepala, isi) => `<div style="overflow:auto;max-height:50vh"><table class="tabel-impor"><thead><tr>${kepala.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${isi.join('')}</tbody></table></div>`;
    const ingat = r.peringatan && r.peringatan.length ? `<p class="info-kuota kuning">Perhatian (tetap boleh disimpan): ${r.peringatan.slice(0, 10).map(esc).join('; ')}${r.peringatan.length > 10 ? '; …' : ''}</p>` : '';
    if (!r.ok) {
      modal('Unggahan dibatalkan', `<p class="pesan-error">Ada ${r.kesalahan.length} baris yang perlu diperbaiki. <b>Tidak ada yang disimpan.</b> Perbaiki di Excel, lalu unggah lagi.</p>
        ${tabel(['Baris', 'Tanggal', 'Ruang', 'Nama', 'Alasan', 'Cara memperbaiki'], r.kesalahan.map(k => `<tr><td>${k.no}</td><td>${esc(k.tgl)} ${esc(k.mulai)}</td><td>${esc(k.ruang)}</td><td>${esc(k.nama)}</td><td>${esc(k.alasan)}</td><td>${esc(k.cara)}</td></tr>`))}
        ${ingat}<div class="baris-tombol" style="margin-top:10px"><button class="btn" type="button" id="unduhSalah">Unduh daftar kesalahan</button></div>`, w => {
        w.querySelector('#unduhSalah').onclick = () => SIUJI_XLSX.unduh(`Kesalahan unggah pengawas ${hariIni}.xlsx`, [{ nama: 'Kesalahan',
          kolom: [{ judul: 'Baris Excel', lebar: 11 }, { judul: 'Tanggal', lebar: 12 }, { judul: 'Mulai', lebar: 8 }, { judul: 'Ruang', lebar: 12 }, { judul: 'Nama', lebar: 30 }, { judul: 'Alasan', lebar: 50 }, { judul: 'Cara memperbaiki', lebar: 60 }],
          baris: r.kesalahan.map(k => [k.no, k.tgl, k.mulai, k.ruang, k.nama, k.alasan, k.cara]) }]);
      });
      return;
    }
    if (!r.perubahan.length) { pesan('Tidak ada nama pengawas yang berubah.'); return; }
    modal(`Pratinjau perubahan (${r.perubahan.length} sesi)`, `<p class="petunjuk">Periksa daftar di bawah. Belum ada yang disimpan sampai Anda klik Terapkan.</p>
      ${tabel(['Baris', 'Tanggal', 'Ruang', 'Mata kuliah', 'Semula', 'Menjadi'], r.perubahan.slice(0, 300).map(p => `<tr><td>${p.no}</td><td>${esc(p.tgl)} ${esc(p.mulai)}</td><td>${esc(p.ruang)}</td><td>${esc(p.mk)}</td><td>${esc(p.dari || '(kosong)')}</td><td><b>${esc(p.ke || '(kosong)')}</b></td></tr>`))}
      ${r.perubahan.length > 300 ? `<p class="petunjuk">… dan ${r.perubahan.length - 300} sesi lain.</p>` : ''}${ingat}
      <p class="pesan-error" id="errImpor" hidden></p><div class="baris-tombol" style="margin-top:10px"><button class="btn utama" type="button" id="terapkanImpor">Terapkan ${r.perubahan.length} perubahan</button></div>`, (w, tutup) => {
      w.querySelector('#terapkanImpor').onclick = async () => {
        try {
          const h = await kerjakan(() => API.tulis('pengawas.impor', { baris, terapkan: true }));
          if (!h.ok) { const e = w.querySelector('#errImpor'); e.textContent = 'Data berubah sejak pratinjau. Unggah ulang berkasnya.'; e.hidden = false; return; }
          tutup(); pesan(`${h.diterapkan} sesi diperbarui.`);
          gambarRekap(el, await API.baca('pengawas.rekap', {}));
        } catch (x) { /* pesan sudah tampil */ }
      };
    });
  }
  function unduhRekap(d) {
    if (!window.SIUJI_XLSX) return pesan('Pengunduh Excel belum termuat. Muat ulang halaman.', true);
    const tandaTeks = t => t === 'tinggi' ? 'Beban tinggi' : t === 'rendah' ? 'Beban rendah' : '';
    const maxHari = Math.max(0, ...d.orang.map(o => o.jml_hari));
    const hariIni = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    SIUJI_XLSX.unduh(`Rekap pengawas ${(d.periode || '').replace(/\//g, '-').replace(/[^\w .-]+/g, '')} ${hariIni}.xlsx`.replace(/\s+/g, ' '), [
      { nama: 'Rekap per orang', kolom: [{ judul: 'Nama', lebar: 30 }, { judul: 'Jenis', lebar: 9 }, { judul: 'Unit/prodi', lebar: 16 }, { judul: 'Jumlah hari', lebar: 12 }, { judul: 'Jumlah sesi', lebar: 12 }, { judul: 'Belum konfirmasi', lebar: 16 }, { judul: 'Hadir', lebar: 8 }, { judul: 'Tanda beban', lebar: 14 }]
          .concat(Array.from({ length: maxHari }, (_, i) => ({ judul: 'Hari ' + (i + 1), lebar: 22 }))),
        baris: d.orang.map(o => [o.nama, o.jenis, o.unit, o.jml_hari, o.jml_sesi, o.belum_konfirmasi, o.hadir, tandaTeks(o.tanda) || (o.satu_sesi ? (o.sesi_tetap || 1) + ' sesi/hari' : '')]
          .concat(o.hari.map(h => `${h.tgl}: ${h.sesi} sesi`))) },
      { nama: 'Jadwal lengkap', kolom: [{ judul: 'Tanggal', lebar: 12 }, { judul: 'Mulai', lebar: 8 }, { judul: 'Selesai', lebar: 8 }, { judul: 'Ruang', lebar: 12 }, { judul: 'Prodi', lebar: 12 }, { judul: 'Kode MK', lebar: 10 }, { judul: 'Mata kuliah', lebar: 32 }, { judul: 'Kelas', lebar: 10 }, { judul: 'Pengawas', lebar: 30 }, { judul: 'Konfirmasi', lebar: 14 }, { judul: 'Hadir', lebar: 8 }, { judul: 'Tidak hadir', lebar: 30 }, { judul: 'Catatan pengawas', lebar: 40 }, { judul: 'EDOM diingatkan', lebar: 14 }],
        baris: d.jadwal.map(j => [j.tgl, j.mulai, j.selesai, j.ruang, j.prodi || '', j.kode || '', j.mk, j.kelas, j.pengawas || '(kosong)', j.konfirmasi, j.hadir, baTidakHadirTeks(j.ba_tidak_hadir, j.ba_hadir), j.ba_catatan || '', j.ba_edom || '']) },
      { nama: 'Per tanggal', kolom: [{ judul: 'Tanggal', lebar: 12 }, { judul: 'Ruang-sesi', lebar: 12 }, { judul: 'Terisi', lebar: 10 }, { judul: 'Kosong', lebar: 10 }, { judul: 'Jumlah pengawas', lebar: 16 }],
        baris: d.tanggal.map(t => [t.tgl, t.total, t.terisi, t.kosong, t.pengawas]) },
    ].concat(rkSheetTambahan(d)));
    pesan('Excel terunduh.');
  }

  async function jadwalSaya(el) {
    el.innerHTML = '<div class="kartu">Memuat jadwal…</div>';
    try {
      const d = await API.baca('pengawas.jadwalSaya', {}, d2 => gambarJadwalSaya(el, d2));
      gambarJadwalSaya(el, d);
    } catch (x) { el.innerHTML = `<div class="kartu">${esc(x.message)}</div>`; }
  }
  function gambarJadwalSaya(el, d) {
    S.pgSaya = d;
    if (!d.jadwal.length) { el.innerHTML = `<div class="kartu"><p>${d.terbit === false ? 'Jadwal mengawas belum diterbitkan.' : 'Belum ada jadwal mengawas untuk Anda.'}</p><p class="petunjuk">${d.terbit === false ? 'Jadwal akan muncul di sini setelah diterbitkan Pengelola Pengawas, dan Anda akan mendapat notifikasi.' : 'Bila Anda merasa seharusnya mendapat jadwal, hubungi Pengelola Pengawas.'}</p></div>`; return; }
    el.innerHTML = `<div class="kisi">${d.jadwal.map(j => {
      const sudah = !!j.presensi;
      const kode = j.kode && !sudah ? `<div class="kode-besar" aria-label="Kode presensi">${esc(j.kode)}</div>
        <p class="petunjuk" style="text-align:center">Tampilkan kode ini ke layar, atau ketik kode dari label amplop.</p>` : '';
      const belumBuka = !sudah && j.jendela === 'belum' ? `<p class="petunjuk">Presensi dan BA diisi menjelang ujian selesai, dibuka pukul ${waktuIndo(j.buka_pukul)}.</p>` : '';
      const presensi = !sudah && (j.jendela === 'buka' || j.jendela === 'menyusul')
        ? `<div class="baris-tombol">
            <button class="btn utama" type="button" data-presensi="layar" data-slot="${esc(j.slot_id)}">Presensi dengan kode di layar</button>
            <button class="btn" type="button" data-presensi="ketik" data-slot="${esc(j.slot_id)}">Ketik kode dari label</button>
          </div>` : '';
      const konf = j.konfirmasi === 'Menunggu' || !j.konfirmasi
        ? `<div class="baris-tombol">
            <button class="btn kecil" type="button" data-konf="Bersedia" data-tgl="${esc(j.tgl)}">Bersedia</button>
            <button class="btn kecil" type="button" data-konf="Tidak bersedia" data-tgl="${esc(j.tgl)}">Tidak bersedia</button>
            <button class="btn kecil" type="button" data-konf="Minta ganti hari" data-tgl="${esc(j.tgl)}">Minta ganti hari</button></div>`
        : `<span class="lencana ${j.konfirmasi === 'Bersedia' ? 'hijau' : 'kuning'}">Konfirmasi: ${esc(j.konfirmasi)}</span>`;
      const statusPresensi = sudah ? `<span class="lencana hijau">Hadir · ${waktuIndo(j.presensi.waktu)}${j.presensi.jalur === 'manual' ? ' (manual)' : ''}</span>` : '';
      const warnaJadwal = sudah ? 'hijau' : j.jendela === 'tutup' ? 'merah' : 'biru';
      const labelJadwal = `${tglIndo(j.tgl)} · ${j.mulai}–${j.selesai} · ${j.ruang}`;
      return `<article class="mk">
        <div class="pita ${warnaJadwal}" role="status"><span>${esc(labelJadwal)}</span></div>
        <div class="kepala"><b>${esc(j.mk)}</b><small>Kelas: ${esc(j.kelas)}</small>${statusPresensi}</div>
        <div class="aksi" style="flex-direction:column;align-items:stretch">${kode}${belumBuka}${presensi}<div id="p-${esc(j.slot_id)}"></div>${konf}
          ${!j.sudah_mulai && !sudah ? (j.ada_permintaan ? '<span class="lencana kuning">Ada permintaan tukar/serah yang sedang diproses</span>' : `<div class="baris-tombol"><button class="btn kecil" type="button" data-tukar="${esc(j.slot_id)}">Tukar / serahkan</button></div>`) : ''}</div>
      </article>`;
    }).join('')}</div>`;
    el.insertAdjacentHTML('afterbegin', kotakTukarSaya(d.tukar || {}));
    $$('[data-tukar]', el).forEach(b => b.onclick = () => formTukar(d.jadwal.find(j => j.slot_id === b.dataset.tukar)));
    $$('[data-jawab-tukar]', el).forEach(b => b.onclick = () => jawabTukar(b.dataset.id, b.dataset.jawabTukar));
    $$('[data-batal-tukar]', el).forEach(b => b.onclick = async () => { if (!confirm('Batalkan permintaan ini?')) return; try { await kerjakan(() => API.tulis('pengawas.batalTukar', { id: b.dataset.batalTukar })); pesan('Permintaan dibatalkan.'); jadwalSaya($('#pgIsi')); } catch (x) { /* pesan tampil */ } });
    $$('[data-konf]', el).forEach(b => b.onclick = () => konfirmasi(b.dataset.tgl, b.dataset.konf));
    $$('[data-presensi]', el).forEach(b => b.onclick = () => mintaPresensi(b.dataset.slot, b.dataset.presensi));
  }

  /* ---------- Tukar & serah jadwal ---------- */
  const JENIS_TUKAR = { tukar: 'Tukar sesi', serah: 'Serahkan ke orang tertentu', lepas: 'Serahkan ke pengelola' };
  const sesiTeks = s => s ? `${tglIndo(s.tgl)} ${s.mulai}–${s.selesai} · ${s.ruang} · ${s.mk}` : '-';
  const warnaTukar = st => ({ 'Disetujui': 'hijau', 'Ditolak': 'merah', 'Dibatalkan': 'abu', 'Kedaluwarsa': 'abu' }[st] || 'kuning');
  function ringkasTukar(t) {
    return `<b>${esc(JENIS_TUKAR[t.jenis] || t.jenis)}</b> · <span class="lencana ${warnaTukar(t.status)}">${esc(t.status)}</span><br>
      <small>${esc(t.pemohon)}: ${esc(sesiTeks(t.sesi_a))}${t.sesi_b ? `<br>${esc(t.tujuan)}: ${esc(sesiTeks(t.sesi_b))}` : t.tujuan ? `<br>Kepada: ${esc(t.tujuan)}` : ''}<br>Alasan: ${esc(t.alasan)}${t.jawab_catatan ? '<br>Jawaban: ' + esc(t.jawab_catatan) : ''}${t.putus_catatan ? '<br>Catatan pengelola: ' + esc(t.putus_catatan) : ''}</small>`;
  }
  function kotakTukarSaya(tk) {
    const masuk = tk.masuk || [], keluar = (tk.keluar || []).filter(t => ['Menunggu jawaban', 'Menunggu persetujuan', 'Menunggu pengganti'].includes(t.status) || Date.now() - new Date(t.waktu).getTime() < 7 * 864e5);
    if (!masuk.length && !keluar.length) return '';
    return `<section class="kartu" style="margin-bottom:14px"><h2>Permintaan tukar / serah</h2>
      ${masuk.map(t => `<div class="item-tukar">${ringkasTukar(t)}
        <div class="baris-tombol" style="margin-top:6px"><button class="btn kecil utama" type="button" data-jawab-tukar="terima" data-id="${esc(t.id)}">Terima</button><button class="btn kecil" type="button" data-jawab-tukar="tolak" data-id="${esc(t.id)}">Tolak</button></div></div>`).join('')}
      ${keluar.map(t => `<div class="item-tukar">${ringkasTukar(t)}
        ${['Menunggu jawaban', 'Menunggu persetujuan', 'Menunggu pengganti'].includes(t.status) ? `<div class="baris-tombol" style="margin-top:6px"><button class="btn kecil" type="button" data-batal-tukar="${esc(t.id)}">Batalkan</button></div>` : ''}</div>`).join('')}
    </section>`;
  }
  async function formTukar(j) {
    let o; try { o = await kerjakan(() => API.baca('pengawas.opsiTukar', { slotId: j.slot_id })); } catch (x) { return; }
    const opsiTukar = o.tukar.map(y => `<option value="${esc(y.slot_id)}">${esc(sesiTeks(y))} · ${esc(y.pengawas)}</option>`).join('');
    const opsiSerah = o.serah.map(k => `<option value="${esc(k.nama)}">${esc(k.nama)} (${esc(k.jenis)}) · ${k.sesi_total} sesi${k.sesi_hari ? ', sudah bertugas hari itu' : ''}</option>`).join('');
    modal('Tukar atau serahkan sesi', `
      <form class="formulir" id="fTukar" novalidate>
        <p class="petunjuk">Sesi Anda: <b>${esc(sesiTeks(j))}</b>. Bisa diajukan sampai sesi dimulai. Sistem hanya menampilkan pilihan yang tidak bentrok jadwal.</p>
        <label class="baris-tombol" style="font-weight:600"><input type="radio" name="jenis" value="tukar" ${opsiTukar ? 'checked' : 'disabled'}> Tukar dengan sesi pengawas lain</label>
        <label data-bag="tukar">Sesi yang ditukar${opsiTukar ? `<select name="slotB">${opsiTukar}</select>` : '<small class="petunjuk">Tidak ada sesi yang bisa ditukar tanpa bentrok.</small>'}</label>
        <label class="baris-tombol" style="font-weight:600"><input type="radio" name="jenis" value="serah" ${!opsiTukar && opsiSerah ? 'checked' : ''} ${opsiSerah ? '' : 'disabled'}> Serahkan ke orang tertentu</label>
        <label data-bag="serah" hidden>Diserahkan kepada${opsiSerah ? `<select name="tujuan">${opsiSerah}</select>` : ''}</label>
        <label class="baris-tombol" style="font-weight:600"><input type="radio" name="jenis" value="lepas" ${!opsiTukar && !opsiSerah ? 'checked' : ''}> Serahkan ke pengelola (pengelola mencarikan pengganti)</label>
        <label>Alasan (wajib)<textarea name="alasan" rows="2" required></textarea></label>
        <p class="petunjuk" id="alurTukar"></p>
        <p class="pesan-error" id="errTukar" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Kirim permintaan</button></div>
      </form>`, (w, tutup) => {
      const f = w.querySelector('#fTukar');
      const ubah = () => {
        const v = (f.querySelector('[name=jenis]:checked') || {}).value;
        w.querySelectorAll('[data-bag]').forEach(x => { x.hidden = x.dataset.bag !== v; });
        w.querySelector('#alurTukar').textContent = v === 'lepas' ? 'Alur: pengelola mencari pengganti, pengganti menerima, lalu jadwal berubah.' : 'Alur: orang yang dituju menerima, lalu Pengelola Pengawas atau Super Admin menyetujui. Sampai disetujui, sesi tetap milik Anda.';
      };
      f.querySelectorAll('[name=jenis]').forEach(r => { r.onchange = ubah; }); ubah();
      f.onsubmit = async e => {
        e.preventDefault();
        const v = (f.querySelector('[name=jenis]:checked') || {}).value, er = w.querySelector('#errTukar');
        if (!f.alasan.value.trim()) { er.textContent = 'Tulis alasannya.'; er.hidden = false; return; }
        try {
          await kerjakan(() => API.tulis('pengawas.ajukanTukar', { slotId: j.slot_id, jenis: v, slotB: f.slotB ? f.slotB.value : '', tujuan: f.tujuan ? f.tujuan.value : '', alasan: f.alasan.value }));
          tutup(); pesan('Permintaan terkirim.'); jadwalSaya($('#pgIsi'));
        } catch (x) { er.textContent = x.message; er.hidden = false; }
      };
    });
  }
  function jawabTukar(id, aksi) {
    modal(aksi === 'terima' ? 'Terima permintaan' : 'Tolak permintaan', `<form class="formulir" id="fJawab" novalidate>
      <label>Catatan (opsional)<textarea name="cat" rows="2"></textarea></label>
      <p class="pesan-error" id="errJawab" hidden></p>
      <div class="baris-tombol"><button class="btn utama" type="submit">${aksi === 'terima' ? 'Terima' : 'Tolak'}</button></div></form>`, (w, tutup) => {
      w.querySelector('#fJawab').onsubmit = async e => {
        e.preventDefault();
        try {
          const h = await kerjakan(() => API.tulis('pengawas.jawabTukar', { id, aksi, catatan: e.target.cat.value }));
          tutup(); pesan(aksi === 'tolak' ? 'Permintaan ditolak.' : h && h.berlaku ? 'Diterima. Jadwal Anda sudah berubah.' : 'Diterima. Menunggu persetujuan Pengelola Pengawas.');
          jadwalSaya($('#pgIsi'));
        } catch (x) { const er = w.querySelector('#errJawab'); er.textContent = x.message; er.hidden = false; }
      };
    });
  }
  /** Bagian di Kelola jadwal: permintaan yang perlu disetujui atau dicarikan pengganti. */
  async function muatTukarPengelola(box) {
    let d; try { d = await API.baca('pengawas.daftarTukar', {}); } catch (x) { box.innerHTML = ''; return; }
    if (!d.aktif.length && !d.selesai.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<section class="kartu" style="margin-bottom:14px"><h2>Permintaan tukar / serah (${d.aktif.length} aktif)</h2>
      ${d.aktif.map(t => `<div class="item-tukar">${ringkasTukar(t)}
        ${t.selisih_biaya ? `<p class="petunjuk" style="margin:4px 0;${t.lewat_plafon ? 'color:var(--merah)' : ''}">Perubahan biaya: ${t.selisih_biaya > 0 ? '+' : '−'}${rp(Math.abs(t.selisih_biaya))}${t.lewat_plafon ? ` · total ${rp(t.biaya_baru)} melebihi plafon ${rp(t.plafon)}` : ''}</p>` : ''}
        <div class="baris-tombol" style="margin-top:6px">
          ${t.status === 'Menunggu persetujuan' ? `<button class="btn kecil utama" type="button" data-putus-tukar="setuju" data-id="${esc(t.id)}">Setujui</button><button class="btn kecil" type="button" data-putus-tukar="tolak" data-id="${esc(t.id)}">Tolak</button>` : ''}
          ${t.status === 'Menunggu pengganti' ? `<button class="btn kecil utama" type="button" data-cari="${esc(t.id)}">Cari pengganti</button>` : ''}
        </div></div>`).join('') || '<p class="petunjuk">Tidak ada permintaan aktif.</p>'}
      ${d.selesai.length ? `<details style="margin-top:8px"><summary>Riwayat (${d.selesai.length})</summary>${d.selesai.map(t => `<div class="item-tukar">${ringkasTukar(t)}</div>`).join('')}</details>` : ''}
    </section>`;
    box.querySelectorAll('[data-putus-tukar]').forEach(b => b.onclick = () => {
      const aksi = b.dataset.putusTukar;
      modal(aksi === 'setuju' ? 'Setujui permintaan' : 'Tolak permintaan', `<form class="formulir" id="fPT" novalidate>
        <label>Catatan${aksi === 'tolak' ? ' (wajib)' : ' (opsional)'}<textarea name="cat" rows="2"></textarea></label>
        <p class="pesan-error" id="errPT" hidden></p><div class="baris-tombol"><button class="btn utama" type="submit">Kirim</button></div></form>`, (w, tutup) => {
        w.querySelector('#fPT').onsubmit = async e => {
          e.preventDefault(); const er = w.querySelector('#errPT'), cat = e.target.cat.value.trim();
          if (aksi === 'tolak' && !cat) { er.textContent = 'Alasan wajib diisi.'; er.hidden = false; return; }
          try { await kerjakan(() => API.tulis('pengawas.putuskanTukar', { id: b.dataset.id, aksi, catatan: cat })); tutup(); pesan(aksi === 'setuju' ? 'Disetujui. Jadwal sudah berubah.' : 'Ditolak.'); kelolaPengawas($('#pgIsi')); }
          catch (x) { er.textContent = x.message; er.hidden = false; }
        };
      });
    });
    box.querySelectorAll('[data-cari]').forEach(b => b.onclick = async () => {
      let k; try { k = await kerjakan(() => API.baca('pengawas.kandidat', { id: b.dataset.cari })); } catch (x) { return; }
      const { el: w, tutup } = modal('Cari pengganti', k.length ? `<p class="petunjuk">Orang yang kosong di jam itu dan belum melewati batas sesi per hari. Yang sudah bertugas di hari yang sama ditaruh di atas (honor per hari tidak bertambah).</p>
        <div class="tabel-wrap"><table><thead><tr><th>Nama</th><th>Jenis</th><th>Sesi</th><th></th></tr></thead><tbody>
        ${k.map(o => `<tr><td>${esc(o.nama)}${o.sesi_hari ? ' <span class="lencana hijau">sudah bertugas hari itu</span>' : ''}</td><td>${esc(o.jenis)}</td><td>${o.sesi_total}</td><td><button class="btn kecil" type="button" data-pilih-pg="${esc(o.nama)}">Pilih</button></td></tr>`).join('')}
        </tbody></table></div>` : '<p>Tidak ada orang yang kosong di jam itu.</p>');
      w.querySelectorAll('[data-pilih-pg]').forEach(x => x.onclick = async () => {
        try { await kerjakan(() => API.tulis('pengawas.pilihPengganti', { id: b.dataset.cari, nama: x.dataset.pilihPg })); tutup(); pesan(`${x.dataset.pilihPg} diminta menjadi pengganti. Jadwal berubah setelah ia menerima.`); kelolaPengawas($('#pgIsi')); }
        catch (e) { /* pesan tampil */ }
      });
    });
  }

  function konfirmasi(tgl, jawab) {
    if (jawab === 'Bersedia') return kirimKonfirmasi(tgl, jawab, '');
    modal(`Konfirmasi · ${jawab}`, `
      <form class="formulir" id="fKonf" novalidate>
        <label>Alasan (wajib)<textarea name="catatan" required></textarea></label>
        <p class="pesan-error" id="errKonf" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Kirim</button></div>
      </form>`, (w, tutup) => {
      w.querySelector('#fKonf').onsubmit = async e => {
        e.preventDefault();
        const c = e.target.catatan.value.trim();
        if (!c) { $('#errKonf').textContent = 'Tulis alasannya.'; $('#errKonf').hidden = false; return; }
        tutup();
        await kirimKonfirmasi(tgl, jawab, c);
      };
    });
  }
  async function kirimKonfirmasi(tgl, jawab, catatan) {
    try {
      await kerjakan(() => API.tulis('pengawas.konfirmasi', { tgl, jawab, catatan }));
      pesan('Konfirmasi tersimpan.'); await segarkan(); jadwalSaya($('#pgIsi'));
    } catch (x) { /* pesan sudah tampil */ }
  }

  function baTidakHadirTeks(json, hadir) {
    if (hadir !== 'Tidak semua') return hadir === 'Semua' ? 'Hadir semua' : '';
    try { return JSON.parse(json || '[]').map(x => `${x.kelas}: ${x.jumlah}${x.nama ? ' (' + x.nama + ')' : ''}`).join('; '); } catch (e) { return ''; }
  }
  /** Presensi + BA digital (diisi menjelang/sesudah ujian selesai). Foto diri wajib; kehadiran & catatan punya pilihan bawaan; EDOM wajib. */
  function mintaPresensi(slotId, jalur) {
    const j = ((S.pgSaya && S.pgSaya.jadwal) || []).find(x => x.slot_id === slotId) || {};
    const kelas = (j.kelas_rinci && j.kelas_rinci.length) ? j.kelas_rinci : String(j.kelas || '').split(',').map(k => ({ kelas: k.trim(), peserta: '' })).filter(k => k.kelas);
    modal('Presensi & Berita Acara', `
      <form class="formulir" id="fPres" novalidate>
        ${j.ruang ? `<p class="petunjuk"><b>${esc(j.mk || '')}</b> · ${esc(j.ruang)} · ${esc(j.mulai || '')}–${esc(j.selesai || '')}</p>` : ''}
        ${jalur === 'ketik' ? `<label>Kode 6 karakter dari label amplop<input name="kode" maxlength="8" autocomplete="off" required style="text-transform:uppercase"></label>` : `<label>Kode yang tampil di layar<input name="kode" maxlength="8" autocomplete="off" required style="text-transform:uppercase" value="${esc(j.kode || '')}"></label>`}
        <label>Foto diri di ruang ujian (wajib)<input type="file" name="foto" accept="image/*" capture="environment" required></label>
        <fieldset class="blok-dok"><legend>Kehadiran mahasiswa</legend>
          <label class="cek"><input type="radio" name="hadir" value="semua" checked> Mahasiswa hadir semua</label>
          <label class="cek"><input type="radio" name="hadir" value="tidak"> Ada yang tidak hadir</label>
          <div id="blokTH" hidden>${kelas.map((k, i) => `<div style="margin:8px 0 0;padding-left:8px;border-left:3px solid var(--garis)">
            <b>${esc(k.kelas)}</b>${k.peserta ? ` <small class="petunjuk">(${k.peserta} peserta)</small>` : ''}
            <label>Jumlah tidak hadir<input type="number" min="0" name="thj${i}" inputmode="numeric" value="0"></label>
            <label>Nama / NIM yang tidak hadir<textarea name="thn${i}" rows="2" placeholder="Pisahkan dengan koma"></textarea></label></div>`).join('') || `<label>Kelas dan nama yang tidak hadir<textarea name="thBebas" rows="3"></textarea></label><label>Jumlah<input type="number" min="0" name="thjBebas" value="0"></label>`}</div>
        </fieldset>
        <fieldset class="blok-dok"><legend>Catatan ujian</legend>
          <label class="cek"><input type="radio" name="cat" value="tidak" checked> Tidak ada catatan, ujian berjalan lancar</label>
          <label class="cek"><input type="radio" name="cat" value="ada"> Ada catatan</label>
          <textarea name="catatan" rows="3" hidden placeholder="Mis. mahasiswa terlambat 20 menit; soal no. 3 terpotong; kedapatan menyontek"></textarea>
        </fieldset>
        <label>Foto BA kertas (opsional)<input type="file" name="fotoBa" accept="image/*" capture="environment"></label>
        <label class="cek" style="font-weight:600"><input type="checkbox" name="edom"> Saya sudah mengingatkan mahasiswa mengisi Evaluasi Dosen (EDOM)</label>
        <p class="petunjuk">Hasil BA dikirim ke dosen pembuat soal dan pengampu kelas. Lokasi dicatat hanya sebagai pendukung.</p>
        <p class="pesan-error" id="errPres" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Kirim presensi &amp; BA</button></div>
      </form>`, (w, tutup) => {
      const f = w.querySelector('#fPres'), er = w.querySelector('#errPres');
      f.querySelectorAll('[name=hadir]').forEach(r => r.onchange = () => { w.querySelector('#blokTH').hidden = f.hadir.value !== 'tidak'; });
      f.querySelectorAll('[name=cat]').forEach(r => r.onchange = () => { f.catatan.hidden = f.cat.value !== 'ada'; if (!f.catatan.hidden) f.catatan.focus(); });
      f.onsubmit = async e => {
        e.preventDefault(); er.hidden = true;
        const salah = t => { er.textContent = t; er.hidden = false; };
        const file = f.foto.files[0];
        if (!f.kode.value.trim()) return salah('Isi kode presensi.');
        if (!file) return salah('Foto diri wajib.');
        const hadirSemua = f.hadir.value === 'semua';
        let th = [];
        if (!hadirSemua) {
          th = kelas.length ? kelas.map((k, i) => ({ kelas: k.kelas, jumlah: Number(f['thj' + i].value) || 0, nama: f['thn' + i].value.trim() })).filter(x => x.jumlah > 0)
            : [{ kelas: '', jumlah: Number(f.thjBebas.value) || 0, nama: f.thBebas.value.trim() }].filter(x => x.jumlah > 0);
          if (!th.length) return salah('Isi jumlah yang tidak hadir, atau pilih "Mahasiswa hadir semua".');
        }
        const adaCat = f.cat.value === 'ada';
        if (adaCat && !f.catatan.value.trim()) return salah('Tulis catatannya, atau pilih "Tidak ada catatan".');
        if (!f.edom.checked) return salah('Centang pengingat Evaluasi Dosen (EDOM) dulu.');
        try {
          const foto = await kecilkanFoto(file);
          const fb = f.fotoBa.files[0] ? await kecilkanFoto(f.fotoBa.files[0]) : null;
          const info = await lokasiAman();
          const ba = { hadir_semua: hadirSemua, tidak_hadir: th, ada_catatan: adaCat, catatan: adaCat ? f.catatan.value.trim() : '', edom: true, foto: fb ? fb.b64 : '', foto_mime: fb ? fb.mime : '' };
          const r = await kerjakan(() => API.tulis('pengawas.presensi', { kode: f.kode.value, foto: foto.b64, mime: foto.mime, info, jalur, ba }));
          tutup();
          if (r && r.perlu_pengganti) pesan(`Anda bukan pengawas terjadwal untuk ${r.ruang} (${r.tgl}). Hubungi Pengelola Pengawas.`, true);
          else pesan(r.menyusul ? 'Presensi & BA tercatat (menyusul).' : 'Presensi & BA tercatat dan dikirim ke dosen. Terima kasih.');
          await segarkan(); jadwalSaya($('#pgIsi'));
        } catch (x) { salah(x.message); }
      };
    });
  }
  function lokasiAman() {
    return new Promise(res => {
      if (!navigator.geolocation) return res({});
      navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res({}), { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 });
    });
  }

  function bacaBase64(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(',')[1]);
      r.onerror = () => rej(new Error('Berkas tidak bisa dibaca.'));
      r.readAsDataURL(file);
    });
  }
  /** Kecilkan foto ke sisi maks 1280 px, JPEG 80 %, agar jauh di bawah batas 8 MB. */
  function kecilkanFoto(file) {
    return new Promise((res, rej) => {
      if (!file) return rej(new Error('Foto wajib diunggah.'));
      const img = new Image();
      img.onload = () => {
        const skala = Math.min(1, 1280 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * skala); c.height = Math.round(img.height * skala);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res({ b64: c.toDataURL('image/jpeg', 0.8).split(',')[1], mime: 'image/jpeg' });
        URL.revokeObjectURL(img.src);
      };
      img.onerror = () => rej(new Error('Foto tidak bisa dibaca. Coba foto lain.'));
      img.src = URL.createObjectURL(file);
    });
  }

  async function kelolaPengawas(el) {
    el.innerHTML = '<div class="kartu">Memuat rencana…</div>';
    try {
      const r = await API.baca('pengawas.rencana', {});
      gambarKelola(el, r);
    } catch (x) { el.innerHTML = `<div class="kartu">${esc(x.message)}</div>`; }
  }
  function gambarKelola(el, r) {
    const orang = r.orang || [];
    const opsi = (sel) => `<option value="">— kosong —</option>` + orang.map(o => `<option ${o.nama === sel ? 'selected' : ''}>${esc(o.nama)}</option>`).join('');
    const statusLabel = { 'Belum ada': 'Belum ada draf', Draf: 'Draf', Diajukan: 'Menunggu persetujuan Admin Akademik / Super Admin', Disetujui: 'Disetujui · siap terbit', Ditolak: 'Ditolak · perbaiki lalu ajukan lagi', Terbit: 'Terbit' };
    const warna = { Disetujui: 'hijau', Terbit: 'hijau', Diajukan: 'kuning', Draf: 'kuning', Ditolak: 'merah' };
    const terbit = r.status === 'Terbit', kelola = r.bisa_kelola;
    const infoPlafon = terbit ? '' : !r.plafon ? 'Plafon honor pengawas belum diisi Admin Keuangan, jadi jadwal perlu persetujuan sebelum terbit.'
      : r.perlu_setuju ? `Biaya ${rp(r.biaya)} melebihi plafon ${rp(r.plafon)}. Ajukan persetujuan Admin Akademik / Super Admin.`
      : `Biaya ${rp(r.biaya)} dari plafon ${rp(r.plafon)}. ${r.kosong ? 'Lengkapi ruang yang kosong, lalu terbitkan.' : 'Bisa langsung diterbitkan.'}`;
    el.innerHTML = `
      <div class="kisi kisi-4" style="margin-bottom:14px">
        <div class="kartu stat"><span class="ket">Ruang-sesi</span><span class="angka">${r.ruang_sesi}</span></div>
        <div class="kartu stat"><span class="ket">Belum ada pengawas</span><span class="angka" style="color:var(--merah)">${r.kosong}</span></div>
        <div class="kartu stat"><span class="ket">Orang-hari</span><span class="angka">${r.orang_hari}</span></div>
        <div class="kartu stat"><span class="ket">Biaya${r.plafon ? ' / plafon' : ''}</span><span class="angka" style="font-size:20px">${rp(r.biaya)}${r.plafon ? `<small style="display:block;font-size:13px;color:var(--teks-2)">dari ${rp(r.plafon)}</small>` : ''}</span></div>
      </div>
      <section class="kartu" style="margin-bottom:14px">
        <div class="pita ${warna[r.status] || 'abu'}"><span>${esc(statusLabel[r.status] || r.status)}</span></div>
        ${infoPlafon ? `<p class="petunjuk">${infoPlafon}</p>` : ''}
        ${r.catatan && ['Diajukan', 'Ditolak', 'Disetujui'].includes(r.status) ? `<p class="petunjuk">Catatan: ${esc(r.catatan)}</p>` : ''}
        ${r.jumlah_masalah && !terbit ? `<p class="petunjuk" style="color:var(--merah)">Ada ${r.jumlah_masalah} catatan pada draf (mis. ruang kosong atau sesi kurang dari minimum). Periksa sebelum menerbitkan.</p>` : ''}
        <div class="baris-tombol" style="margin-top:10px">
          ${kelola && !terbit ? '<button class="btn" type="button" id="bBeban">Atur pengawas</button><button class="btn" type="button" id="bDraf">Buat draf otomatis</button>' : ''}
          ${kelola && !terbit && r.perlu_setuju && r.status !== 'Diajukan' ? '<button class="btn" type="button" id="bAjukan">Ajukan persetujuan</button>' : ''}
          ${kelola && !terbit ? '<button class="btn utama" type="button" id="bTerbit">Terbitkan jadwal</button>' : ''}
          ${r.bisa_setuju && r.status === 'Diajukan' ? '<button class="btn utama" type="button" data-putus="setuju">Setujui jadwal</button><button class="btn" type="button" data-putus="tolak">Tolak</button>' : ''}
          ${kelola ? '<button class="btn" type="button" id="bKode">Lihat kode amplop</button>' : ''}
        </div>
      </section>
      <div id="tukarPengelola"></div>
      <section class="kartu"><h2>Jadwal ruang-sesi</h2>
        <div class="tabel-wrap"><table><thead><tr><th>Tanggal</th><th>Jam</th><th>Ruang</th><th>MK</th><th>Pengawas</th><th>Presensi</th></tr></thead><tbody>
          ${(r.jadwal || []).map(j => `<tr><td>${tglIndo(j.tgl)}</td><td>${esc(j.mulai)}–${esc(j.selesai)}</td><td>${esc(j.ruang)}</td><td>${esc(j.mk)}</td>
            <td><label class="sr" for="pg-${esc(j.slot_id)}">Pengawas ${esc(j.ruang)}</label>
              <select id="pg-${esc(j.slot_id)}" data-slot="${esc(j.slot_id)}" ${r.status === 'Terbit' && false ? 'disabled' : ''}>${opsi(j.pengawas)}</select></td>
            <td>${j.pengawas ? `<button class="btn kecil" type="button" data-hadir="${esc(j.slot_id)}">Hadir manual</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6">Belum ada jadwal ujian.</td></tr>'}
        </tbody></table></div>
      </section>`;
    if (kelola && terbit) muatTukarPengelola($('#tukarPengelola'));
    if ($('#bBeban')) $('#bBeban').onclick = () => formBeban(r);
    if ($('#bDraf')) $('#bDraf').onclick = () => { if (r.status === 'Belum ada' || confirm('Buat ulang draf? Pembagian yang sudah diubah manual akan ditimpa.')) aksiPengelola(() => API.tulis('pengawas.draf', {}), 'Draf dibuat.'); };
    if ($('#bAjukan')) $('#bAjukan').onclick = () => aksiPengelola(() => API.tulis('pengawas.ajukanAnggaran', {}), 'Persetujuan diajukan.');
    if ($('#bTerbit')) $('#bTerbit').onclick = () => { if (confirm('Terbitkan jadwal? Kode presensi dibuat dan pengawas diberi tahu.')) aksiPengelola(() => API.tulis('pengawas.terbitkan', {}), 'Jadwal terbit.'); };
    if ($('#bKode')) $('#bKode').onclick = () => lihatKodeAmplop();
    $$('[data-putus]', el).forEach(b => b.onclick = () => putuskanJadwal(b.dataset.putus, () => kelolaPengawas($('#pgIsi'))));
    if (!kelola) $$('select[data-slot], [data-hadir]', el).forEach(x => { x.disabled = true; });
    $$('select[data-slot]', el).forEach(s => s.onchange = () => aksiPengelola(() => API.tulis('pengawas.set', { slotId: s.dataset.slot, nama: s.value }), 'Pengawas diperbarui.'));
    $$('[data-hadir]', el).forEach(b => b.onclick = () => {
      modal('Hadir manual', `<form class="formulir" id="fHadir"><label>Keterangan (wajib)<textarea name="ket" required></textarea></label><div class="baris-tombol"><button class="btn utama" type="submit">Simpan</button></div></form>`, (w, tutup) => {
        w.querySelector('#fHadir').onsubmit = e => { e.preventDefault(); tutup(); aksiPengelola(() => API.tulis('pengawas.hadirManual', { slotId: b.dataset.hadir, keterangan: e.target.ket.value }), 'Hadir manual dicatat.'); };
      });
    });
  }
  /** Tabel Atur pengawas: beban (Normal / Lebih banyak / Lebih sedikit / Tidak diminta) dan sesi per hari (Otomatis / 1 / 2 / 3), plus isi cepat per kelompok. */
  function formBeban(r) {
    const orang = (r.orang || []).slice().sort((a, b) => a.jenis.localeCompare(b.jenis) || a.nama.localeCompare(b.nama, 'id'));
    const LV = [['', 'Normal'], ['lebih', 'Lebih banyak'], ['kurang', 'Lebih sedikit'], ['tidak', 'Tidak diminta']];
    const SS = [['', 'Otomatis (2–3)'], ['1', '1 sesi'], ['2', '2 sesi'], ['3', '3 sesi']];
    const HH = [['', 'Bebas'], ['1', '1 hari'], ['2', '2 hari'], ['3', '3 hari'], ['4', '4 hari'], ['5', '5 hari']];
    const opsi = (daftar, v) => daftar.map(([k, t]) => `<option value="${k}" ${k === String(v || '') ? 'selected' : ''}>${t}</option>`).join('');
    const JAB = ['Admin Prodi', 'Admin Akademik', 'Kaprodi dan Sesprodi', 'Wadir', 'Kasubbag UK', 'Kasubbag AAKK'];
    const punya = k => orang.filter(o => (o.kelompok || []).includes(k)).length;
    const semuaKunci = [...new Set(orang.flatMap(o => o.kelompok || []))];
    const kelompok = [['semua', `Semua orang (${orang.length})`], ['jenis:Dosen', 'Semua dosen'], ['jenis:Tendik', 'Semua tendik']]
      .concat(JAB.map(j => [j, j]), [['pengampu', 'Dosen pengampu mata kuliah']],
        semuaKunci.filter(k => k.startsWith('prodi:')).sort().map(k => [k, 'Dosen prodi ' + k.slice(6)]),
        semuaKunci.filter(k => k.startsWith('unit:')).sort().map(k => [k, 'Tendik unit ' + k.slice(5)]))
      .filter(([k]) => k === 'semua' || punya(k) > 0).map(([k, t]) => [k, k === 'semua' ? t : `${t} (${punya(k)})`]);
    modal('Atur pengawas', `
      <form class="formulir" id="fBeban" novalidate>
        <p class="petunjuk"><b>Maksimal hari</b> membatasi berapa tanggal seseorang boleh mengawas (boleh kurang). Misalnya Kasubbag AAKK bisa 5 hari dengan 1 sesi per hari. <b>Sesi per hari</b> berlaku tepat: kalau seseorang dijadwalkan di suatu hari, ia mengawas persis sebanyak itu. Orang 1 sesi hanya dijadwalkan di sebagian hari. Kelompok umum (semua dosen, tendik, unit) tidak mengubah pemegang jabatan; atur mereka lewat kelompok jabatannya. <b>Beban</b>: Lebih banyak mendapat sekitar 1,5 kali bagian, Lebih sedikit sekitar setengahnya. Setelah disimpan, klik <b>Buat draf otomatis</b> agar berlaku.</p>
        <div class="baris-tombol" style="align-items:flex-end">
          <label style="flex:1;min-width:180px">Kelompok<select id="kelBeban">${kelompok.map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join('')}</select></label>
          <label>Maks hari<select id="hhBeban"><option value="-" selected>(tidak diubah)</option>${opsi(HH, '-')}</select></label>
          <label>Sesi per hari<select id="ssBeban"><option value="-" selected>(tidak diubah)</option>${opsi(SS, '-')}</select></label>
          <label>Beban<select id="lvBeban"><option value="-" selected>(tidak diubah)</option>${opsi(LV, '-')}</select></label>
          <button class="btn" type="button" id="terapBeban">Terapkan ke kelompok</button>
        </div>
        <div class="tabel-wrap" style="max-height:52vh;overflow:auto"><table><thead><tr><th>Nama</th><th>Jenis</th><th>Unit/prodi</th><th>Maks hari</th><th>Sesi per hari</th><th>Beban</th></tr></thead><tbody>
          ${orang.map((o, i) => `<tr><td>${esc(o.nama)}${o.khusus ? ' <span class="lencana abu">MK sendiri</span>' : ''}</td><td>${esc(o.jenis)}</td><td>${esc(o.unit || '-')}</td>
            <td><select data-hari="${i}" aria-label="Maksimal hari ${esc(o.nama)}">${opsi(HH, o.hari_maks || '')}</select></td>
            <td><select data-sesi="${i}" aria-label="Sesi per hari ${esc(o.nama)}">${opsi(SS, o.sesi_tetap || '')}</select></td>
            <td><select data-beban="${i}" aria-label="Beban ${esc(o.nama)}">${opsi(LV, o.beban)}</select></td></tr>`).join('')}
        </tbody></table></div>
        <p class="pesan-error" id="errBeban" hidden></p>
        <div class="baris-tombol"><button class="btn utama" type="submit">Simpan</button></div>
      </form>`, (w, tutup) => {
      w.querySelector('#terapBeban').onclick = () => {
        const k = w.querySelector('#kelBeban').value, lv = w.querySelector('#lvBeban').value, ss = w.querySelector('#ssBeban').value, hh = w.querySelector('#hhBeban').value;
        orang.forEach((o, i) => {
          const cocok = k === 'semua' || (o.kelompok || []).includes(k);
          if (!cocok || (o.jabatan && !JAB.includes(k))) return;   // pemegang jabatan hanya berubah lewat kelompok jabatannya
          if (lv !== '-') w.querySelector(`[data-beban="${i}"]`).value = lv;
          if (ss !== '-') w.querySelector(`[data-sesi="${i}"]`).value = ss;
          if (hh !== '-') w.querySelector(`[data-hari="${i}"]`).value = hh;
        });
      };
      w.querySelector('#fBeban').onsubmit = async e => {
        e.preventDefault();
        const beban = {}, sesi = {}, hari = {};
        orang.forEach((o, i) => {
          const v = w.querySelector(`[data-beban="${i}"]`).value; if (v) beban[o.nama] = v;
          const n = w.querySelector(`[data-sesi="${i}"]`).value; if (n) sesi[o.nama] = Number(n);
          const h = w.querySelector(`[data-hari="${i}"]`).value; if (h) hari[o.nama] = Number(h);
        });
        try { await kerjakan(() => API.tulis('pengawas.beban', { beban, sesi, hari })); tutup(); pesan('Pengaturan tersimpan. Klik Buat draf otomatis agar berlaku.'); kelolaPengawas($('#pgIsi')); }
        catch (x) { const er = w.querySelector('#errBeban'); er.textContent = x.message; er.hidden = false; }
      };
    });
  }
  /** Admin Akademik / Super Admin menyetujui atau menolak jadwal pengawas yang melebihi plafon. */
  function putuskanJadwal(aksi, sesudah) {
    modal(aksi === 'setuju' ? 'Setujui jadwal pengawas' : 'Tolak jadwal pengawas', `<form class="formulir" id="fPutus" novalidate>
      <label>Catatan${aksi === 'tolak' ? ' (wajib)' : ' (opsional)'}<textarea name="cat" rows="3"></textarea></label>
      <p class="pesan-error" id="errPutus" hidden></p>
      <div class="baris-tombol"><button class="btn utama" type="submit">Kirim keputusan</button></div></form>`, (w, tutup) => {
      w.querySelector('#fPutus').onsubmit = async e => {
        e.preventDefault();
        const cat = e.target.cat.value.trim(), er = w.querySelector('#errPutus');
        if (aksi === 'tolak' && !cat) { er.textContent = 'Alasan wajib diisi.'; er.hidden = false; return; }
        try { await kerjakan(() => API.tulis('pengawas.putuskanAnggaran', { aksi, catatan: cat })); tutup(); pesan('Keputusan tersimpan.'); await segarkan(); sesudah(); }
        catch (x) { er.textContent = x.message; er.hidden = false; }
      };
    });
  }
  async function aksiPengelola(fn, sukses) {
    try { await kerjakan(fn); pesan(sukses); await segarkan(); kelolaPengawas($('#pgIsi')); }
    catch (x) { /* pesan sudah tampil */ }
  }
  async function lihatKodeAmplop() {
    try {
      const d = await kerjakan(() => API.baca('pengawas.kodeAmplop', {}));
      modal('Kode presensi per ruang-sesi', `<div class="tabel-wrap"><table><thead><tr><th>Tanggal</th><th>Ruang</th><th>Pengawas</th><th>Kode</th></tr></thead><tbody>
        ${d.map(x => `<tr><td>${tglIndo(x.tgl)} ${esc(x.mulai)}</td><td>${esc(x.ruang)}</td><td>${esc(x.pengawas)}</td><td><b style="font-family:ui-monospace,monospace">${esc(x.kode)}</b></td></tr>`).join('')}
      </tbody></table></div>`);
    } catch (x) { /* pesan sudah tampil */ }
  }

  /* ---------- Keuangan ---------- */
  /* Pemisah ribuan di kotak angka: tampil "1.000.000", dikirim "1000000". Kursor tetap di posisi angka yang sama. */
  const fmtRibuan = v => { const d = String(v === null || v === undefined ? '' : v).replace(/\D/g, ''); return d ? Number(d).toLocaleString('id-ID') : ''; };
  const angkaDari = v => String(v === null || v === undefined ? '' : v).replace(/\D/g, '');
  function pasangRibuan(root) {
    $$('input[data-ribuan]', root).forEach(inp => {
      const awal = inp.value.trim();     // nilai mentah dari sheet bisa "250000.0"
      inp.value = fmtRibuan(/^\d+\.\d{1,2}$/.test(awal) ? String(Math.round(Number(awal))) : awal);
      inp.addEventListener('input', () => {
        const pos = inp.selectionStart || 0, digit = inp.value.slice(0, pos).replace(/\D/g, '').length;
        inp.value = fmtRibuan(inp.value);
        let i = 0, n = 0; while (i < inp.value.length && n < digit) { if (/\d/.test(inp.value[i])) n++; i++; }
        try { inp.setSelectionRange(i, i); } catch (x) { /* abaikan */ }
      });
    });
  }
  /** Perkiraan total cetak saat plafon, harga, atau batas lembar diketik (sebelum disimpan). */
  function estimasiCetak(f) {
    const out = $('#estCetak'); if (!f || !out) return;
    const tulis = d => {
      if (!document.body.contains(out)) return;
      const c = d && d.cetak;
      if (!c) { out.innerHTML = ''; return; }
      const plafon = Number(angkaDari(f.plafon_cetak.value)) || 0, harga = Number(angkaDari(f.harga_lembar.value)) || 0;
      const batas = Number(angkaDari(f.lembar_per_naskah.value)) || 0, eks = c.total_eks;
      if (!harga) { out.innerHTML = '<p class="petunjuk">Isi harga per lembar untuk melihat perkiraan biaya.</p>'; return; }
      const otomatis = plafon && eks ? Math.floor(Math.floor(plafon / harga) / eks) : 0;
      const kuota = batas || otomatis;
      if (!kuota) { out.innerHTML = `<p class="petunjuk">Isi plafon cetak atau batas lembar per naskah. Total saat ini ${angkaID(eks)} eksemplar.</p>`; return; }
      const maksL = kuota * eks, maksB = maksL * harga;
      const nilai = b => !plafon ? '<span>plafon belum diisi</span>' : b > plafon
        ? `<b style="color:var(--merah)">melebihi plafon ${rp(b - plafon)}</b>` : `<b style="color:var(--hijau)">di bawah plafon, sisa ${rp(plafon - b)}</b>`;
      const nyata = c.sudah.mk ? (c.sudah.lembar + kuota * c.belum.eks) * harga : 0;
      out.innerHTML = `<p><b>${batas ? 'Batas ' + batas + ' lembar per naskah' : 'Otomatis: ' + otomatis + ' lembar per naskah'}</b>${batas ? '' : ` <span class="petunjuk">(plafon ÷ harga ÷ ${angkaID(eks)} eksemplar)</span>`}</p>
        <p>Paling banyak: ${kuota} lembar × ${angkaID(eks)} eksemplar = ${angkaID(maksL)} lembar × ${rp(harga)} = <b>${rp(maksB)}</b> → ${nilai(maksB)}</p>
        ${nyata ? `<p>Perkiraan dengan ${c.sudah.mk} naskah yang sudah masuk (halaman asli) + sisanya ${kuota} lembar: <b>${rp(nyata)}</b> → ${nilai(nyata)}</p>` : ''}
        <p class="petunjuk">Eksemplar = peserta + cadangan ${c.cadangan} per kelas. Naskah dosen yang melebihi batas perlu persetujuan Subbag AAKK.</p>`;
    };
    ['plafon_cetak', 'harga_lembar', 'lembar_per_naskah'].forEach(k => f[k].addEventListener('input', () => tulis(S.dasbor)));
    if (S.dasbor) tulis(S.dasbor);
    muatDasbor(d2 => { S.dasbor = d2; tulis(d2); }).then(d => { S.dasbor = d; tulis(d); }).catch(() => { out.innerHTML = ''; });
  }
  /**
   * Simulasi honor pengawas: satu ruang-sesi = satu pengawas.
   * Kebutuhan minimal per hari = maks(ceil(ruang-sesi ÷ maks sesi per orang), ruang terbanyak bersamaan).
   * Semua orang boleh mencoba angka; tarif & plafon disimpan Keuangan, aturan sesi disimpan Pengelola.
   */
  function pasangSimPengawas(wadah) {
    if (!wadah) return;
    const judul = '<h2>Simulasi honor pengawas</h2>';
    wadah.innerHTML = `<section class="kartu">${judul}<p class="petunjuk">Memuat…</p></section>`;
    const gambar = d => {
      if (!document.body.contains(wadah)) return;
      const ro = b => b ? '' : ' <small class="petunjuk">(coba-coba saja)</small>';
      wadah.innerHTML = `<section class="kartu">${judul}
        <p class="petunjuk">Satu ruang-sesi = satu pengawas. Jadwal saat ini: ${angkaID(d.ruang_sesi)} ruang-sesi dalam ${d.hari.length} hari ujian.</p>
        <form class="formulir" id="fSimPg" novalidate>
          <div class="kisi kisi-2">
            <label>Tarif per orang-hari (Rp)${ro(d.bisa_tarif)}<input type="text" inputmode="numeric" autocomplete="off" data-ribuan name="tarif" value="${esc(d.tarif)}"></label>
            <label>Plafon honor pengawas (Rp)${ro(d.bisa_tarif)}<input type="text" inputmode="numeric" autocomplete="off" data-ribuan name="plafon" value="${esc(d.plafon)}"></label>
            <label>Minimal sesi per orang per hari${ro(d.bisa_sesi)}<input type="number" min="1" max="6" step="1" inputmode="numeric" name="min" value="${esc(d.sesi_min)}"></label>
            <label>Maksimal sesi per orang per hari${ro(d.bisa_sesi)}<input type="number" min="1" max="6" step="1" inputmode="numeric" name="maks" value="${esc(d.sesi_maks)}"></label>
          </div>
          <div class="kartu-sim" id="hasilSimPg" aria-live="polite"></div>
          <p class="pesan-error" id="errSimPg" hidden></p>
          <div class="baris-tombol">
            ${d.bisa_tarif ? '<button class="btn utama" type="button" id="bSimTarif">Simpan tarif & plafon</button>' : ''}
            ${d.bisa_sesi ? '<button class="btn utama" type="button" id="bSimSesi">Simpan aturan sesi</button>' : ''}
          </div>
          <p class="petunjuk">Tarif dan plafon disimpan Admin Keuangan. Aturan sesi disimpan Pengelola Pengawas dan dipakai saat <b>Buat draf otomatis</b> berikutnya; hasil draf tetap bisa diubah manual.</p>
        </form></section>`;
      const f = $('#fSimPg', wadah), out = $('#hasilSimPg', wadah), er = $('#errSimPg', wadah);
      pasangRibuan(f);
      const butuh = (maks, h) => Math.max(Math.ceil(h.sesi / maks), h.puncak);
      const total = maks => d.hari.reduce((a, h) => a + butuh(maks, h), 0);
      const tulis = () => {
        const tarif = Number(angkaDari(f.tarif.value)) || 0, plafon = Number(angkaDari(f.plafon.value)) || 0;
        const min = Number(f.min.value), maks = Number(f.maks.value);
        er.hidden = true;
        if (!d.hari.length) { out.innerHTML = '<p class="petunjuk">Belum ada jadwal ujian. Impor jadwal dulu agar simulasi bisa dihitung.</p>'; return; }
        if (!Number.isInteger(maks) || maks < 1 || maks > 6) { out.innerHTML = '<p class="petunjuk">Isi maksimal sesi 1–6.</p>'; return; }
        if (Number.isInteger(min) && min > maks) { er.textContent = 'Minimal sesi tidak boleh lebih dari maksimal.'; er.hidden = false; }
        const nilai = b => !plafon ? '<span class="petunjuk">plafon belum diisi</span>' : b > plafon
          ? `<b style="color:var(--merah)">melebihi plafon ${rp(b - plafon)}</b>` : `<b style="color:var(--hijau)">di bawah plafon, sisa ${rp(plafon - b)}</b>`;
        const n = total(maks), biaya = n * tarif, muat = tarif ? Math.floor(plafon / tarif) : 0;
        const pilihan = [...new Set([2, 3, 4, maks])].filter(x => x >= 1 && x <= 6).sort((a, b) => a - b);
        const kurang = d.hari.map(h => ({ h, k: butuh(maks, h) - h.tersedia })).filter(x => x.k > 0);
        const dr = d.draf;
        out.innerHTML = `
          <p>Kebutuhan minimal: <b>${angkaID(n)} orang-hari</b> × ${rp(tarif)} = <b>${rp(biaya)}</b> → ${nilai(biaya)}</p>
          ${plafon && tarif ? `<p>Plafon cukup untuk ${angkaID(muat)} orang-hari.</p>` : ''}
          <p>${dr.orang_hari ? `Draf jadwal sekarang: ${angkaID(dr.orang_hari)} orang-hari = ${rp(dr.orang_hari * tarif)} → ${nilai(dr.orang_hari * tarif)}` : 'Draf jadwal pengawas belum dibuat.'}</p>
          <p class="petunjuk">Perbandingan: ${pilihan.map(x => { const t = total(x); const teks = `maks ${x} sesi → ${angkaID(t)} orang-hari (${rp(t * tarif)})`; return x === maks ? `<b>${teks}</b>` : teks; }).join(' · ')}</p>
          ${kurang.length ? `<p style="color:var(--merah)"><b>Pengawas kurang</b> pada ${kurang.length} hari: ${kurang.map(x => `${esc(tglIndo(x.h.tgl))} (kurang ${x.k})`).join(', ')}.</p>` : '<p class="petunjuk">Jumlah pengawas yang tersedia cukup untuk setiap hari.</p>'}
          <details><summary>Rincian per hari</summary><div class="tabel-wrap"><table><thead><tr><th>Tanggal</th><th class="angka-kanan">Ruang-sesi</th><th class="angka-kanan">Ruang bersamaan</th><th class="angka-kanan">Butuh orang</th><th class="angka-kanan">Tersedia</th></tr></thead><tbody>
            ${d.hari.map(h => { const b = butuh(maks, h); return `<tr><td>${esc(tglIndo(h.tgl))}</td><td class="angka-kanan">${h.sesi}</td><td class="angka-kanan">${h.puncak}${h.jam_puncak ? ` <small class="petunjuk">(${esc(h.jam_puncak)})</small>` : ''}</td><td class="angka-kanan">${b}</td><td class="angka-kanan"${h.tersedia < b ? ' style="color:var(--merah);font-weight:700"' : ''}>${h.tersedia}</td></tr>`; }).join('')}
          </tbody></table></div>
          <p class="petunjuk">Butuh orang = ruang-sesi ÷ maks sesi per orang (dibulatkan ke atas), tetapi tidak kurang dari jumlah ruang yang berjalan bersamaan. Hasil draf otomatis bisa sedikit lebih banyak karena dosen tidak mengawas kelasnya sendiri dan aturan lain.</p></details>`;
      };
      ['tarif', 'plafon', 'min', 'maks'].forEach(k => f[k].addEventListener('input', tulis));
      tulis();
      const bT = $('#bSimTarif', wadah), bS = $('#bSimSesi', wadah);
      if (bT) bT.onclick = async () => {
        try {
          const cfg = await kerjakan(() => API.tulis('plafon.simpan', { tarif_pengawas_per_hari: angkaDari(f.tarif.value), plafon_pengawas: angkaDari(f.plafon.value) }));
          S.config = cfg; S.dasbor = null; pesan('Tarif dan plafon honor pengawas tersimpan.'); pasangSimPengawas(wadah);
        } catch (x) { er.textContent = x.message; er.hidden = false; }
      };
      if (bS) bS.onclick = async () => {
        try {
          await kerjakan(() => API.tulis('pengawas.aturSesi', { min: f.min.value, maks: f.maks.value }));
          S.dasbor = null;
          pesan(d.draf.status === 'Belum ada' ? 'Aturan sesi tersimpan. Dipakai saat Buat draf otomatis.' : 'Aturan sesi tersimpan. Klik Buat draf otomatis di Kelola jadwal untuk menyusun ulang dengan aturan baru.');
          pasangSimPengawas(wadah);
        } catch (x) { er.textContent = x.message; er.hidden = false; }
      };
    };
    API.baca('pengawas.simulasi', {}, d2 => gambar(d2)).then(gambar)
      .catch(e => { if (document.body.contains(wadah)) wadah.innerHTML = `<section class="kartu">${judul}<p class="petunjuk">${esc(e.message)}</p></section>`; });
  }
  async function isiKeuangan(el) {
    el.innerHTML = `<div class="salam"><div><h1>Honor & plafon</h1><p>Rekap honor pengawas dan plafon cetak.</p></div></div>
      <div id="kAnggaran"></div>
      <div id="kIsi"><div class="kartu">Memuat rekap…</div></div>
      <section class="kartu" style="margin-top:14px"><h2>Plafon cetak dan harga lembar</h2>
        <form class="formulir" id="fPlafon" novalidate>
          <label>Plafon cetak (Rp)<input type="text" inputmode="numeric" autocomplete="off" data-ribuan name="plafon_cetak" value="${esc(S.config.plafon_cetak)}"></label>
          <label>Harga per lembar (Rp)<input type="text" inputmode="numeric" autocomplete="off" data-ribuan name="harga_lembar" value="${esc(S.config.harga_lembar)}"></label>
          <label>Batas lembar per naskah (kosong = otomatis dari plafon)<input type="text" inputmode="numeric" autocomplete="off" data-ribuan name="lembar_per_naskah" value="${esc(S.config.lembar_per_naskah || '')}" placeholder="otomatis"></label>
          <div class="kartu-sim" id="estCetak" aria-live="polite"><p class="petunjuk">Menghitung perkiraan…</p></div>
          <div class="baris-tombol"><button class="btn utama" type="submit">Simpan plafon cetak</button></div>
        </form></section>
      <div id="simPgWadah" style="margin-top:14px"></div>`;
    pasangDasborMenu('anggaran', el);
    pasangRibuan($('#fPlafon'));
    estimasiCetak($('#fPlafon'));
    pasangSimPengawas($('#simPgWadah'));
    $('#fPlafon').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, v = k => angkaDari(f[k].value);
      try {
        const cfg = await kerjakan(() => API.tulis('plafon.simpan', { plafon_cetak: v('plafon_cetak'), harga_lembar: v('harga_lembar'), lembar_per_naskah: v('lembar_per_naskah') }));
        S.config = cfg; S.dasbor = null; pesan('Plafon tersimpan.'); render();
      } catch (x) { /* pesan sudah tampil */ }
    };
    const gambarAnggaran = a => {
      const box = $('#kAnggaran'); if (!box) return;
      if (!a || a.status === 'Belum ada' || a.status === 'Draf') { box.innerHTML = ''; return; }
      const label = { Diajukan: 'Menunggu persetujuan Admin Akademik / Super Admin', Disetujui: 'Disetujui · siap terbit', Ditolak: 'Ditolak', Terbit: 'Sudah terbit' }[a.status] || a.status;
      const warna = { Diajukan: 'kuning', Disetujui: 'hijau', Terbit: 'hijau', Ditolak: 'merah' }[a.status] || 'kuning';
      box.innerHTML = `<section class="kartu" style="margin-bottom:14px"><h2>Anggaran pengawas</h2>
        <div class="pita ${warna}"><span>${esc(label)}</span></div>
        <p>${a.orang_hari} orang-hari · biaya ${rp(a.biaya)}${a.plafon ? ' · plafon ' + rp(a.plafon) : ''}</p>
        ${a.catatan ? `<p class="petunjuk">Catatan: ${esc(a.catatan)}</p>` : ''}
        <p class="petunjuk">Jadwal di bawah plafon terbit tanpa persetujuan. Yang melebihi plafon disetujui Admin Akademik atau Super Admin.</p></section>`;
      $$('[data-anggaran]').forEach(b => b.onclick = () => {
        const aksi = b.dataset.anggaran;
        modal(aksi === 'setuju' ? 'Setujui anggaran pengawas' : 'Tolak anggaran pengawas', `<form class="formulir" id="fAng" novalidate>
          <label>Catatan${aksi === 'tolak' ? ' (wajib)' : ' (opsional)'}<textarea name="cat" rows="3"></textarea></label>
          <p class="pesan-error" id="errAng" hidden></p>
          <div class="baris-tombol"><button class="btn utama" type="submit">Kirim keputusan</button></div></form>`, (w, tutup) => {
          w.querySelector('#fAng').onsubmit = async e => {
            e.preventDefault();
            const cat = e.target.cat.value.trim();
            const er = w.querySelector('#errAng');
            if (aksi === 'tolak' && !cat) { er.textContent = 'Alasan wajib diisi.'; er.hidden = false; return; }
            try { await kerjakan(() => API.tulis('pengawas.putuskanAnggaran', { aksi, catatan: cat })); tutup(); pesan('Keputusan tersimpan.'); muatAnggaran(); }
            catch (x) { er.textContent = x.message; er.hidden = false; }
          };
        });
      });
    };
    const muatAnggaran = async () => { try { gambarAnggaran(await API.baca('pengawas.anggaran', {}, gambarAnggaran)); } catch (x) { /* kartu opsional */ } };
    muatAnggaran();
    try {
      const d = await API.baca('pengawas.rekapHonor', {}, d2 => gambarHonor(d2));
      gambarHonor(d);
    } catch (x) { $('#kIsi').innerHTML = `<div class="kartu">${esc(x.message)}</div>`; }
  }
  function gambarHonor(d) {
    const fin = d.final;
    $('#kIsi').innerHTML = `
      <div class="kisi kisi-4" style="margin-bottom:14px">
        <div class="kartu stat"><span class="ket">Tarif per orang-hari</span><span class="angka" style="font-size:22px">${rp(d.tarif)}</span></div>
        <div class="kartu stat"><span class="ket">Orang-hari berhonor</span><span class="angka">${d.orang_hari}</span></div>
        <div class="kartu stat"><span class="ket">Total kotor</span><span class="angka" style="font-size:22px">${rp(d.total_kotor)}</span></div>
        <div class="kartu stat"><span class="ket">Total bersih</span><span class="angka" style="font-size:22px">${rp(d.total_bersih)}</span></div>
      </div>
      <section class="kartu">
        <div class="pita ${fin ? 'hijau' : 'kuning'}"><span>${fin ? 'Final sejak ' + waktuIndo(fin.waktu) : 'Belum final'}</span></div>
        ${d.belum_presensi ? `<p class="petunjuk" style="color:var(--merah)">${d.belum_presensi} ruang-sesi belum ada presensi atau hadir manual.</p>` : ''}
        ${d.tanpa_tarif.length ? `<p class="petunjuk" style="color:var(--merah)">Tarif PPh belum diisi: ${esc(d.tanpa_tarif.join(', '))}. Pilih 0%, 5%, atau 15% (0% bila tidak kena pajak).</p>` : ''}
        <div class="tabel-wrap"><table><thead><tr><th>Nama</th><th class="angka-kanan">Hari dibayar</th><th class="angka-kanan">Kotor</th><th>Tarif PPh</th><th class="angka-kanan">PPh</th></tr></thead><tbody>
          ${d.rinci.map(x => `<tr><td>${esc(x.nama)}</td><td class="angka-kanan">${x.hari_bayar}</td><td class="angka-kanan">${rp(x.kotor)}</td>
            <td><label class="sr" for="t-${esc(x.nama)}">Tarif PPh ${esc(x.nama)}</label>
              <select id="t-${esc(x.nama)}" data-pph="${esc(x.nama)}" ${fin ? 'disabled' : ''}>
                ${['', '0', '5', '15'].map(v => `<option value="${v}" ${String(x.tarif_pph) === v ? 'selected' : ''}>${v === '' ? '— pilih —' : v + '%'}</option>`).join('')}
              </select></td>
            <td class="angka-kanan">${rp(x.pajak)}</td></tr>`).join('') || '<tr><td colspan="5">Belum ada honor yang dihitung.</td></tr>'}
        </tbody></table></div>
        <div class="baris-tombol" style="margin-top:12px">
          ${fin ? (d.bisa_buka || S.user.keuangan ? '<button class="btn bahaya" type="button" id="bBuka">Buka kunci rekap</button>' : '') : (d.bisa_final ? '<button class="btn utama" type="button" id="bFinal">Kunci rekap honor (final)</button>' : '')}
        </div>
      </section>`;
    $$('[data-pph]').forEach(s => s.onchange = async () => {
      try {
        await kerjakan(() => API.tulis('pengawas.tarifPph', { daftar: [{ nama: s.dataset.pph, tarif: s.value }] }));
        pesan('Tarif PPh disimpan.'); await segarkan(); isiKeuangan($('#isi'));
      } catch (x) { /* pesan sudah tampil */ }
    });
    if ($('#bFinal')) $('#bFinal').onclick = async () => {
      if (!confirm('Kunci rekap honor? Setelah final, presensi dan tarif tidak bisa diubah.')) return;
      try { await kerjakan(() => API.tulis('pengawas.final', { aksi: 'kunci' })); pesan('Rekap honor final.'); await segarkan(); isiKeuangan($('#isi')); } catch (x) { /* */ }
    };
    if ($('#bBuka')) $('#bBuka').onclick = async () => {
      try { await kerjakan(() => API.tulis('pengawas.final', { aksi: 'buka' })); pesan('Kunci dibuka.'); await segarkan(); isiKeuangan($('#isi')); } catch (x) { /* */ }
    };
  }

  /* ---------- Pengguna & peran ---------- */
  async function isiPengguna(el) {
    el.innerHTML = `<div class="salam"><div><h1>Pengguna & peran</h1><p>Tambah atau cabut peran. Pendaftaran baru diperiksa di sini.</p></div></div>
      <section class="kartu" style="margin-bottom:14px" id="kartuDaftar"><h2>Pendaftaran menunggu</h2><div id="dIsi"><div class="petunjuk">Memuat…</div></div></section>
      <section class="kartu" style="margin-bottom:14px"><h2>Tambah atau cabut peran</h2>
        <form class="formulir" id="fPeran" novalidate>
          <label>Email pengguna<input type="email" name="email" required></label>
          <label>Peran<select name="peran">${PERAN_LIST.map(p => `<option>${esc(p)}</option>`).join('')}</select></label>
          <label>Prodi (untuk peran prodi)<select name="prodi"><option value="">—</option>${PRODI.map(p => `<option>${p}</option>`).join('')}</select></label>
          <div class="baris-tombol"><button class="btn utama" type="submit" name="op" value="tambah">Tambah peran</button>
          <button class="btn bahaya" type="submit" name="op" value="cabut">Cabut peran</button></div>
        </form></section>
      <section class="kartu"><h2>Daftar pengguna</h2><div id="pIsi"><div class="petunjuk">Memuat…</div></div></section>`;
    $('#fPeran').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, op = e.submitter.value;
      const aksi = op === 'tambah' ? 'peran.tambah' : 'peran.cabut';
      try {
        await kerjakan(() => API.tulis(aksi, { email: f.email.value.trim(), peran: f.peran.value, prodi: f.prodi.value }));
        pesan(op === 'tambah' ? 'Peran ditambahkan.' : 'Peran dicabut.');
      } catch (x) { /* pesan sudah tampil */ }
    };
    const muatDaftar = async () => {
      const box = $('#dIsi'); if (!box) return;
      try {
        const d = await API.baca('pendaftaran.daftar', {});
        if (!d.length) { box.innerHTML = '<p class="petunjuk">Tidak ada pendaftaran yang menunggu.</p>'; return; }
        box.innerHTML = `<ul class="daftar-tunggu">${d.map(r => `<li>
          <div><b>${esc(r.nama)}</b> <span class="lencana">${esc(r.jenis)}</span><br>
          <small>${esc(r.email)} · ${esc(r.peran || r.jenis)}${r.prodi ? ' ' + esc(r.prodi) : ''} · ${waktuIndo(r.waktu)}</small></div>
          <label style="display:block;margin:6px 0">Hubungkan ke ${r.jenis === 'Tendik' ? 'tendik' : 'dosen'}
            <select data-hub="${esc(r.id)}" style="max-width:100%"><option value="__baru__"${r.saran ? '' : ' selected'}>Orang baru (buat baris baru)</option>${(r.calon || []).map(x => `<option value="${esc(x.nama)}"${x.nama === r.saran ? ' selected' : ''}>${esc(x.nama)}${x.punya_email ? ' (sudah punya email lain)' : ''}</option>`).join('')}</select>
            <small class="petunjuk">${r.saran ? `Paling mirip: <b>${esc(r.saran)}</b>. Pastikan benar supaya MK dan jadwalnya terlihat.` : 'Tidak ada nama yang mirip. Pilih nama yang benar bila ada, atau biarkan "Orang baru".'}</small></label>
          <div class="baris-tombol"><button class="btn utama kecil" type="button" data-setujui="${esc(r.id)}">Setujui</button>
          <button class="btn bahaya kecil" type="button" data-tolak="${esc(r.id)}">Tolak</button></div></li>`).join('')}</ul>`;
        const putuskan = async (id, aksi) => {
          let catatan = '';
          if (aksi === 'tolak') { catatan = prompt('Alasan menolak (boleh kosong):', '') ; if (catatan === null) return; }
          try {
            const hub = (box.querySelector(`[data-hub="${CSS.escape(id)}"]`) || {}).value || '';
            if (aksi !== 'tolak' && hub !== '__baru__') { const opt = box.querySelector(`[data-hub="${CSS.escape(id)}"] option:checked`); if (opt && /sudah punya email lain/.test(opt.textContent) && !confirm(`${hub} sudah punya email lain. Ganti dengan email pendaftar ini?`)) return; }
            await kerjakan(() => API.tulis('pendaftaran.putuskan', { id, aksi, catatan, hubungkan: aksi === 'tolak' ? '' : hub }));
            pesan(aksi === 'tolak' ? 'Pendaftaran ditolak.' : 'Pendaftaran disetujui. Pengguna sudah bisa masuk.');
            muatDaftar(); muatPengguna();
          } catch (x) { /* pesan sudah tampil */ }
        };
        box.querySelectorAll('[data-setujui]').forEach(b => b.onclick = () => putuskan(b.dataset.setujui, 'setujui'));
        box.querySelectorAll('[data-tolak]').forEach(b => b.onclick = () => putuskan(b.dataset.tolak, 'tolak'));
      } catch (x) { box.innerHTML = `<p class="petunjuk">${esc(x.message)}</p>`; }
    };
    muatDaftar();
    const muatPengguna = async () => { try {
      const d = await API.baca('pengguna.daftar', {});
      const baris = Array.isArray(d) ? d : (d && d.pengguna) || [];
      if (!baris.length) { $('#pIsi').innerHTML = '<p class="petunjuk">Belum ada data.</p>'; return; }
      const kolom = Object.keys(baris[0]).slice(0, 6);
      $('#pIsi').innerHTML = `<div class="tabel-wrap"><table><thead><tr>${kolom.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>
        ${baris.map(r => `<tr>${kolom.map(k => `<td>${esc(typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k])}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>`;
    } catch (x) { $('#pIsi').innerHTML = `<p class="petunjuk">${esc(x.message)}</p>`; } };
    muatPengguna();
  }

  /* ---------- Lonceng notifikasi ---------- */
  let notifSedang = false;
  async function muatNotif(diam) {
    if (!S.user || notifSedang) return;
    notifSedang = true;
    try {
      const d = await API.panggil('notif.daftar', {});
      const lama = S.notif ? S.notif.belum : null;
      S.notif = d;
      if (S.detailMk) bacaKabarMk(S.detailMk);
      perbaruiBadge(); perbaruiPesanMk();
      if (!diam && lama !== null && d.belum > lama && d.daftar[0] && !d.daftar[0].dibaca) pesan('Notifikasi baru: ' + d.daftar[0].judul);
    } catch (x) { /* abaikan: dicoba lagi nanti */ } finally { notifSedang = false; }
  }
  /** Isi angka "pesan baru" di kartu/halaman MK dari data lonceng. */
  function perbaruiPesanMk() {
    const per = (S.notif && S.notif.per_mk) || {};
    $$('[data-pesan-mk]').forEach(s => {
      const n = (per[s.dataset.pesanMk] || {}).pesan || 0;
      s.innerHTML = n ? `<span class="lencana pesan-baru">✉ ${n} pesan baru</span>` : '';
    });
  }
  /** Buka halaman MK = kabar MK itu dianggap terbaca. */
  function bacaKabarMk(idMk) {
    const x = S.notif && S.notif.per_mk && S.notif.per_mk[idMk];
    if (!x || !x.semua) return;
    S.notif.belum = Math.max(0, (S.notif.belum || 0) - x.semua);
    (S.notif.daftar || []).forEach(n => { if (n.id_mk === idMk) n.dibaca = true; });
    delete S.notif.per_mk[idMk];
    perbaruiBadge(); perbaruiPesanMk();
    API.tulis('notif.baca', { idMk }).catch(() => {});
  }
  function perbaruiBadge() {
    const b = $('#btnLonceng'); if (!b) return;
    const n = (S.notif && S.notif.belum) || 0;
    let s = b.querySelector('.lencana-notif');
    if (!n) { if (s) s.remove(); }
    else { if (!s) { s = document.createElement('span'); s.className = 'lencana-notif'; b.appendChild(s); } s.textContent = n > 99 ? '99+' : n; }
    b.setAttribute('aria-label', 'Notifikasi' + (n ? `, ${n} belum dibaca` : ''));
  }
  function bukaLonceng() {
    const gambar = (w, tutup) => {
      const d = S.notif || { belum: 0, daftar: [] };
      w.querySelector('#isiNotif').innerHTML = d.daftar.length ? `
        ${d.belum ? '<div class="baris-tombol" style="justify-content:flex-end;margin-bottom:8px"><button class="btn kecil" type="button" id="bacaSemua">Tandai semua dibaca</button></div>' : ''}
        <ul class="daftar-notif">${d.daftar.map(n => `<li><button type="button" class="item-notif${n.dibaca ? '' : ' baru'}" data-notif="${esc(n.id)}" data-mk="${esc(n.id_mk || '')}">
          <b>${esc(n.judul)}</b><span>${esc(n.isi || '')}</span><small>${waktuIndo(n.waktu)}${n.id_mk ? ' · buka mata kuliah ›' : ''}</small></button></li>`).join('')}</ul>`
        : '<p class="petunjuk">Belum ada notifikasi. Kabar seperti naskah diajukan, diminta revisi, disetujui, atau keputusan kuota akan muncul di sini.</p>';
      const sb = w.querySelector('#bacaSemua');
      if (sb) sb.onclick = async () => {
        try { await API.tulis('notif.baca', { ids: [] }); d.daftar.forEach(n => { n.dibaca = true; }); d.belum = 0; perbaruiBadge(); gambar(w, tutup); } catch (x) { pesan(x.message, true); }
      };
      w.querySelectorAll('[data-notif]').forEach(b => b.onclick = async () => {
        const n = d.daftar.find(x => x.id === b.dataset.notif);
        if (n && !n.dibaca) { n.dibaca = true; d.belum = Math.max(0, d.belum - 1); perbaruiBadge(); API.tulis('notif.baca', { ids: [n.id] }).catch(() => {}); }
        if (b.dataset.mk) { tutup(); location.hash = '#/mk/' + encodeURIComponent(b.dataset.mk); }
        else if (n && /^(\[Pengingat\]|Pengingat ·)/.test(n.judul)) { tutup(); S.tabBeranda = 'soal'; try { sessionStorage.setItem(TAB_BERANDA_KEY, 'soal'); } catch (x) { /* abaikan */ } S.menu = 'beranda'; location.hash = '#/beranda'; render(); }
        else gambar(w, tutup);
      });
    };
    modal('Notifikasi', '<div id="isiNotif"><p class="petunjuk">Memuat...</p></div>', (w, tutup) => {
      gambar(w, tutup);
      muatNotif(true).then(() => { if (document.body.contains(w)) gambar(w, tutup); });
    });
  }
  setInterval(() => { if (S.user && document.visibilityState === 'visible') muatNotif(); }, 2 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (S.user && document.visibilityState === 'visible') muatNotif(); });

  /* ---------- Bantuan (FAQ) ---------- */
  function urutanBantuan() {
    const milik = S.user ? ['umum', ...peranPanduan()] : ['umum'];
    return [...new Set(milik)];
  }
  /** Gambar daftar tanya jawab dengan kolom cari. grupUtama = grup yang dibuka di atas; sisanya di "Peran lain". */
  function gambarBantuan(wadah, grupUtama, denganLain) {
    const B = window.SIUJI_BANTUAN; if (!B) { wadah.innerHTML = '<p class="petunjuk">Isi bantuan belum termuat. Muat ulang halaman.</p>'; return; }
    const k = B.kontak, wa = `https://wa.me/${k.wa}`;
    const utama = grupUtama.map(id => B.grup.find(g => g.id === id)).filter(Boolean);
    const lain = denganLain ? B.grup.filter(g => !grupUtama.includes(g.id)) : [];
    const kartuGrup = g => `<section class="kartu grup-faq" data-grup="${esc(g.id)}"><h2>${esc(g.nama)}</h2>
      ${g.faq.map(([q, j]) => `<details class="faq-item" data-cari="${esc((q + ' ' + j.replace(/<[^>]+>/g, '')).toLowerCase())}"><summary>${esc(q)}</summary><div class="faq-jawab">${j}</div></details>`).join('')}</section>`;
    wadah.innerHTML = `<div class="formulir cari-faq"><label>Cari pertanyaan<input type="search" id="cariFaq" placeholder="contoh: kuota, revisi, template, presensi" autocomplete="off"></label></div>
      <p class="petunjuk" id="faqHasil" hidden></p>
      <div class="kisi">${utama.map(kartuGrup).join('')}</div>
      ${lain.length ? `<details class="peran-lain"><summary>Pertanyaan untuk peran lain</summary><div class="kisi" style="margin-top:12px">${lain.map(kartuGrup).join('')}</div></details>` : ''}
      <section class="kartu kontak-bantuan"><h2>Tidak menemukan jawabannya?</h2>
        <p>Hubungi narahubung: <b>${esc(k.nama)}</b>, ${esc(k.hp)}. Sebutkan nama, mata kuliah, dan tangkapan layar tulisan yang muncul.</p>
        <div class="baris-tombol"><a class="btn utama" href="${wa}" target="_blank" rel="noopener">Chat WhatsApp</a><a class="btn" href="tel:+${k.wa}">Telepon</a></div></section>`;
    const inp = wadah.querySelector('#cariFaq'), hasil = wadah.querySelector('#faqHasil'), pl = wadah.querySelector('.peran-lain');
    inp.oninput = () => {
      const q = inp.value.trim().toLowerCase(), kata = q.split(/\s+/).filter(Boolean);
      let n = 0;
      wadah.querySelectorAll('.faq-item').forEach(d => {
        const cocok = !kata.length || kata.every(x => d.dataset.cari.includes(x));
        d.hidden = !cocok; d.open = !!kata.length && cocok; if (cocok) n++;
      });
      wadah.querySelectorAll('.grup-faq').forEach(g => { g.hidden = !!kata.length && !g.querySelector('.faq-item:not([hidden])'); });
      if (pl) pl.open = !!kata.length && !!pl.querySelector('.faq-item:not([hidden])');
      hasil.hidden = !kata.length;
      hasil.innerHTML = n ? `${n} jawaban ditemukan.` : 'Tidak ada yang cocok. Coba kata lain, atau hubungi narahubung di bawah.';
    };
  }
  function isiBantuan(el) {
    const tautan = (window.SIUJI_CONFIG || {}).PANDUAN_URL || {}, P = window.SIUJI_PANDUAN || { peran: {} };
    const pdf = { dosen: 'Dosen', admin: 'Admin Akademik', prodi: 'Prodi', adminprodi: 'Prodi', keuangan: 'Keuangan', pengawas: 'Pengawas Ujian' };
    const milik = peranPanduan();
    el.innerHTML = `<div class="salam"><div><h1>Bantuan</h1><p>Tanya jawab, panduan lengkap, dan narahubung.</p></div>
      <div class="baris-tombol"><button class="btn" type="button" id="btnPgSingkat">Panduan singkat</button></div></div>
      <section class="kartu" style="margin-bottom:14px"><h2>Panduan lengkap</h2><div class="baris-tombol">
        ${milik.map(id => { const u = tautan[id] || (id === 'adminprodi' ? tautan.prodi : ''); const nm = (P.peran[id] || {}).nama || id;
          return `${u ? `<a class="btn kecil" href="${esc(u)}" target="_blank" rel="noopener">${esc(nm)} ↗</a>` : ''}${pdf[id] ? `<a class="btn kecil" href="panduan/Panduan%20SIUJI%20${encodeURIComponent(pdf[id])}.pdf" download>PDF ${esc(nm)} ↓</a>` : ''}`; }).join('')}
        <a class="btn kecil" href="panduan/" target="_blank" rel="noopener">Semua panduan ↗</a></div></section>
      <div id="wadahAi"></div>
      <div id="wadahFaq"></div>`;
    $('#btnPgSingkat').onclick = () => panduanSingkat();
    gambarBantuan($('#wadahFaq'), urutanBantuan(), true);
    if (S.user && S.user.namaDosen) kotakTanyaAi($('#wadahAi'));
  }

  /** FAQ paling cocok untuk sebuah pertanyaan (dikirim ke AI sebagai bahan jawaban). */
  function faqTerkait(q, n) {
    const B = window.SIUJI_BANTUAN; if (!B) return [];
    const kata = q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(x => x.length > 2);
    const utama = urutanBantuan();
    return B.grup.flatMap(g => g.faq.map(f => ({ f, g: g.id })))
      .map(({ f, g }) => {
        const teks = (f[0] + ' ' + f[1].replace(/<[^>]+>/g, '')).toLowerCase();
        return { f, skor: kata.filter(x => teks.includes(x)).length * (utama.includes(g) ? 2 : 1) };
      })
      .filter(x => x.skor > 0).sort((a, b) => b.skor - a.skor).slice(0, n || 6)
      .map(x => [x.f[0], x.f[1].replace(/<[^>]+>/g, '')]);
  }

  /** Kotak Tanya AI di menu Bantuan (khusus dosen). Tidak tampil bila admin belum mengisi kunci Groq. */
  async function kotakTanyaAi(wadah) {
    let st;
    try { st = await API.baca('ai.status', {}); } catch (x) { return; }
    if (!st || !st.aktif || !st.boleh || !document.body.contains(wadah)) return;
    wadah.innerHTML = `<section class="kartu tanya-ai" style="margin-bottom:14px">
      <h2>Tanya AI</h2>
      <p class="petunjuk">Tanyakan kendala seputar SIUJI atau mata kuliah Anda. AI membaca tanya jawab di bawah dan status MK Anda. Data pribadi tidak dikirim.</p>
      <form class="formulir" id="fTanyaAi" novalidate>
        <label>Pertanyaan<textarea name="q" rows="3" maxlength="500" placeholder="contoh: kenapa tombol Ajukan saya tidak bisa diklik?" required></textarea></label>
        <div class="baris-tombol"><button class="btn utama" type="submit">Tanya</button><small class="petunjuk" id="sisaAi">Sisa ${st.sisa} dari ${st.batas} pertanyaan jam ini.</small></div>
        <p class="pesan-error" id="errAi" hidden></p>
      </form>
      <div id="jawabAi" hidden></div>
    </section>`;
    const f = wadah.querySelector('#fTanyaAi'), err = wadah.querySelector('#errAi'), out = wadah.querySelector('#jawabAi'), tombol = f.querySelector('button');
    f.onsubmit = async e => {
      e.preventDefault();
      const q = f.q.value.trim();
      err.hidden = true;
      if (q.length < 5) { err.textContent = 'Tulis pertanyaan minimal 5 huruf.'; err.hidden = false; return; }
      tombol.disabled = true; tombol.textContent = 'Menjawab...';
      out.hidden = false; out.innerHTML = '<p class="petunjuk">AI sedang menyusun jawaban, biasanya beberapa detik.</p>';
      try {
        const h = await API.panggil('ai.tanya', { pertanyaan: q, faq: faqTerkait(q) });
        out.innerHTML = `<div class="jawab-ai"><p class="tanya-ulang">${esc(q)}</p><div>${esc(h.jawab).replace(/\n/g, '<br>')}</div>
          <small class="petunjuk">Jawaban AI bisa keliru. Bila ragu, cek tanya jawab di bawah atau hubungi narahubung.</small></div>`;
        wadah.querySelector('#sisaAi').textContent = `Sisa ${h.sisa} dari ${st.batas} pertanyaan jam ini.`;
        f.q.value = '';
      } catch (x) { out.hidden = true; err.textContent = x.message; err.hidden = false; }
      finally { tombol.disabled = false; tombol.textContent = 'Tanya'; }
    };
  }

  /* ---------- Pembaruan versi: banner + muat ulang otomatis bila aman ---------- */
  // Versi halaman yang sedang terbuka = isi versi.json saat halaman dimuat. Tidak perlu diubah manual di sini.
  let VERSI_APP = '';
  const ambilVersi = () => fetch('versi.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
  const siapVersi = ambilVersi().then(v => { VERSI_APP = (v && v.versi) || ''; return v; });
  let terakhirAktif = Date.now(), versiBaru = null;
  ['keydown', 'pointerdown', 'input'].forEach(ev => document.addEventListener(ev, () => { terakhirAktif = Date.now(); }, true));
  function sedangMengisi() {
    if (document.querySelector('.modal')) return true;
    return Array.from(document.querySelectorAll('textarea, input:not([type=search]):not([type=checkbox]):not([type=radio]):not([type=hidden])'))
      .some(x => x.type === 'file' ? x.files && x.files.length : String(x.value || '').trim() && x.value !== x.defaultValue);
  }
  function bannerVersi(teks, tombol) {
    let b = document.getElementById('bannerVersi');
    if (!b) { b = document.createElement('div'); b.id = 'bannerVersi'; b.className = 'banner-versi'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.innerHTML = `<span>${teks}</span>${tombol}<button type="button" class="btn kecil" data-tutup-banner aria-label="Tutup">✕</button>`;
    b.querySelector('[data-tutup-banner]').onclick = () => b.remove();
    return b;
  }
  async function cekVersi() {
    try {
      await siapVersi;
      const v = await ambilVersi();
      if (!v || !VERSI_APP) return;
      if (v.versi && v.versi !== VERSI_APP) {
        versiBaru = v.versi;
        const b = bannerVersi(`<b>Ada pembaruan SIUJI.</b> ${esc(v.pesan || '')} Halaman dimuat ulang otomatis bila Anda diam sekitar 5 menit dan tidak sedang mengisi formulir.`, '<button type="button" class="btn kecil utama" id="btnMuatUlang">Muat ulang</button>');
        b.querySelector('#btnMuatUlang').onclick = () => location.reload();
      }
    } catch (x) { /* luring: abaikan */ }
  }
  function pesanSetelahUpdate() {
    // Sekali per versi: tampilkan isi "pesan" dari versi.json (mis. panduan baru), lalu tidak muncul lagi.
    siapVersi.then(v => {
      if (!v || !v.versi || !v.pesan) return;
      try { if (localStorage.getItem('siuji_versi_lihat') === VERSI_APP) return; localStorage.setItem('siuji_versi_lihat', VERSI_APP); } catch (x) { return; }
      const b = bannerVersi(`<b>SIUJI diperbarui.</b> ${esc(v.pesan)}`, '<a class="btn kecil utama" href="#/bantuan">Buka Bantuan</a>');
      b.querySelector('a').onclick = () => b.remove();
    }).catch(() => {});
  }
  setInterval(() => {
    if (versiBaru && document.visibilityState === 'visible' && Date.now() - terakhirAktif > 5 * 60 * 1000 && !sedangMengisi()) location.reload();
  }, 5000);
  setInterval(cekVersi, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cekVersi(); });
  setTimeout(cekVersi, 4000);
  setTimeout(pesanSetelahUpdate, 2500);

  /* ---------- awal ---------- */
  window.addEventListener('hashchange', () => {
    if (!S.user) return;
    aturDariHash();
    render();
  });

  async function start() {
    if (!API.token()) { renderMasuk(); return; }
    try {
      await kerjakan(() => muatAwal());
      aturDariHash();
      render();
      tawarkanPanduan();
      muatNotif(true);
    } catch (x) {
      API.setToken('');
      renderMasuk();
    }
  }
  start();
})();
