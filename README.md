# Rota da equipe

Painel para conferir quem já saiu de casa e a situação de cada técnico ao longo do dia.

## Telas

- **Rota do dia**: situação de cada técnico, dividida por equipe, com cópia para WhatsApp e tratativa.
- **Cadastro**: equipes, técnicos por nome e placa, cadastro em massa, liberação de acesso e importação de conferências.
- **Análises**: análises de rastreamento por período.

## Arquivos

- `index.html`: o painel completo.
- `firebase-config.js`: configuração pública do Firebase (não é senha).
- `firestore.rules`: modelo das regras de acesso, publicadas no console do Firebase.

## Dados e acesso

Este repositório guarda **só o código**. Nomes, placas, posições e e-mails ficam no Firestore e não devem ser colocados aqui.

O login é pela conta Google. Só entram o responsável definido nas regras e os e-mails liberados em **Cadastro > Quem pode entrar**.

| Coleção | Conteúdo |
|---|---|
| `equipes` | `nome` |
| `tecnicos` | `nome`, `placa`, `equipe` |
| `rodadas` | Uma conferência por documento, com linhas `id\|situação\|local\|hora da posição\|observação` |
| `tratativas` | Cobrado, Justificado, Folga ou Resolvido, com anotação |
| `analises` | Análises por período |
| `acessos` | E-mails liberados |

Situações: `C` em casa, `N` não saiu (residência não cadastrada), `P` parado na rua, `R` rodando, `G` na empresa, `Q` a confirmar, `X` sem carro na ZUQ.
