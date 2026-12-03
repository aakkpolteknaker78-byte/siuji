/**
 * Lapisan API: satu pintu ke GAS (POST text/plain, tanpa preflight CORS).
 * - Cache SWR di memori + sessionStorage: data tampil dulu, lalu disegarkan di latar.
 * - Setelah tulis, cache dibuang agar data yang baru disimpan langsung terlihat.
 * - Baca diulang otomatis sekali bila gagal jaringan / SERVER_BUSY.
 */
(function () {
  const TIMEOUT_MS = 45000;
  const memo = {};
  const TOKEN_KEY = 'siuji_token';
  const SWR_MS = 30000;

  function token() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(t) { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); }

  async function kirim(action, payload, butuhToken) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(window.SIUJI_CONFIG.GAS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // WAJIB text/plain (hindari preflight)
        body: JSON.stringify({ action, token: butuhToken ? token() : undefined, payload: payload || {} }),
        signal: ctrl.signal,
      });
      const j = await res.json();
      return j;
    } finally { clearTimeout(timer); }
  }

  async function panggil(action, payload, opsi) {
    opsi = opsi || {};
    const publik = !!opsi.publik;
    let j, coba = 0;
    while (true) {
      try {
        j = await kirim(action, payload, !publik);
      } catch (e) {
        j = { ok: false, error: { code: 'NETWORK', message: 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.' } };
      }
      const ulang = j && !j.ok && (j.error.code === 'SERVER_BUSY' || j.error.code === 'NETWORK');
      if (ulang && opsi.baca && coba < 1) { coba++; await new Promise(r => setTimeout(r, 1500)); continue; }
      break;
    }
    if (j && j.ok) return j.data;
    const err = new Error((j && j.error && j.error.message) || 'Gagal memproses permintaan.');
    err.code = j && j.error ? j.error.code : 'UNKNOWN';
    if (err.code === 'AUTH_REQUIRED') { setToken(''); Object.keys(memo).forEach(k => delete memo[k]); }
    throw err;
  }

  /** Baca dengan cache SWR. onSegar dipanggil saat data baru tiba setelah cache tampil. */
  function baca(action, payload, onSegar) {
    const kunci = action + ':' + JSON.stringify(payload || {});
    const hit = memo[kunci];
    const basi = !hit || Date.now() - hit.t > SWR_MS;
    if (hit && !basi) return Promise.resolve(hit.v);
    const ambil = panggil(action, payload, { baca: true }).then(v => { memo[kunci] = { v, t: Date.now() }; return v; });
    if (hit) { if (onSegar) ambil.then(onSegar).catch(() => {}); return Promise.resolve(hit.v); }
    return ambil;
  }

  /** Tulis: setelah sukses, semua cache dibuang. */
  async function tulis(action, payload) {
    const v = await panggil(action, payload);
    Object.keys(memo).forEach(k => delete memo[k]);
    return v;
  }

  window.API = {
    token, setToken, panggil, baca, tulis,
    publik: (action, payload) => panggil(action, payload, { publik: true }),
    bersihkan() { Object.keys(memo).forEach(k => delete memo[k]); },
  };
})();
