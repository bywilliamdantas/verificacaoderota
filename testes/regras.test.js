// Confere firestore.rules no simulador oficial do Firebase: npm run regras
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds as pode, assertFails as nega } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { DONO, GESTOR, FORA } from './dados.js';
const GERAL = 'geral@exemplo.test';
let amb;
before(async () => { amb = await initializeTestEnvironment({ projectId: 'demo-rota', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').replace('EMAIL_DO_RESPONSAVEL', DONO) } }); });
after(() => amb.cleanup());
const T = 'tratativas/';
beforeEach(async () => {
  await amb.clearFirestore();
  await amb.withSecurityRulesDisabled(async c => {
    const b = c.firestore(), poe = (p, v) => setDoc(doc(b, p), v), x = { id: 't0', dia: '2031-03-18', equipe: 'a' };
    await poe('acessos/' + GESTOR, { equipes: ['a'] }); await poe('acessos/' + GERAL, {});
    await poe('tecnicos/t0', { nome: 'Ana Exemplo', equipe: 'a' }); await poe('tecnicos/t9', { nome: 'Leo Exemplo', equipe: 'b' });
    await poe(T + '2031-03-18_t0', { ...x, status: 'Cobrado' }); await poe(T + 'aus_t0_2031-03-18', { ...x, tipo: 'Folga' });
    await poe(T + 'conv_t0_2031-03-10', { ...x, conversa: true, feita: true }); await poe(T + 'conv_t0_2031-03-19', { ...x, conversa: true, feita: false });
    await poe(T + '2031-03-18_t9', { ...x, id: 't9', equipe: 'b', status: 'Cobrado' });
  });
});
const como = m => amb.authenticatedContext(m, { email: m, email_verified: true }).firestore(), em = (b, p) => doc(b, p);

test('o responsável apaga qualquer tratativa', async () => { const b = como(DONO); await pode(deleteDoc(em(b, T + '2031-03-18_t0'))); await pode(deleteDoc(em(b, T + 'conv_t0_2031-03-10'))); });
for (const m of [GESTOR, GERAL]) test(`${m} não apaga tratativa nem conversa feita`, async () => {
  const b = como(m);
  await nega(deleteDoc(em(b, T + '2031-03-18_t0'))); await nega(deleteDoc(em(b, T + 'conv_t0_2031-03-10')));
  await nega(updateDoc(em(b, T + 'conv_t0_2031-03-10'), { feita: false }));
  await pode(updateDoc(em(b, T + 'conv_t0_2031-03-10'), { fecho: 'sim' }));
  await pode(deleteDoc(em(b, T + 'aus_t0_2031-03-18'))); await pode(deleteDoc(em(b, T + 'conv_t0_2031-03-19')));
});
test('o gestor fica dentro da própria equipe', async () => {
  const b = como(GESTOR);
  await pode(getDoc(em(b, 'tecnicos/t0'))); await nega(getDoc(em(b, 'tecnicos/t9')));
  await pode(updateDoc(em(b, T + '2031-03-18_t0'), { status: 'Resolvido' })); await nega(updateDoc(em(b, T + '2031-03-18_t9'), { status: 'Resolvido' }));
  await pode(setDoc(em(b, T + '2031-03-17_t0'), { id: 't0', dia: '2031-03-17', equipe: 'a', status: 'Cobrado' }));
  await nega(setDoc(em(b, T + '2031-03-17_t9'), { id: 't9', dia: '2031-03-17', equipe: 'a', status: 'Cobrado' }));
  await nega(setDoc(em(b, 'config/geral'), { limite: '09:00' })); await nega(setDoc(em(b, 'acessos/' + GESTOR), {}));
});
test('sem acesso, sem login ou com e-mail não confirmado não lê nada', async () => {
  await nega(getDoc(em(como(FORA), 'tecnicos/t0'))); await nega(getDoc(em(amb.unauthenticatedContext().firestore(), 'tecnicos/t0')));
  await nega(getDoc(em(amb.authenticatedContext('x', { email: DONO, email_verified: false }).firestore(), 'tecnicos/t0')));
});
test('documento assinado: a equipe envia e lê, ninguém muda e só o responsável apaga', async () => {
  const b = como(GESTOR), d = { id: 't0', equipe: 'a', dados: 'QQ==' };
  await pode(setDoc(em(b, 'documentos/x_0'), d)); await pode(getDoc(em(b, 'documentos/x_0')));
  await nega(updateDoc(em(b, 'documentos/x_0'), { dados: 'Qg==' })); await nega(deleteDoc(em(b, 'documentos/x_0')));
  await nega(setDoc(em(b, 'documentos/y_0'), { ...d, id: 't9' }));
  await pode(setDoc(em(como(GERAL), 'documentos/z_0'), { id: 't9', equipe: 'b', dados: 'QQ==' })); await nega(getDoc(em(b, 'documentos/z_0')));
  await nega(getDoc(em(como(FORA), 'documentos/x_0'))); await pode(deleteDoc(em(como(DONO), 'documentos/x_0')));
});
test('a assinatura de e-mail é só de quem importou', async () => {
  await pode(setDoc(em(como(GESTOR), 'assinaturas/' + GESTOR), { img: 'x' })); await pode(getDoc(em(como(GESTOR), 'assinaturas/' + GESTOR)));
  for (const m of [DONO, GERAL]) { await nega(getDoc(em(como(m), 'assinaturas/' + GESTOR))); await nega(setDoc(em(como(m), 'assinaturas/' + GESTOR), { img: 'y' })); }
  await nega(setDoc(em(como(FORA), 'assinaturas/' + FORA), { img: 'x' }));
});
test('o gestor importa OS abertas, encerradas e escala só da própria equipe', async () => {
  const b = como(GESTOR), enc = { tipo: 'enc', mes: '2031-03', tecnico: 't0', equipe: 'a', dias: {} };
  await amb.withSecurityRulesDisabled(async c => { const f = c.firestore(); await setDoc(doc(f, 'atividades/t9'), { equipe: 'b', lista: [] }); await setDoc(doc(f, 'escalas/2031-03__b'), { mes: '2031-03', equipe: 'b', t: {} }); await setDoc(doc(f, 'analises/leitura'), { tecnico: 't0', equipe: 'a' }); });
  await pode(setDoc(em(b, 'atividades/t0'), { equipe: 'a', lista: [] })); await pode(setDoc(em(b, 'atividades/t0'), { equipe: 'a', lista: [1] })); await pode(deleteDoc(em(b, 'atividades/t0')));
  await nega(setDoc(em(b, 'atividades/t9'), { equipe: 'a', lista: [] })); await nega(setDoc(em(b, 'atividades/t9'), { equipe: 'b', lista: [] })); await nega(deleteDoc(em(b, 'atividades/t9')));
  await pode(setDoc(em(b, 'escalas/2031-03__a'), { mes: '2031-03', equipe: 'a', t: {} })); await nega(setDoc(em(b, 'escalas/2031-03__b'), { mes: '2031-03', equipe: 'a', t: {} })); await nega(deleteDoc(em(b, 'escalas/2031-03__b')));
  await pode(setDoc(em(b, 'analises/enc_2031-03_t0'), enc)); await nega(setDoc(em(b, 'analises/enc_2031-03_t9'), { ...enc, tecnico: 't9' })); await nega(setDoc(em(b, 'analises/leitura'), enc)); await nega(deleteDoc(em(b, 'analises/leitura')));
  await pode(setDoc(em(b, 'bases/a'), { equipe: 'a', os: {} })); await pode(getDoc(em(b, 'bases/a'))); await nega(setDoc(em(b, 'bases/b'), { equipe: 'b', os: {} })); await nega(setDoc(em(b, 'bases/b'), { equipe: 'a', os: {} }));
  await nega(setDoc(em(b, 'rodadas/x'), { equipe: 'a' })); await nega(setDoc(em(b, 'tecnicos/t0'), { equipe: 'a' }));
  await nega(setDoc(em(como(FORA), 'bases/a'), { equipe: 'a' })); await pode(setDoc(em(como(DONO), 'bases/sem'), { equipe: '', os: {} })); await pode(setDoc(em(como(GERAL), 'atividades/t9'), { equipe: 'b', lista: [] }));
});
test('o gestor grava a importação em lotes de 8 técnicos', async () => {
  const b = como(GESTOR), l = [...Array(8).keys()].map(i => 'k' + i);
  await amb.withSecurityRulesDisabled(async c => { for (const i of l) await setDoc(doc(c.firestore(), 'tecnicos/' + i), { equipe: 'a' }); });
  const w = writeBatch(b); for (const i of l) w.set(em(b, 'atividades/' + i), { equipe: 'a', lista: [] }); w.set(em(b, 'historico/h'), { quem: GESTOR, em: serverTimestamp(), acao: 'x', alvo: '' }); await pode(w.commit());
});
test('robô do GPS: qualquer autorizado pede, com 5 minutos de intervalo, e ninguém lê os locais nem finge o andamento', async () => {
  const b = como(GESTOR), p = { quem: GESTOR, nome: 'Gestor', em: serverTimestamp() }, velho = m => amb.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'robo/pedido'), { quem: DONO, nome: '', em: new Date(Date.now() - m * 6e4) }));
  await pode(setDoc(em(b, 'robo/pedido'), p)); await nega(setDoc(em(como(DONO), 'robo/pedido'), { ...p, quem: DONO }));
  await velho(4); await nega(setDoc(em(b, 'robo/pedido'), p)); await velho(6); await nega(setDoc(em(b, 'robo/pedido'), { ...p, quem: DONO })); await nega(setDoc(em(b, 'robo/pedido'), { ...p, em: new Date(0) })); await nega(setDoc(em(b, 'robo/pedido'), { ...p, mais: 1 }));
  await nega(setDoc(em(como(FORA), 'robo/pedido'), { ...p, quem: FORA })); await pode(setDoc(em(b, 'robo/pedido'), p)); await nega(deleteDoc(em(b, 'robo/pedido')));
  await pode(setDoc(em(como(DONO), 'robo/botao'), { chave: 'x' })); await pode(setDoc(em(como(DONO), 'robo/locais'), { x: 1 }));
  for (const k of ['botao', 'gps', 'pedido']) { await pode(getDoc(em(b, 'robo/' + k))); await nega(getDoc(em(como(FORA), 'robo/' + k))); }
  for (const k of ['locais', 'estado']) for (const q of [GESTOR, GERAL, DONO]) await nega(getDoc(em(como(q), 'robo/' + k)));
  for (const q of [GESTOR, GERAL]) for (const k of ['botao', 'locais', 'gps', 'estado']) await nega(setDoc(em(como(q), 'robo/' + k), { x: 1 }));
  await nega(setDoc(em(como(DONO), 'robo/gps'), { estado: 'ok' }));
});
