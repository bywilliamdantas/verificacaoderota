# Rota da equipe

Painel para conferir quem já saiu de casa e a situação de cada técnico ao longo do dia.

## Telas

- **Hoje**: situação de cada técnico por equipe, alertas, OS iniciada, folga, atestado, tratativa e cópia para WhatsApp.
- **Atividades**: OS iniciadas, abertas e atrasadas de cada técnico.
- **Análises**: comparação das equipes, ficha por técnico com calendário e mapa, pontos de atenção, evolução, resumo da semana e PDF.
- **Equipes**: técnicos, cadastro em massa, horário limite e acessos.
- **Arquivos**: importação da escala do mês (.xlsx) e da base de OS (.xls), backup e histórico.

## Arquivos

- `index.html`: o painel completo.
- `firebase-config.js`: configuração pública do Firebase (não é senha).
- `firestore.rules`: modelo das regras de acesso, publicadas no console do Firebase.

## Dados e acesso

Este repositório guarda **só o código**. Nomes, placas, posições e e-mails ficam no Firestore e não devem ser colocados aqui.

O login é pela conta Google. Só entram o responsável definido nas regras e os e-mails liberados em **Equipes > Acessos**.

| Coleção | Conteúdo |
|---|---|
| `equipes` | `nome` |
| `tecnicos` | `nome`, `placa`, `equipe` |
| `rodadas` | Uma conferência por documento, com linhas `id\|situação\|local\|hora da posição\|observação` |
| `tratativas` | Cobrado, Justificado, Folga ou Resolvido, com anotação |
| `analises` | Análises por período |
| `escalas` | Escala de um mês por equipe |
| `atividades` | OS abertas por técnico, sem dados de contato do cliente |
| `config` | Horário limite e momento da última base de OS |
| `historico` | Quem alterou o quê |
| `acessos` | E-mails liberados |

Início do expediente: no horário de cada técnico o carro já deve ter chegado na OS ou na empresa. Em casa, saindo ou a caminho é atraso. O dia começa na primeira vez em que o carro liga e anda, mesmo sem sair do endereço. Se o carro dorme na empresa, vale a hora em que ele liga. Quem tem o primeiro local longe de casa ganha uma margem (km e minutos em `config/geral`) e, passando dela, conta como distância se saiu antes do início e o trajeto levou o tempo normal. O campo `margem` do técnico (minutos) passa na frente da margem geral, em qualquer distância. Sábado, domingo e feriado: 08:00 às 17:24 para todos.

Formatos usados na importação:

- Linha de `rodadas`: `id ou placa|situação|local|hora da posição|observação|latitude|longitude`.
- Linha de `analises`: `dd/mm|saiu|voltou|casa manhã|casa almoço|casa tarde|km|chegada|tipo|carro ligou|km em linha reta até o primeiro local|minutos esperados|minutos no limite do normal`, com tipo `G` empresa, `D` OS dele ou `P` primeira parada.
- Parada: `início|fim|local|C, G ou P|latitude|longitude|D, O ou N|tipo da OS`.

Situações: `C` em casa, `N` não saiu (residência não cadastrada), `P` parado na rua, `R` rodando, `G` na empresa, `H` já voltou, `Q` a confirmar, `X` sem carro na ZUQ.
