# Rota da equipe

Painel para conferir quem já saiu de casa e a situação de cada técnico ao longo do dia.

## Telas

- **Hoje**: situação de cada técnico por equipe, alertas, OS iniciada, folga, atestado, tratativa e cópia para WhatsApp.
- **Atividades**: OS iniciadas, abertas e atrasadas de cada técnico.
- **Análises**: comparação das equipes, ficha por técnico com calendário e mapa, pontos de atenção, evolução, resumo da semana e PDF.
- **Equipes**: técnicos, cadastro em massa, horário limite e acessos.
- **Arquivos**: importação da escala do mês (.xlsx), da base de OS abertas (.xls) e das OS encerradas (.csv), backup e histórico. Quem é de uma equipe só importa as bases dela, sem backup nem histórico.

## Arquivos

- `index.html`: o painel completo.
- `firebase-config.js`: configuração pública do Firebase (não é senha).
- `firestore.rules`: modelo das regras de acesso, publicadas no console do Firebase.
- `AGENTS.md` e `DESIGN.md`: regras do projeto e padrão visual, para quem for mexer no código.
- `testes/`: testes automáticos com dados inventados. Rodam sozinhos a cada proposta de mudança.

## Dados e acesso

Este repositório guarda **só o código**. Nomes, placas, posições e e-mails ficam no Firestore e não devem ser colocados aqui.

O login é pela conta Google. Só entram o responsável definido nas regras e os e-mails liberados em **Equipes > Acessos**.

| Coleção | Conteúdo |
|---|---|
| `equipes` | `nome` |
| `tecnicos` | `nome`, `placa`, `equipe` |
| `rodadas` | Uma conferência por documento, com linhas `id\|situação\|local\|hora da posição\|observação` |
| `analises/enc_{mês}_{id}` | OS encerradas por dia: hora da baixa, situação, serviço, resultado, bairro e protocolo. Sem dados do cliente |
| `tratativas` | Cobrado, Justificado, Folga ou Resolvido, com anotação |
| `analises` | Análises por período |
| `escalas` | Escala de um mês por equipe |
| `atividades` | OS abertas por técnico, sem dados de contato do cliente |
| `config` | Horário limite e momento da última base de OS |
| `historico` | Quem alterou o quê |
| `acessos` | E-mails liberados e o nome que aparece para cada um |

Início do expediente: no horário de cada técnico o carro já deve ter chegado na OS ou na empresa. Em casa, saindo ou a caminho é atraso. O dia começa na primeira vez em que o carro liga e anda, mesmo sem sair do endereço. Se o carro dorme na empresa, vale a hora em que ele liga. Quem tem o primeiro local longe de casa ganha uma margem (km e minutos em `config/geral`) e, passando dela, conta como distância se saiu antes do início e o trajeto levou o tempo normal. O campo `margem` do técnico (minutos) passa na frente da margem geral, em qualquer distância. Sábado, domingo e feriado: 08:00 às 17:24 para todos.

Formatos usados na importação:

- Linha de `rodadas`: `id ou placa|situação|local|hora da posição|observação|latitude|longitude`.
- Linha de `analises`: `dd/mm|saiu|voltou|casa manhã|casa almoço|casa tarde|km|chegada|tipo|carro ligou|km em linha reta até o primeiro local|minutos esperados|minutos no limite do normal`, com tipo `G` empresa, `D` OS dele ou `P` primeira parada.
- Parada: `início|fim|local|C, G ou P|latitude|longitude|D, O ou N|tipo da OS`.

Situações: `C` em casa, `N` não saiu (residência não cadastrada), `P` parado na rua, `R` rodando, `G` na empresa, `H` já voltou, `Q` a confirmar, `X` sem carro na ZUQ.

## Regras com data, abono e aplicativo

