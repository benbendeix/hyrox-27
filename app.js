'use strict';
// Öffentliche Hülle. Inhalte und Daten liegen AES-256-GCM-verschlüsselt in data/cockpit.enc.json.
(() => {
  const STORE = 'hyrox27.key';
  const FILE = 'data/cockpit.enc.json';
  const $ = (id) => document.getElementById(id);
  const TABS = [
    ['heute', 'Heute', '<path d="M4 11l8-7 8 7v8.5a1 1 0 0 1-1 1h-4.5V14h-5v6.5H5a1 1 0 0 1-1-1z"/>'],
    ['plan', 'Plan', '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'],
    ['laufen', 'Laufen', '<path d="M2.5 12h4l2.5-6 4 12 3-8 1.5 2h4"/>'],
    ['rennen', 'Rennen', '<path d="M5 21.5V3.5M5 4h12.5l-2.5 4.5 2.5 4.5H5"/>'],
    ['log', 'Log', '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>']
  ];
  const mem = {
    get: () => { try { return localStorage.getItem(STORE); } catch { return null; } },
    set: (v) => { try { localStorage.setItem(STORE, v); } catch { /* nur für diese Sitzung */ } },
    del: () => { try { localStorage.removeItem(STORE); } catch { /* egal */ } }
  };
  let key = mem.get(), stamp = null, day = null, tab = 'heute', bundle = null, draws = {}, calcs = {};

  const norm = (k) => k.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  async function open(enc, k) {
    const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k));
    const ck = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(enc.iv) }, ck, bytes(enc.data));
    return JSON.parse(new TextDecoder().decode(out));
  }
  async function load() {
    const r = await fetch(FILE, { cache: 'no-store' });
    if (!r.ok) throw new Error('load');
    return r.json();
  }

  // Kleine Nachbildung der Dashboard-Schnittstelle, die die Cockpit-Seite benutzt.
  const dash = {
    data(id) {
      const c = calcs[id];
      if (c) return { status: 'ok', data: c.fn(...c.inputs.map((i) => dash.data(i).data)) };
      const d = bundle.data[id];
      return d ? { status: 'ok', data: structuredClone(d) } : { status: 'missing', data: [] };
    },
    calc(id, c) { calcs[id] = c; },
    draw(name, fn) { if (fn) draws[name] = fn; else run(name); }
  };
  function run(name) {
    document.querySelectorAll(`#app [data-draw="${name}"]`).forEach((el) => {
      if (el.closest('[hidden]')) return;
      try { draws[name](el); } catch (e) { console.error(name, e); }
    });
  }
  const drawAll = () => { day = new Date().toDateString(); Object.keys(draws).forEach(run); };

  function show(t, top) {
    tab = t;
    document.querySelectorAll('#app .pane').forEach((p) => { p.hidden = p.dataset.pane !== t; });
    document.querySelectorAll('#tabs button').forEach((b) => { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    drawAll();
    if (top) window.scrollTo(0, 0);
  }

  function render() {
    draws = {}; calcs = {};
    const y = window.scrollY;
    const tpl = document.createElement('template');
    tpl.innerHTML = bundle.page;
    const scripts = [...tpl.content.querySelectorAll('script')].map((s) => { s.remove(); return s.textContent; });
    $('app').replaceChildren(tpl.content);
    const when = new Date(bundle.updated).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const st = document.createElement('p'); st.className = 'stand'; st.textContent = `Datenstand ${when}`;
    document.querySelector('#top')?.append(st);
    const foot = document.createElement('div'); foot.className = 'foot';
    const out = document.createElement('button'); out.type = 'button'; out.textContent = 'Schlüssel von diesem Gerät entfernen';
    out.onclick = () => { mem.del(); location.reload(); };
    foot.append(out);
    document.querySelector('[data-pane=log]')?.append(foot);
    scripts.forEach((code) => new Function('d3', 'dash', code)(window.d3, dash));
    $('lock').hidden = true; $('tabs').hidden = false;
    show(tab);
    window.scrollTo(0, y);
  }

  function lock(text) {
    $('app').replaceChildren(); $('tabs').hidden = true; $('lock').hidden = false; $('err').textContent = text || '';
  }

  async function start(k, typed) {
    let enc;
    try { enc = await load(); } catch { if (!bundle) lock('Keine Verbindung. Bitte später nochmal versuchen.'); return; }
    if (bundle && enc.iv === stamp) { if (new Date().toDateString() !== day) drawAll(); return; }
    let next;
    try { next = await open(enc, k); } catch {
      lock(typed ? 'Der Schlüssel passt nicht. Prüf, ob alle Zeichen dabei sind.' : 'Der Schlüssel wurde geändert. Bitte neu eingeben.');
      return;
    }
    bundle = next; stamp = enc.iv; key = k; mem.set(k);
    render();
  }

  $('tabs').append(...TABS.map(([id, label, path]) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.tab = id;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
    b.append(Object.assign(document.createElement('span'), { textContent: label }));
    b.onclick = () => show(id, true);
    return b;
  }));
  $('lock').addEventListener('submit', (e) => { e.preventDefault(); $('err').textContent = ''; start(norm($('key').value), true); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && key) start(key); });
  let w = innerWidth;
  addEventListener('resize', () => { if (bundle && innerWidth !== w) { w = innerWidth; drawAll(); } });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (key) start(key); else lock();
})();
