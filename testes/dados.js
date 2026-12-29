// Dados inventados, só para os testes. Nunca troque por dados reais: este repositório é público.
const p2 = n => String(n).padStart(2, '0');
const dia = n => { const d = new Date(AGORA); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
// "Agora" dos testes: uma terça-feira às 09:30.
export const AGORA = '2031-03-18T09:30:00-03:00';
export const HOJE = '2031-03-18';
export const DONO = 'responsavel@exemplo.test', GESTOR = 'gestor@exemplo.test', FORA = 'estranho@exemplo.test';
const NOMES = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fabio', 'Gabi', 'Hugo', 'Iris', 'Joel', 'Katia', 'Leo'];
export function dados(sufixo = '') {
  const D = {
    'equipes/a': { nome: 'Equipe Azul' + sufixo }, 'equipes/b': { nome: 'Equipe Verde' + sufixo },
    ['acessos/' + GESTOR]: { equipes: ['a'], nome: 'Gestor Exemplo' },
    'config/geral': { limite: '08:00', bk: '2031-03-01T12:00:00.000Z' },
  };
  const sit = ['C', 'C', 'R', 'P', 'D', 'G', 'R', 'P', 'H', 'R', 'D', 'P'], linhas = [];
  NOMES.forEach((n, i) => {
    const id = 't' + i, eq = i < 6 ? 'a' : 'b';
    D['tecnicos/' + id] = { nome: `${n} Exemplo${sufixo}`, placa: 'TST0A' + p2(i), equipe: eq, expediente: '08:00-17:24' };
    linhas.push(`${id}|${sit[i]}|Rua Inventada ${i}, Cidade Teste${sufixo}|09:05||-3.${70 + i}|-38.${50 + i}|${sit[i] === 'C' ? '' : '07:4' + (i % 10)}`);
    const l = [], dias = {};
    for (let k = 1; k <= 17; k++) {
      const d = dia(-k); if (!d.startsWith('2031-03')) break;
      const tarde = (i + k) % 3 === 0, s = tarde ? '08:4' + (k % 10) : '07:3' + (k % 10), c = tarde ? '09:10' : '07:5' + (k % 10);
      l.unshift(`${d.slice(8)}/${d.slice(5, 7)}|${s}|18:0${k % 10}||||9${k % 10}|${c}|D|${s}|8.${k % 10}|20|24`);
    }
    D['analises/teste-' + id] = { tecnico: id, equipe: eq, titulo: `Leitura de ${n}${sufixo}`, periodo: `${n} Exemplo, 01/03 a 17/03/2031`, base: 'casa', kpis: ['1 de 17|dias de teste'], linhas: l, notas: [], obs: [] };
  });
  D['rodadas/2031-03-18_0905'] = { ts: '2031-03-18T09:05', dia: HOJE, hora: '09:05', linhas };
  D['rodadas/2031-03-18_0720'] = { ts: '2031-03-18T07:20', dia: HOJE, hora: '07:20', linhas: linhas.map(l => l.replace(/\|[CHRPDG]\|/, '|C|')) };
  const conv = (id, d, x) => D[`tratativas/conv_${id}_${d}`] = { conversa: true, id, dia: d, hora: '17:00', tema: 'saida', equipe: D['tecnicos/' + id].equipe, motivo: '', explicou: 'Texto de teste' + sufixo, combinado: 'Sair mais cedo' + sufixo, ...x };
  conv('t0', '2031-03-10', { feita: true }); conv('t1', '2031-03-19', { feita: false });
  return D;
}