- `config/geral.regras` e `tecnicos/{id}.regras` guardam as versões antigas de início padrão, margem e expediente, cada uma com `ate` (último dia em que valeu). Os campos fora da lista são a regra atual. `config/geral.ant` guarda a última mudança, para o botão Desfazer.
- `tratativas/{dia}_{id}` tem `motivo` e `abonado`. Atraso abonado sai das contas.
- Linha de conferência: `id ou placa|situação|local|hora da posição|obs|lat|lng|hora em que o carro ligou`. As três últimas são opcionais.
- Um carro parado entre 200 e 500 m de casa, sem ter sido visto longe no dia, aparece como "A confirmar". Depende de `casa.la` e `casa.lo`.
- Fim do dia: "Em casa antes do fim" compara a volta para casa com o fim do expediente; "Passou do horário" usa a saída do último local. Carro que dorme na empresa não mostra saída antecipada.
- `telefone` do técnico só serve para abrir a conversa no WhatsApp com o texto pronto.
- `manifest.webmanifest` e `sw.js` permitem instalar o painel. O `sw.js` guarda apenas os arquivos do site, nunca os dados.

## Claudia

Assistente que lê os últimos 10 dias de trabalho de cada técnico e sugere com quem conversar, quando e como. As sugestões do dia a dia são calculadas no próprio painel.

- `tratativas/conv_{id}_{dia}` com `conversa: true`: conversa marcada ou feita (`feita`, `motivo`, `explicou`, `combinado`, `revisar`, `fecho`).
- `tratativas/clau_{id ou placa}` com `plano: true`: leitura escrita por IA (`leitura`, `abertura`, `perguntas`, `combinado`, `cuidado`, `dia`), importada pela tela Arquivos. O painel é público e não guarda chave de IA.
- Impressão: roteiro (uso do supervisor) e pauta para o técnico, em uma folha, com resumo da análise, combinado e assinaturas. A pauta não leva a leitura, os cuidados nem o preparo.
- Relatório: e-mail pronto em três tipos, Horários e permanência em casa (com as ações registradas), Produção (com meta por dia) e Feedback (uma conversa feita, com combinado e nova análise). Termina com a imagem de `assinaturas/{email}`, que só a própria pessoa lê, ou com o nome.
- Google Agenda, no Cronograma: um link por conversa marcada ou nova análise, e um arquivo `.ics` com todas. Leva só nome, dia e hora. Com `window.AGENDA_ID` (ID público do cliente OAuth) em `firebase-config.js`, o dono do painel pode conectar a conta dele: o painel cria a agenda "Conversas da equipe" e a mantém igual ao cronograma enquanto estiver aberto. O caminho é só de ida, do painel para o Google. A permissão pedida é a `calendar.app.created`, que não vê as outras agendas. O token fica só na memória; em `assinaturas/{email}.ag` fica o ID da agenda e a equipe. O projeto do Google é separado do Firebase.
- Documento assinado: PDF de até 5 MB ou foto, até 5 por conversa. A conversa guarda só nome, tipo e tamanho em `docs`; o conteúdo fica em `documentos/{id}_{parte}` e só é lido ao abrir. Não entra no backup.
- O e-mail nunca leva o motivo nem o que o técnico explicou.
- Quem mora a 10 km ou mais do primeiro local, saiu antes do início e fez o trajeto no tempo normal é tratado como distância, mesmo se a margem do painel for mais dura.

## Avisos e comparações

- Hoje avisa quando a posição tem 1 hora ou mais, quando falta a conferência do dia e, só para o responsável, quando o último backup (`config/geral.bk`) tem 7 dias ou mais.
- "Comece por aqui" mostra até 3 casos sem tratativa da última conferência de hoje. A ordem é: não saiu, chegou atrasado, já voltou para casa, a confirmar, sem posição, parado e sem OS. O histórico dos últimos 10 dias desempata.
- "Normal por técnico" é o valor do meio das OS concluídas por dia, entre quem tem 5 dias ou mais de base. "Abaixo do normal" é 20% ou mais abaixo dele.
- "As conversas funcionaram?" compara até 10 dias antes e 10 depois da última conversa, pelo assunto dela, com no mínimo 3 dias de cada lado. Só chama de melhora ou piora uma mudança de 20 pontos ou mais.
- Só o responsável apaga tratativa e conversa feita.
- App Check (opcional): com `window.APPCHECK = "chave do site"` em `firebase-config.js`, o painel se identifica ao Firebase. Ative a exigência no console só depois de ver os acessos verificados.
