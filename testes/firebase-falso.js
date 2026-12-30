// Imita o Firebase dentro do navegador, com as mesmas permissões das regras. Nada sai do computador.
(({ D, DONO }) => {
  let cb = [], aviso, u = null, n = 0; window.D = D; window.QUEM = DONO; window.NEGOU = [];
  const ficha = () => D['acessos/' + u.email], dono = () => u.email === DONO, total = () => dono() || (ficha() && !ficha().equipes), meu = () => ficha()?.equipes || [];
  const nega = p => { window.NEGOU.push(p); throw { code: 'permission-denied' }; };
  const pode = (p, v) => {
    const [c, id] = p.split('/'), a = D[p];
    if (c === 'robo') return id === 'pedido' ? !!v && (dono() || !!ficha()) && v.quem === u.email && (!a || Date.now() - a.em.toDate() > 3e5) : dono() && ['botao', 'locais'].includes(id);
    if (c === 'historico') return !!v && v.quem === u.email;
    if (c === 'assinaturas') return id === u.email;
    if (c === 'documentos' && a) return !v && dono();
    if (dono()) return true;
    if (c === 'documentos') return !!v && (total() || (meu().includes(v.equipe) && D['tecnicos/' + v.id]?.equipe === v.equipe));
    if (c === 'tratativas') {
      const eq = x => total() || meu().includes(x.equipe);
      if (!v) return !!a && eq(a) && (id.startsWith('aus_') || (id.startsWith('conv_') && !a.feita));
      if (a?.feita && !v.feita) return false;
      return eq(v) && (total() || D['tecnicos/' + v.id]?.equipe === v.equipe);
    }
    if (!total() && ['analises', 'escalas', 'atividades', 'bases'].includes(c)) {
      const da = x => meu().includes(x.equipe), tec = i => D['tecnicos/' + i]?.equipe === v.equipe;
      if (!v) return ['escalas', 'atividades'].includes(c) && !!a && da(a);
      if (!da(v) || (a && !da(a))) return false;
      return c === 'analises' ? v.tipo === 'enc' && id === `enc_${v.mes}_${v.tecnico}` && tec(v.tecnico) : c === 'escalas' ? id === `${v.mes}__${v.equipe}` : c === 'atividades' ? tec(id) : id === v.equipe;
    }
    return total() && c !== 'acessos';
  };
  const doc = p => ({ id: p.split('/').slice(1).join('/'), path: p, get: async () => { const [c, i] = p.split('/'); if (c === 'assinaturas' ? i !== u.email : c === 'documentos' ? !D[p] || !(total() || meu().includes(D[p].equipe)) : !total() && p !== 'acessos/' + u.email) nega(p); return { exists: !!D[p], data: () => D[p] }; }, onSnapshot(f) { const g = () => f({ exists: !!D[p], data: () => D[p] }); cb.push(g); setTimeout(g); return () => { cb = cb.filter(y => y !== g); }; } });
  const busca = (c, w) => ({
    doc: i => doc(c + '/' + (i || 'novo' + ++n)), where: (f, o, v) => busca(c, [...w, [f, o, v]]), orderBy() { return this; }, limit() { return this; },
    ok() { if (dono()) return true; if (c === 'acessos') return false; if (total()) return true; if (['equipes', 'config'].includes(c)) return !!ficha(); const e = w.find(x => x[0] === 'equipe'); return !!e && meu().includes(e[2]); },
    ler() { return { docs: Object.keys(D).filter(k => k.startsWith(c + '/') && w.every(([f, o, v]) => o === '==' ? D[k][f] === v : D[k][f] >= v)).map(k => ({ id: k.slice(c.length + 1), exists: true, data: () => structuredClone(D[k]) })) }; },
    async get() { if (!this.ok()) nega(c); return this.ler(); },
    onSnapshot(f, x) { if (!this.ok()) { setTimeout(() => x({ code: 'permission-denied' })); return () => {}; } const g = () => f(this.ler()); cb.push(g); setTimeout(g); return () => { cb = cb.filter(y => y !== g); }; },
  });
  const fs = { doc, collection: c => busca(c, []), batch() { const l = []; return { set: (d, v) => l.push([d.path, v]), delete: d => l.push([d.path]), commit: async () => { for (const [p, v] of l) if (!pode(p, v)) nega(p); for (const [p, v] of l) v ? D[p] = v : delete D[p]; cb.slice().forEach(g => setTimeout(g)); } }; } };
  const au = { get currentUser() { return u; }, onAuthStateChanged(f) { aviso = f; setTimeout(() => f(u)); }, signInWithPopup: async () => { u = { email: window.QUEM }; aviso(u); }, signOut: async () => { u = null; aviso(null); } };
  const auth = () => au; auth.GoogleAuthProvider = function () { this.setCustomParameters = () => {}; };
  const firestore = () => fs; firestore.FieldValue = { serverTimestamp: () => ({ toDate: () => new Date() }) };
  window.firebase = { initializeApp: () => ({ auth: () => au }), auth, firestore };
})(window.__TESTE);
