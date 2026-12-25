# Rota da equipe

Painel para conferir quem já saiu de casa e a situação de cada técnico ao longo do dia.

## O que tem

- `index.html`: o painel completo (tela, estilo e código).

## Telas

- **Rota do dia**: situação de cada técnico, dividida por equipe, com cópia para WhatsApp e tratativa.
- **Cadastro**: equipes, técnicos por nome e placa, cadastro em massa e mudança de equipe em lote.
- **Análises**: análises de rastreamento por período.

## Onde os dados ficam

Este repositório guarda **só o código**. Nomes, placas e posições não devem ser colocados aqui.

O painel lê e grava num banco de dados do Claude (`claude.use("db")`), que só existe quando ele é aberto no Claude. Aberto direto do GitHub ou pelo GitHub Pages, ele não mostra dados.

| Coleção | Conteúdo |
|---|---|
| `equipes` | Um documento por equipe: `nome` |
| `tecnicos` | Um documento por técnico: `nome`, `placa`, `equipe` |
| `rodadas` | Uma conferência por documento: `id\|situação\|local\|hora da posição\|observação` |
| `tratativas` | Cobrado, Justificado, Folga ou Resolvido, com anotação |
| `analises` | Análises por período |

Situações: `C` em casa, `N` não saiu (residência não cadastrada), `P` parado na rua, `R` rodando, `G` na empresa, `Q` a confirmar, `X` sem carro na ZUQ.

## Para usar fora do Claude

É preciso trocar o banco por um servidor próprio com login, como o Apps Script com planilha usado no Curujito.
