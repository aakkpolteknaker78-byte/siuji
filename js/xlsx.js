/* Penulis Excel (.xlsx) kecil di browser, tanpa pustaka luar.
 * SIUJI_XLSX.unduh(namaFile, [{ nama, kolom: [{ judul, lebar }], baris: [[nilai, ...]] }])
 * Angka disimpan sebagai angka, lainnya teks. Baris judul tebal dan dibekukan. */
(function (root) {
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const enc = new TextEncoder();
  const x = s => String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const kol = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

  function zip(berkas) {   // [{ nama, data: Uint8Array }] → Blob (tanpa kompresi)
    const lokal = [], pusat = []; let pos = 0;
    berkas.forEach(f => {
      const nm = enc.encode(f.nama), crc = crc32(f.data), n = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nm.length, true);
      lokal.push(new Uint8Array(h.buffer), nm, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nm.length, true); c.setUint32(42, pos, true);
      pusat.push(new Uint8Array(c.buffer), nm);
      pos += 30 + nm.length + n;
    });
    const ukPusat = pusat.reduce((a, b) => a + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, berkas.length, true); e.setUint16(10, berkas.length, true);
    e.setUint32(12, ukPusat, true); e.setUint32(16, pos, true);
    return new Blob([...lokal, ...pusat, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  function sheetXml(sh) {
    const rows = [sh.kolom.map(k => k.judul)].concat(sh.baris);
    const isi = rows.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => {
      const ref = kol(j) + (i + 1), st = i === 0 ? ' s="1"' : '';
      return typeof v === 'number' && isFinite(v) ? `<c r="${ref}"${st}><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const lebar = sh.kolom.map((k, j) => `<col min="${j + 1}" max="${j + 1}" width="${k.lebar || 14}" customWidth="1"/>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${lebar}</cols><sheetData>${isi}</sheetData><autoFilter ref="A1:${kol(sh.kolom.length - 1)}${rows.length}"/></worksheet>`;
  }

  function buat(sheets) {
    const nama = sheets.map(s => x(String(s.nama).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)));
    const f = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nama.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE8F7"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ].concat(sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]));
    return zip(f.map(([n, t]) => ({ nama: n, data: enc.encode(t) })));
  }

  function unduh(namaFile, sheets) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(buat(sheets)); a.download = namaFile;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  /* ---------- Pembaca .xlsx (lembar → baris teks), tanpa pustaka luar ---------- */
  async function inflate(bytes) {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function bukaZip(buf) {
    const a = new Uint8Array(buf), dv = new DataView(buf), dec = new TextDecoder();
    let e = a.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Berkas bukan Excel (.xlsx) yang valid.');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const isi = {};
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Berkas Excel rusak.');
      const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      isi[dec.decode(a.subarray(p + 46, p + 46 + nl))] = { metode: dv.getUint16(p + 10, true), cs: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) };
      p += 46 + nl + el + cl;
    }
    return async nama => {
      const t = isi[nama]; if (!t) return null;
      const ln = dv.getUint16(t.off + 26, true), le = dv.getUint16(t.off + 28, true), d = t.off + 30 + ln + le;
      const raw = a.subarray(d, d + t.cs);
      return dec.decode(t.metode === 0 ? raw : await inflate(raw));
    };
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const teksNode = n => [...n.getElementsByTagName('t')].map(t => t.textContent).join('');
  const indeksKol = ref => { const m = /^([A-Z]+)/.exec(ref || ''); if (!m) return -1; let i = 0; for (const ch of m[1]) i = i * 26 + ch.charCodeAt(0) - 64; return i - 1; };
  /** → [{ nama, baris: [[teks, ...], ...] }] sesuai urutan lembar di workbook. */
  async function baca(buf) {
    const ambil = await bukaZip(buf);
    const wb = await ambil('xl/workbook.xml'); if (!wb) throw new Error('Berkas bukan Excel (.xlsx) yang valid.');
    const rels = {}; const rx = await ambil('xl/_rels/workbook.xml.rels');
    if (rx) [...xml(rx).getElementsByTagName('Relationship')].forEach(r => { rels[r.getAttribute('Id')] = r.getAttribute('Target'); });
    const ssx = await ambil('xl/sharedStrings.xml');
    const shared = ssx ? [...xml(ssx).getElementsByTagName('si')].map(teksNode) : [];
    const hasil = [];
    for (const sh of [...xml(wb).getElementsByTagName('sheet')]) {
      const rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      let target = rels[rid] || ''; if (!target) continue;
      target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
      const sx = await ambil(target); if (!sx) continue;
      const baris = [];
      [...xml(sx).getElementsByTagName('row')].forEach(row => {
        const ri = (Number(row.getAttribute('r')) || baris.length + 1) - 1, isi = [];
        [...row.getElementsByTagName('c')].forEach((c, k) => {
          const j = c.getAttribute('r') ? indeksKol(c.getAttribute('r')) : k, t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0];
          isi[j] = t === 's' ? (shared[Number(v && v.textContent)] || '') : t === 'inlineStr' ? teksNode(c) : (v ? v.textContent : '');
        });
        baris[ri] = Array.from(isi, x => x == null ? '' : String(x));
      });
      hasil.push({ nama: sh.getAttribute('name') || '', baris: Array.from(baris, r => r || []) });
    }
    return hasil;
  }
  root.SIUJI_XLSX = { buat, unduh, baca };
})(typeof window !== 'undefined' ? window : globalThis);
