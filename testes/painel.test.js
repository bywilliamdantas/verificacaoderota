import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { AGORA, DONO, GESTOR, FORA, dados } from './dados.js';

const aqui = f => new URL(f, import.meta.url);
const HTML = readFileSync(aqui('../index.html'), 'utf8'), FALSO = readFileSync(aqui('firebase-falso.js'), 'utf8'), CONTRASTE = readFileSync(aqui('contraste.js'), 'utf8');
const TELAS = ['rota', 'os', 'analises/eq', 'analises/tec', 'analises/at', 'analises/ev', 'analises/sem', 'claudia/hoje', 'claudia/crono', 'claudia/tec', 'claudia/reg', 'claudia/rel', 'cadastro/tec', 'cadastro/esc', 'cadastro/novo', 'cadastro/eq', 'cadastro/ace', 'dados/up', 'dados/bk', 'dados/hi'];
const TAMANHOS = [[1440, 900], [390, 844]], TEMAS = ['claro', 'escuro'];
let nav;
before(async () => { nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); });
after(() => nav.close());

async function abre({ quem = DONO, w = 1440, h = 900, tema = 'claro', D = dados(), agora = AGORA } = {}) {
  const c = await nav.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Fortaleza', serviceWorkers: 'block', reducedMotion: 'reduce' }), g = await c.newPage();
  g.erros = []; g.on('pageerror', e => g.erros.push(String(e)));
  await c.route('**/*', r => r.request().url() === 'https://painel.test/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
  await g.clock.setFixedTime(new Date(agora));
  await g.addInitScript(`window.__TESTE=${JSON.stringify({ D, DONO })};${FALSO};try{localStorage.setItem('rota-tema2','${tema}')}catch(x){}`);
  await g.goto('https://painel.test/', { waitUntil: 'domcontentloaded' });
  await g.evaluate(q => { window.QUEM = q; }, quem);
  await g.click('#entrar'); await g.waitForTimeout(900);
  g.vai = async t => { await g.evaluate(x => { location.hash = x; }, t); await g.waitForTimeout(200); };
  g.fim = () => c.close();
  return g;
}

test('todas as telas abrem sem erro, sem rolagem lateral e com textos legíveis', async () => {
  for (const [w, h] of TAMANHOS) for (const tema of TEMAS) {
    const g = await abre({ w, h, tema }); await g.addScriptTag({ content: CONTRASTE });
    for (const t of TELAS) {
      await g.vai(t);
      assert.ok(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `rolagem lateral em ${t}, ${w}px`);
      assert.deepEqual(await g.evaluate(() => window.contraste()), {}, `contraste em ${t}, ${tema}, ${w}px`);
    }
    assert.deepEqual(g.erros, []); await g.fim();
  }
});

test('texto malicioso vindo do banco aparece como texto', async () => {
  const g = await abre({ D: dados('<img src=x onerror="window.INVADIU=1">') });
  for (const t of TELAS) await g.vai(t);
  assert.equal(await g.evaluate(() => window.INVADIU), undefined);
  assert.equal(await g.locator('img[src="x"]').count(), 0); await g.fim();
});

test('Comece por aqui mostra os casos sem tratativa, no máximo 3', async () => {
  const g = await abre();
  assert.equal(await g.locator('#com li').count(), 3);
  assert.match(await g.locator('#com li').first().innerText(), /Em casa às 09:05/);
  await g.locator('#com [data-id]').first().click(); assert.ok(await g.locator('#det').isVisible()); await g.click('#fechar');
  await g.selectOption('#lista', 'b'); await g.waitForTimeout(150);
  assert.doesNotMatch(await g.innerText('#com'), /Equipe Azul/);
  await g.fim();
});

test('avisa quando a posição é antiga, quando falta a conferência do dia e quando a hora vista não é a última', async () => {
  let g = await abre(); assert.doesNotMatch(await g.innerText('#avisos'), /Posições de/);
  await g.selectOption('#hora', '07:20'); await g.waitForTimeout(150);
  assert.match(await g.innerText('#avisos'), /A última é das 09:05/); assert.ok(await g.locator('#com').isHidden()); await g.fim();
  g = await abre({ agora: '2031-03-18T11:20:00-03:00' }); assert.match(await g.innerText('#avisos'), /Posições de 2h15 atrás/); await g.fim();
  g = await abre({ agora: '2031-03-19T08:00:00-03:00' }); assert.match(await g.innerText('#avisos'), /Ainda não há conferência de hoje/); assert.ok(await g.locator('#com').isHidden()); await g.fim();
});

test('lembrete de backup aparece depois de 7 dias, só para o responsável, e some depois do backup', async () => {
  let g = await abre(); assert.match(await g.innerText('#avisos'), /último backup foi há 17 dias/);
  await g.click('[data-bk]'); await g.waitForTimeout(200); const baixa = g.waitForEvent('download'); await g.click('#b-ok'); await baixa; await g.waitForTimeout(400);
  await g.vai('rota'); assert.doesNotMatch(await g.innerText('#avisos'), /backup/);
  assert.match(await g.evaluate(() => D['config/geral'].bk), /^2031-03-18/); await g.fim();
  g = await abre({ quem: GESTOR }); assert.doesNotMatch(await g.innerText('#avisos'), /backup/); await g.fim();
});

test('o gestor vê só a própria equipe e não apaga conversa feita', async () => {
  const g = await abre({ quem: GESTOR });
  assert.equal(await g.locator('#tab .lin:not(.cbl)').count() <= 6, true);
  assert.doesNotMatch(await g.innerText('#app'), /Equipe Verde/);
  await g.vai('claudia/reg'); await g.locator('#cl-r [data-ed]').first().click(); await g.waitForTimeout(200);
  assert.ok(await g.locator('#k-x').isHidden()); assert.ok(await g.locator('#k-d').isDisabled());
  await g.click('#k-c'); assert.deepEqual(g.erros, []); await g.fim();
});

test('quem não tem acesso não vê dados', async () => {
  const g = await abre({ quem: FORA }); assert.doesNotMatch(await g.locator('body').innerText(), /Ana Exemplo/); await g.fim();
});

test('a conversa feita tem antes e depois', async () => {
  const g = await abre(); await g.vai('claudia/reg');
  assert.match(await g.innerText('#cl-ef'), /1 técnico comparado/); assert.match(await g.innerText('#cl-ef'), /dias antes e em \d+ de \d+ depois/); await g.fim();
});

test('o relatório Feedback usa só conversas feitas e traz combinado e nova análise', async () => {
  const D = dados(); Object.assign(D['tratativas/conv_t0_2031-03-10'], { hora: '17:15', explicou: 'Segredo do técnico', combinado: 'Sair 15 min antes\nCumprir o almoço', revisar: '2031-03-25' });
  const g = await abre({ D }); await g.vai('claudia/rel'); await g.selectOption('#rl-t', 'f');
  assert.equal(await g.locator('#rl-cv option').count(), 1);
  const v = await g.innerText('#rl-v');
  assert.match(v, /APLICAÇÃO DE FEEDBACK - ANA EXEMPLO - 10\/03\/2031/); assert.match(v, /às 17:15/); assert.match(v, /análise de 01\/03\/2031 a 09\/03\/2031/);
  assert.match(v, /houve atraso em 3 de 9 dias/); assert.match(v, /Sair 15 min antes\./); assert.match(v, /Em 25\/03\/2031/);
  assert.doesNotMatch(v, /Segredo|Só você vê/);
  await g.locator('[data-rp="i"]').uncheck(); assert.doesNotMatch(await g.innerText('#rl-v'), /houve atraso/);
  await g.fill('#rl-o', 'Uso do uniforme'); assert.match(await g.innerText('#rl-v'), /Uso do uniforme/);
  await g.selectOption('#rl-t', 'h'); assert.match(await g.innerText('#rl-v'), /Indicadores/); assert.ok(await g.locator('#rl-cv').isHidden()); assert.equal(await g.inputValue('#rl-o'), '');
  assert.deepEqual(g.erros, []); await g.fim();
});

test('o Feedback avisa quando faltam combinado e data, e quando não há conversa feita', async () => {
  const D = dados(); D['tratativas/conv_t0_2031-03-10'].combinado = '';
  let g = await abre({ D }); await g.vai('claudia/rel'); await g.selectOption('#rl-t', 'f');
  assert.match(await g.innerText('#rl-v'), /falta o que ficou combinado e a data da nova análise/);
  await g.selectOption('#cl-e', 'b'); await g.waitForTimeout(150); assert.match(await g.innerText('#rl-v'), /Nenhuma conversa feita/); await g.fim();
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
test('a assinatura importada entra no fim dos três tipos de e-mail e pode ser removida', async () => {
  const g = await abre({ quem: GESTOR }); await g.vai('claudia/rel');
  await g.setInputFiles('#as-f', { name: 'ass.png', mimeType: 'image/png', buffer: PNG }); await g.waitForTimeout(400);
  assert.match(await g.innerText('#as-m'), /Assinatura salva/);
  for (const t of ['h', 'p', 'f']) { await g.selectOption('#rl-t', t); assert.equal(await g.locator('#rl-v img[src^="data:image/png"]').count(), 1, t); }
  assert.match(await g.locator('#rl-v img').getAttribute('style'), /height:auto/);
  await g.setInputFiles('#as-f', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nada') }); await g.waitForTimeout(300);
  assert.match(await g.innerText('#as-m'), /Não consegui ler/);
  await g.click('#as-x'); await g.click('#as-x'); await g.waitForTimeout(300); assert.equal(await g.locator('#rl-v img').count(), 0);
  assert.deepEqual(g.erros, []); await g.fim();
});

test('o documento assinado é guardado em partes, abre igual e só o responsável remove', async () => {
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(1500000, 7)]), D = dados();
  const abreC = async g => { await g.vai('claudia/reg'); await g.locator('#cl-r [data-ed]').first().click(); await g.waitForTimeout(200); };
  let g = await abre({ quem: GESTOR, D }); await abreC(g);
  await g.setInputFiles('#k-df', [{ name: 'folha.pdf', mimeType: 'application/pdf', buffer: pdf }, { name: 'foto.png', mimeType: 'image/png', buffer: PNG }, { name: 'ruim.txt', mimeType: 'text/plain', buffer: Buffer.from('oi') }]); await g.waitForTimeout(700);
  assert.match(await g.innerText('#k-dl'), /folha\.pdf 1,5 MB, falta salvar/); assert.match(await g.innerText('#k-dm'), /Não consegui ler ruim\.txt/);
  await g.click('#k-sv'); await g.waitForTimeout(400);
  const salvo = await g.evaluate(() => D), c = salvo['tratativas/conv_t0_2031-03-10'];
  assert.deepEqual(c.docs.map(d => [d.n, d.t, d.p]), [['folha.pdf', 'application/pdf', 3], ['foto.png', 'image/jpeg', 1]]); assert.equal(c.docs[0].dados, undefined);
  assert.ok(Buffer.from([0, 1, 2].map(i => salvo[`documentos/${c.docs[0].i}_${i}`].dados).join(''), 'base64').equals(pdf));
  assert.equal(await g.locator('#cl-r [data-do]').count(), 2);
  const p = g.context().waitForEvent('page'); await g.locator('#cl-r [data-do]').last().click(); const w = await p; await w.waitForURL(/^blob:/); await w.close();
  await abreC(g); assert.equal(await g.locator('[data-dx]').count(), 0); await g.fill('#k-co', 'Outro combinado'); await g.click('#k-sv'); await g.waitForTimeout(300);
  assert.equal(await g.evaluate(() => D['tratativas/conv_t0_2031-03-10'].docs.length), 2); assert.deepEqual(g.erros, []); await g.fim();
  g = await abre({ D: salvo }); await abreC(g); await g.locator('[data-dx]').first().click(); await g.click('#k-sv'); await g.waitForTimeout(300);
  assert.equal(await g.evaluate(() => Object.keys(D).filter(k => k.startsWith('documentos/')).length), 1); await g.fim();
});

test('o cronograma leva conversa marcada e nova análise para o Google Agenda, sem o conteúdo da conversa', async () => {
  const D = dados(), f = D['tratativas/conv_t0_2031-03-10']; Object.assign(f, { revisar: '2031-03-25', combinado: 'Segredo combinado', explicou: 'Segredo explicado' });
  Object.values(D).find(c => c.conversa && c.id === 't1' && !c.feita).hora = '23:15';
  const g = await abre({ D }); await g.vai('claudia/crono');
  const L = await g.locator('#cl-g a').evaluateAll(l => l.map(a => Object.fromEntries(new URL(a.href).searchParams)));
  assert.equal(L.length, 2); assert.match(L[0].text, /^Conversa: /); assert.equal(L[0].dates, '20310320T021500Z/20310320T024500Z');
  assert.equal(L[1].text, 'Nova análise: Ana Exemplo'); assert.equal(L[1].dates, '20310325/20310326'); assert.doesNotMatch(JSON.stringify(L), /Segredo/);
  const [b] = await Promise.all([g.waitForEvent('download'), g.click('#cl-ics')]), i = readFileSync(await b.path(), 'utf8');
  assert.equal(i.match(/BEGIN:VEVENT/g).length, 2); assert.match(i, /DTSTART;VALUE=DATE:20310325\r\n/); assert.doesNotMatch(i, /Segredo/);
  assert.deepEqual(g.erros, []); await g.fim();
});

test('a agenda conectada acompanha o cronograma e só o dono do painel conecta', async () => {
  const liga = async g => {
    g.ev = new Map(); g.ped = []; g.cria = 0;
    await g.context().route('https://www.googleapis.com/calendar/**', async r => {
      const q = r.request(), u = new URL(q.url()), m = q.method(), id = u.pathname.split('/events/')[1], b = q.postDataJSON(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      const ok = (json, status = 200) => r.fulfill({ status, headers: cors, ...(json ? { json } : {}) });
      if (m === 'OPTIONS') return ok(null, 204); g.ped.push(m + ' ' + u.pathname);
      if (g.cai) return ok({}, g.cai);
      if (!u.pathname.includes('/events')) { g.cria++; return ok({ id: 'agenda' + g.cria }); }
      if (m === 'GET') return g.some ? ok({}, 404) : ok({ items: [...g.ev.values()] });
      if (m === 'PUT') return g.ev.has(id) ? (g.ev.set(id, b), ok(b)) : ok({}, 404);
      if (m === 'POST') { g.some = false; g.ev.set(b.id, b); return ok(b); }
      g.ev.delete(id); return ok(null, 204);
    });
    await g.evaluate(() => { window.AGENDA_ID = 'teste'; window.pedidos = []; window.google = { accounts: { oauth2: { hasGrantedAllScopes: () => true, revoke() {}, initTokenClient: o => ({ requestAccessToken() { window.pedidos.push(o.scope); setTimeout(() => o.callback({ access_token: 'x', expires_in: 3600 })); } }) } } }; });
  };
  const D = dados(); Object.assign(D['tratativas/conv_t0_2031-03-10'], { revisar: '2031-03-25', combinado: 'Segredo' });
  const g = await abre({ D }); await liga(g); await g.vai('claudia/crono'); await g.selectOption('#cl-e', ''); await g.waitForTimeout(150);
  await g.click('[data-ag="ag-con"]'); await g.waitForTimeout(500);
  const todos = () => [...g.ev.values()].map(x => x.summary).sort(), ehSug = x => x.startsWith('Conversa sugerida: '), nomes = () => todos().filter(x => !ehSug(x)), sug = () => todos().filter(ehSug);
  const dias = () => [...g.ev.values()].filter(x => ehSug(x.summary)).map(x => x.start.dateTime.slice(5, 16)).sort();
  assert.deepEqual(await g.evaluate(() => window.pedidos), ['https://www.googleapis.com/auth/calendar.app.created']);
  assert.deepEqual(nomes(), ['Conversa: Bruno Exemplo', 'Nova análise: Ana Exemplo']); assert.doesNotMatch(JSON.stringify([...g.ev.values()]), /Segredo/);
  // as sugestões do cronograma vão junto, no mesmo dia e hora da tela
  const tela = () => g.locator('#cl-c .dd').evaluateAll(l => l.flatMap(c => { const [d, m] = c.innerText.match(/(\d\d)\/(\d\d)/).slice(1); return [...c.querySelectorAll('button')].filter(b => /sugestão/.test(b.innerText)).map(b => `${m}-${d}T${b.innerText.match(/\d\d:\d\d/)[0]}`); }).sort());
  assert.ok(sug().length > 0); assert.deepEqual(dias(), await tela()); const total = sug().length;
  assert.match(await g.innerText('#cl-g'), /Agenda atualizada às/); assert.equal(await g.locator('#cl-g a').count(), 0);
  for (const x of g.ev.keys()) assert.match(x, /^[0-9a-v]{5,1024}$/);
  assert.deepEqual(await g.evaluate(() => D['assinaturas/' + window.QUEM].ag), { id: 'agenda1', eq: '' });
  const n = g.ped.length; await g.click('[data-ag="ag-at"]'); await g.waitForTimeout(300); assert.equal(g.ped.length, n + 1, 'sem mudança, só lê');
  // muda o dia: sai o antigo, entra o novo. Trocar a equipe da tela não apaga nada
  await g.locator('#cl-c .dd button', { hasText: 'Bruno' }).click(); await g.fill('#k-d', '2031-03-20'); await g.click('#k-sv'); await g.waitForTimeout(1800);
  assert.deepEqual(nomes(), ['Conversa: Bruno Exemplo', 'Nova análise: Ana Exemplo']); assert.equal([...g.ev.values()].find(x => /Bruno/.test(x.summary)).start.dateTime.slice(0, 10), '2031-03-20');
  await g.selectOption('#cl-e', 'b'); await g.waitForTimeout(150); await g.click('[data-ag="ag-at"]'); await g.waitForTimeout(300); assert.equal(nomes().length, 2); assert.equal(sug().length, total);
  await g.selectOption('#cl-e', ''); await g.waitForTimeout(150);
  // combinado encerrado tira a nova análise; agenda apagada no Google é criada de novo
  await g.vai('claudia/reg'); await g.locator('[data-fe]').first().click(); await g.waitForTimeout(1800); assert.deepEqual(nomes(), ['Conversa: Bruno Exemplo']);
  await g.vai('claudia/crono'); g.some = true; g.ev.clear(); await g.click('[data-ag="ag-at"]'); await g.waitForTimeout(500); assert.equal(g.cria, 2); assert.equal(nomes().length, 1); assert.deepEqual(dias(), await tela());
  // mudou o número de conversas por dia: as sugestões mudam de dia, sem repetir.
  const antes = dias(); await g.selectOption('#cl-n', '1'); await g.waitForTimeout(1900); assert.notDeepEqual(dias(), antes); assert.deepEqual(dias(), await tela()); assert.equal(new Set(sug()).size, sug().length);
  // sugestão marcada deixa de ser sugestão
  await g.locator('#cl-c .dd button', { hasText: 'sugestão' }).first().click(); const um = (await g.evaluate(() => [...document.querySelectorAll('#cl-c .dd button')].find(b => /sugestão/.test(b.innerText)).innerText)).match(/\d\d:\d\d\s+(\S+)/)[1]; await g.click('#k-sv'); await g.waitForTimeout(1900);
  assert.ok(nomes().some(x => x.startsWith('Conversa: ' + um))); assert.ok(!sug().some(x => x.includes(': ' + um + ' '))); const fim = g.ev.size;
  g.cai = 401; await g.click('[data-ag="ag-at"]'); await g.waitForTimeout(400); assert.match(await g.innerText('#cl-g'), /autorização venceu/); g.cai = 0;
  await g.click('[data-ag="ag-des"]'); await g.waitForTimeout(300); assert.match(await g.innerText('#cl-g'), /Desconectado/); assert.equal(g.ev.size, fim);
  assert.deepEqual(g.erros, []); await g.fim();
  const h = await abre({ quem: GESTOR }); await liga(h); await h.vai('claudia/crono'); await h.selectOption('#cl-e', ''); await h.waitForTimeout(150); assert.equal(await h.locator('[data-ag]').count(), 0); await h.fim();
});

// arquivos inventados, no formato dos que o sistema de OS baixa
const abertas = l => '<table><tr><th>protocolo_novo</th><th>responsavel</th><th>em_play</th><th>tipo_solicitacao</th></tr>' + l.map(([n, r, p]) => `<tr><td>${n}</td><td>${r}</td><td>${p}</td><td>REPARO</td></tr>`).join('') + '</table>';
const encerradas = l => ['Protocolo', 'Status', 'Tipo Solicitação', 'Atendente', 'Dt Conclusão'].map(x => `"${x}"`).join(';') + '\n' + l.map(([n, r, d]) => `"${n}";"Encerrado";"REPARO";"${r}";"${d}"`).join('\n');
const escala = l => {
  const cel = (c, v) => typeof v === 'number' ? `<c r="${c}"><v>${v}</v></c>` : `<c r="${c}" t="inlineStr"><is><t>${v}</t></is></c>`, col = k => (k > 25 ? String.fromCharCode(64 + Math.floor(k / 26)) : '') + String.fromCharCode(65 + k % 26);
  const d0 = Math.round((Date.UTC(2031, 2, 1) - Date.UTC(1899, 11, 30)) / 864e5), lin = [['COLABORADOR', ...Array.from({ length: 31 }, (_, i) => d0 + i)], ...l.map(n => [n, ...Array.from({ length: 31 }, (_, i) => i === 17 ? 'F' : 'T')])];
  const arq = { 'xl/workbook.xml': '<workbook xmlns:r="r"><sheet name="x" r:id="r1"/></workbook>', 'xl/_rels/workbook.xml.rels': '<R><Relationship Id="r1" Target="s.xml"/></R>', 'xl/s.xml': `<w>${lin.map((r, i) => `<row>${r.map((v, k) => cel(col(k) + (i + 1), v)).join('')}</row>`).join('')}</w>` };
  const loc = [], cen = []; let p = 0;
  for (const [n, t] of Object.entries(arq)) { const nb = Buffer.from(n), tb = Buffer.from(t), h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(nb.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(tb.length, 20); c.writeUInt32LE(tb.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(p, 42); loc.push(h, nb, tb); cen.push(c, nb); p += 30 + nb.length + tb.length; }
  const f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(3, 8); f.writeUInt16LE(3, 10); f.writeUInt32LE(p, 16); return Buffer.concat([...loc, ...cen, f]);
};
const solta = async (g, name, b, em) => { await g.vai('dados'); await g.setInputFiles('#u-f', { name, mimeType: 'application/octet-stream', buffer: Buffer.from(b) }); await g.waitForTimeout(300); if (em) await g.locator('#u-l [data-em]').fill(em); const v = await g.innerText('#u-l'); const s = g.locator('#u-l [data-sv]'); if (await s.count()) { await s.click(); await g.waitForTimeout(500); } const f = await g.innerText('#u-l'); await g.locator('#u-l [data-tira]').click(); return [v, f]; };
const banco = g => g.evaluate(() => JSON.parse(JSON.stringify(D)));

test('o gestor importa as bases só da própria equipe, sem mexer nas outras', async () => {
  const D0 = { ...dados(), 'atividades/t11': { equipe: 'b', lista: [{ n: '900', t: 'Reparo', play: false }] }, 'escalas/2031-03__b': { mes: '2031-03', equipe: 'b', t: { t11: { '01': 'T' } } } };
  D0['config/geral'].os = { em: '2031-03-17T11:00:00.000Z', tecnicos: 9, iniciadas: 1 };
  const g = await abre({ quem: GESTOR, D: D0 }), a0 = await banco(g);
  // a tela tem só a importação
  await g.vai('dados/bk'); assert.ok(await g.locator('#solta').isVisible()); assert.ok(await g.locator('#b-ok').isHidden()); assert.ok(await g.locator('#i-d').isHidden());
  assert.ok(await g.locator('[data-sub=dados] [data-v=bk]').isHidden()); assert.ok(await g.locator('[data-sub=dados] [data-v=hi]').isHidden()); assert.ok(await g.locator('#aba-cadastro').isHidden());
  assert.match(await g.innerText('#solta'), /só os técnicos da sua equipe/);
  let [v, f] = await solta(g, 'os.xls', abertas([['1', 'ANA EXEMPLO', 'sim'], ['2', 'Ana Exemplo', 'nao'], ['3', 'Leo Exemplo', 'sim']]), '2031-03-18T09:10');
  assert.match(v, /1 OS de fora da sua equipe não entra/); assert.doesNotMatch(v, /Leo/); assert.match(f, /Atividades de 1 técnico/);
  [v, f] = await solta(g, 'enc.csv', encerradas([['7', 'Bruno Exemplo', '17/03/2031 10:00'], ['8', 'Leo Exemplo', '17/03/2031 11:00']])); assert.match(f, /1 OS encerrada/);
  [v, f] = await solta(g, 'escala.xlsx', escala([...'Ana,Bruno,Carla,Davi,Elisa,Fabio,Leo'.split(',').map(n => n + ' Exemplo')])); assert.match(f, /Escala de Março de 2031 salva para 6 técnicos/);
  const d = await banco(g);
  assert.equal(d['atividades/t0'].lista.length, 2); assert.equal(d['analises/enc_2031-03_t1'].equipe, 'a'); assert.equal(Object.keys(d['escalas/2031-03__a'].t).length, 6); assert.equal(d['bases/a'].os.em, '2031-03-18T12:10:00.000Z'); assert.match(d['bases/a'].enc.ate, /^2031-03-17/);
  for (const k of ['atividades/t11', 'escalas/2031-03__b', 'config/geral', 'analises/teste-t0', 'analises/teste-t11']) assert.deepEqual(d[k], a0[k], k);
  assert.equal(d['analises/enc_2031-03_t11'], undefined); assert.equal(d['bases/b'], undefined); assert.deepEqual(await g.evaluate(() => window.NEGOU), []);
  assert.match(await g.innerText('#bases'), /18\/03, 09:10/); await g.vai('os'); assert.match(await g.innerText('#o-q'), /18\/03, 09:10/);
  // backup e dados prontos continuam só com quem vê tudo
  [v] = await solta(g, 'x.json', '{"analises/teste-t0":{"titulo":"x"}}'); assert.match(v, /acesso a todas as equipes/);
  assert.deepEqual(g.erros, []); await g.fim();
});

test('quem vê tudo importa para todas as equipes e o painel mostra quando as horas são diferentes', async () => {
  const D0 = { ...dados(), 'bases/a': { equipe: 'a', os: { em: '2031-03-18T10:00:00.000Z' } }, 'atividades/t0': { equipe: 'a', lista: [] } }; D0['config/geral'].os = { em: '2031-03-18T12:00:00.000Z', tecnicos: 9, iniciadas: 1 };
  const g = await abre({ D: D0 });
  await g.vai('os'); assert.match(await g.innerText('#o-q'), /Equipe Azul: 18\/03, 07:00; Equipe Verde: 18\/03, 09:00/);
  await g.selectOption('#o-e', 'b'); await g.waitForTimeout(150); assert.match(await g.innerText('#o-q'), /^Base de 18\/03, 09:00/);
  const [v, f] = await solta(g, 'os.xls', abertas([['1', 'Ana Exemplo', 'sim'], ['3', 'Leo Exemplo', 'sim'], ['4', 'Fora Do Painel', 'nao']]), '2031-03-18T09:20'); assert.match(v, /Ficam de fora: Fora Do Painel \(1\)/); assert.match(f, /Atividades de 2 técnicos/);
  const d = await banco(g); assert.equal(d['bases/a'].os.em, d['bases/b'].os.em); assert.equal(d['config/geral'].os.em, d['bases/a'].os.em); assert.equal(d['atividades/t11'].equipe, 'b');
  assert.match(await g.innerText('#bases'), /18\/03, 09:20, 2 técnicos, 2 iniciadas/); assert.deepEqual(g.erros, []); await g.fim();
});

test('sugestão de saída: conta só o que faltou sair antes, com o trajeto no tempo normal', async () => {
  const D = dados(), poe = (id, L, base) => { const a = D['analises/teste-' + id], l = a.linhas; if (base) a.base = base; L.forEach(([o, ch], i) => { const q = l[l.length - 1 - i].split('|'); q[1] = q[9] = o; q[7] = ch; q[10] = 9; q[11] = 20; q[12] = 24; l[l.length - 1 - i] = q.join('|'); }); };
  const bom = Array(10).fill(['07:30', '07:50']);
  poe('t0', [['07:52', '08:12'], ['07:55', '08:15'], ['07:50', '08:10'], ['07:35', '08:50'], ...bom.slice(4)]); // 3 dias tarde (12, 15 e 10 min) e 1 com demora no caminho
  poe('t1', bom); poe('t2', [['07:55', '08:15'], ['07:55', '08:15'], ...bom.slice(2)]); // nada a sugerir com 0 ou 2 atrasos
  poe('t3', [['08:08', ''], ['08:12', ''], ['08:05', ''], ...bom.slice(3)], 'empresa');
  poe('t4', [['07:35', '08:50'], ['07:35', '08:50'], ['07:35', '08:50'], ...bom.slice(3)]); // só demora no caminho: sair antes não é o ajuste
  poe('t5', [['09:15', '09:35'], ['09:15', '09:35'], ['09:15', '09:35'], ...bom.slice(3)]); // mais de 1 hora não vira horário de saída
  const g = await abre({ D }); await g.vai('analises/at'); const l = await g.innerText('.sugt');
  assert.match(l, /Fabio Exemplo\s+09:15\s+Rever a primeira OS\s+Mais de 1h/);
  assert.match(l, /Ana Exemplo\s+07:52\s+07:35\s+15 min\s+3 de 4 atrasos/); assert.match(l, /Davi Exemplo\s+08:08\s+07:50\s+15 min\s+3 de 3/); for (const n of ['Bruno', 'Carla', 'Elisa']) assert.doesNotMatch(l, new RegExp(n));
  await g.locator('.sugt [data-at=t0]').click(); await g.waitForTimeout(200); const f = await g.innerText('.sga');
  assert.match(f, /Sair 15 min mais cedo/); assert.match(f, /Em mais 1 dia ele saiu a tempo e a demora foi no caminho/); assert.deepEqual(g.erros, []); await g.fim();
});

test('o repositório não guarda telefone nem e-mail real', () => {
  for (const f of ['../index.html', '../README.md', '../AGENTS.md', '../DESIGN.md', '../firestore.rules', 'dados.js']) {
    const t = readFileSync(aqui(f), 'utf8');
    assert.doesNotMatch(t, /[\w.]+@(gmail|hotmail|outlook|yahoo|icloud)\.[a-z]+/i, f);
    assert.doesNotMatch(t, /\b85\s?9\d{4}-?\d{4}\b(?<!0000-?0000)/, f);
  }
});

test('Sincronizar GPS: só aparece com a chave, grava quem pediu, chama o robô e respeita 5 minutos', async () => {
  let g = await abre({ quem: GESTOR }); assert.ok(await g.locator('#sinc').isHidden()); await g.fim();
  g = await abre(); await g.vai('cadastro/ace'); await g.fill('#rob-c', 'curta'); await g.click('#f-rob button'); assert.match(await g.innerText('#rob-m'), /chave inteira/);
  await g.fill('#rob-c', 'chave_inventada_para_teste_123'); await g.click('#f-rob button'); await g.waitForTimeout(200); await g.vai('rota'); assert.ok(await g.locator('#sinc').isVisible()); await g.fim();
  const D = dados(); D['robo/botao'] = { chave: 'chave_inventada_para_teste_123' };
  for (const [status, texto] of [[204, /Atualizando o GPS\. Pedido de Gestor Exemplo às 09:30/], [401, /chave do botão venceu/]]) {
    g = await abre({ quem: GESTOR, D: JSON.parse(JSON.stringify(D)) }); const pediu = [];
    await g.context().route('https://api.github.com/**', r => { if (r.request().method() === 'POST') pediu.push([r.request().url(), r.request().headers().authorization]); r.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }); });
    await g.click('#sinc'); await g.waitForTimeout(400);
    assert.equal(pediu.length, 1); assert.match(pediu[0][0], /rota-robo\/actions\/workflows\/gps\.yml\/dispatches$/);
    assert.match(await g.innerText('#sinc-t'), texto); assert.ok(await g.locator('#sinc').isDisabled());
    assert.equal(await g.evaluate(() => D['robo/pedido'].quem), GESTOR); assert.deepEqual(g.erros, []);
    if (status === 204) { await g.evaluate(() => { D['robo/gps'] = { estado: 'ok', por: 'Gestor Exemplo', fim: { toDate: () => new Date(Date.now() + 1e3) } }; }); await g.evaluate(() => firebase.firestore().batch().commit()); await g.waitForTimeout(200); assert.match(await g.innerText('#sinc-t'), /GPS sincronizado às 09:30, pedido de Gestor Exemplo/); assert.match(await g.innerText('#sinc'), /Sincronizar em 5 min/); }
    await g.fim();
  }
});
