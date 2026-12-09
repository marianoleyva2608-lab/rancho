// Fuera de Claude, conecta la página con el servidor propio (/api).
// Imita la parte de claude.use('db') y claude.use('downloads') que usa la página.
if (!window.claude) (() => {
  const call = async (method, url, body) => {
    const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error('el servidor respondió ' + r.status);
    return r.json();
  };
  const subs = new Set();
  const refresh = () => subs.forEach(f => f());
  setInterval(refresh, 15000);
  addEventListener('focus', refresh);
  const watch = (load, cb, err) => {
    const f = () => load().then(cb, e => err && err(e));
    subs.add(f); f();
    return () => subs.delete(f);
  };
  const inv = {
    onSnapshot: (cb, err) => watch(() => call('GET', 'api/inv'), r => cb({ exists: !!r.data, data: () => r.data, metadata: { fromCache: false } }), err),
    set: async d => { await call('PUT', 'api/inv', d); refresh(); },
    update: async d => { await call('PATCH', 'api/inv', d); refresh(); },
  };
  const movs = n => ({
    limit: m => movs(m),
    orderBy: () => movs(n),
    add: async d => { await call('POST', 'api/movs', d); refresh(); },
    onSnapshot: (cb, err) => watch(() => call('GET', 'api/movs?limit=' + (n || 30)), r => cb({ docs: r.data.map(d => ({ data: () => d })) }), err),
  });
  const reqs = n => ({
    limit: m => reqs(m),
    orderBy: () => reqs(n),
    add: async d => { const r = await call('POST', 'api/reqs', d); refresh(); return { id: r.id }; },
    doc: id => ({ update: async d => { await call('PATCH', 'api/reqs/' + encodeURIComponent(id), d); refresh(); } }),
    onSnapshot: (cb, err) => watch(() => call('GET', 'api/reqs?limit=' + (n || 200)), r => cb({ docs: r.data.map(x => ({ id: x.id, data: () => x.data })) }), err),
  });
  const db = { doc: () => inv, collection: name => name === 'reqs' ? reqs(200) : movs(30) };
  const downloads = {
    save: async ({ filename, data }) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'text/html' }));
      a.download = filename; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };
  window.claude = { own: true, use: async n => ({ db, downloads })[n] || Promise.reject(new Error('no disponible')) };
})();
