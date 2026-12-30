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

test('o repositório não guarda telefone nem e-mail real', () => {
  for (const f of ['../index.html', '../README.md', '../AGENTS.md', '../DESIGN.md', '../firestore.rules', 'dados.js']) {
    const t = readFileSync(aqui(f), 'utf8');
    assert.doesNotMatch(t, /[\w.]+@(gmail|hotmail|outlook|yahoo|icloud)\.[a-z]+/i, f);
    assert.doesNotMatch(t, /\b85\s?9\d{4}-?\d{4}\b(?<!0000-?0000)/, f);
  }
});
