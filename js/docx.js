/* Isi otomatis template naskah (.docx) di browser, tanpa pustaka luar.
 * Membaca berkas zip, mengganti isian di word/document.xml (Mata Kuliah, Prodi, Dosen, Waktu, Hari/Tanggal), lalu menyusun zip baru.
 * Bagian lain berkas (gambar, gaya, kop) disalin apa adanya. */
(function (root) {
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const sc = (s) => String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  async function inflate(bytes) {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  /** Titik dua di tepi kiri sel, nilai mulai di tab tetap (TAB_KOP). Baris lanjutan (<w:br/>) ikut lurus dengan nilai karena indentasi gantung = TAB_KOP. */
  const TAB_KOP = 170;
  function aturTab(pPrAwal) {
    let k = pPrAwal.replace(/<w:tabs>[\s\S]*?<\/w:tabs>/, '').replace(/<w:tabs\/>/, '').replace(/<w:ind [^>]*\/>/, '');
    const tabs = `<w:tabs><w:tab w:val="left" w:pos="${TAB_KOP}"/></w:tabs>`;
    const ind = `<w:ind w:left="${TAB_KOP}" w:hanging="${TAB_KOP}"/>`;
    k = /<w:pStyle [^>]*\/>/.test(k) ? k.replace(/(<w:pStyle [^>]*\/>)/, '$1' + tabs) : k.replace(/(<w:pPr>)/, '$1' + tabs);
    if (/<w:jc /.test(k)) return k.replace(/(<w:jc )/, ind + '$1');
    return k.replace(/(<w:rPr>|<\/w:pPr>)/, ind + '$1');
  }

  /** Isi satu sel nilai: sel tepat setelah sel berlabel `label`. Beberapa baris dipisah dengan <w:br/>. */
  function isiSel(xml, label, nilai) {
    const i = xml.indexOf(`<w:t>${label}</w:t>`);
    if (i < 0) return xml;
    const akhirLabel = xml.indexOf('</w:tc>', i);
    const mulaiSel = xml.indexOf('<w:tc>', akhirLabel);
    const akhirSel = xml.indexOf('</w:tc>', mulaiSel);
    if (mulaiSel < 0 || akhirSel < 0) return xml;
    const sel = xml.slice(mulaiSel, akhirSel);
    const p0 = sel.indexOf('<w:p ');
    const p1 = sel.indexOf('</w:p>', p0);
    if (p0 < 0 || p1 < 0) return xml;
    const para = sel.slice(p0, p1);
    const kepala = aturTab(para.slice(0, para.indexOf('</w:pPr>') + 8));      // atribut paragraf dipertahankan; tab & indent diatur di sini
    const baris = String(nilai).split('\n').map(sc).map(t => `<w:t xml:space="preserve">${t}</w:t>`).join('<w:br/>');
    const baru = `${kepala}<w:r><w:t>:</w:t></w:r><w:r><w:tab/></w:r><w:r>${baris}</w:r>`;
    const selBaru = sel.slice(0, p0) + baru + sel.slice(p1);
    return xml.slice(0, mulaiSel) + selBaru + xml.slice(akhirSel);
  }

  function isiDokumen(xml, v) {
    let x = xml;
    x = isiSel(x, 'Mata Kuliah', v.mk);
    x = isiSel(x, 'Prodi', v.prodi);
    x = isiSel(x, 'Dosen', v.dosen);
    // Waktu = lama ujian (menit) diisi dosen; jadwal tidak dipakai karena sudah termasuk persiapan dan pergantian kelas.
    x = isiSel(x, 'Waktu', v.waktu ? v.waktu + ' menit' : ' '.repeat(16) + ' menit');
    x = isiSel(x, 'Hari/', v.hari);
    return x;
  }

  async function isiTemplate(buf, v) {
    const a = new Uint8Array(buf), dv = new DataView(buf);
    let e = a.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Template bukan berkas .docx yang valid.');
    const n = dv.getUint16(e + 10, true), cdOff = dv.getUint32(e + 16, true);
    const dec = new TextDecoder();
    const ent = []; let p = cdOff;
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Struktur zip template rusak.');
      const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      ent.push({ cp: p, cl: 46 + nl + el + cl, nama: dec.decode(a.subarray(p + 46, p + 46 + nl)), flag: dv.getUint16(p + 8, true), metode: dv.getUint16(p + 10, true), cs: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) });
      p += 46 + nl + el + cl;
    }
    const keluar = [], pusat = []; let pos = 0;
    for (const t of ent) {
      const ln = dv.getUint16(t.off + 26, true), le = dv.getUint16(t.off + 28, true), data = t.off + 30 + ln + le;
      if (t.nama === 'word/document.xml') {
        const mentah = t.metode === 0 ? a.subarray(data, data + t.cs) : await inflate(a.subarray(data, data + t.cs));
        const baru = new TextEncoder().encode(isiDokumen(dec.decode(mentah), v));
        const nm = new TextEncoder().encode(t.nama);
        const h = new Uint8Array(30 + nm.length), hv = new DataView(h.buffer);
        hv.setUint32(0, 0x04034b50, true); hv.setUint16(4, 20, true); hv.setUint16(6, 0x0800, true); hv.setUint16(8, 0, true);
        hv.setUint16(10, dv.getUint16(t.off + 10, true), true); hv.setUint16(12, dv.getUint16(t.off + 12, true), true);
        hv.setUint32(14, crc32(baru), true); hv.setUint32(18, baru.length, true); hv.setUint32(22, baru.length, true);
        hv.setUint16(26, nm.length, true); hv.setUint16(28, 0, true); h.set(nm, 30);
        const c = a.slice(t.cp, t.cp + t.cl), cv = new DataView(c.buffer);
        cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint32(16, crc32(baru), true); cv.setUint32(20, baru.length, true); cv.setUint32(24, baru.length, true); cv.setUint32(42, pos, true);
        keluar.push(h, baru); pusat.push(c); pos += h.length + baru.length;
      } else {
        let akhir = data + t.cs;
        if (t.flag & 8) akhir += dv.getUint32(akhir, true) === 0x08074b50 ? 16 : 12;
        const potong = a.subarray(t.off, akhir);
        const c = a.slice(t.cp, t.cp + t.cl); new DataView(c.buffer).setUint32(42, pos, true);
        keluar.push(potong); pusat.push(c); pos += potong.length;
      }
    }
    const cdUkuran = pusat.reduce((s, c) => s + c.length, 0);
    const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, ent.length, true); ev.setUint16(10, ent.length, true); ev.setUint32(12, cdUkuran, true); ev.setUint32(16, pos, true);
    return new Blob([...keluar, ...pusat, eocd], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  root.SIUJI_DOCX = { isiTemplate, isiDokumen, crc32 };
})(typeof window !== 'undefined' ? window : globalThis);
