# Regras do projeto

Para qualquer pessoa ou IA que for mexer no painel. Leia também [DESIGN.md](DESIGN.md) antes de mudar uma tela.

## O que nunca muda sem pedido do responsável

1. Faça só o que foi pedido. Não troque regras, margens, cadastros nem textos de outras telas no caminho.
2. **Este repositório é público.** Nada de nome, placa, endereço, telefone, e-mail, posição ou planilha da equipe em código, teste, comentário, imagem ou mensagem de commit. Exemplos usam só os dados inventados de `testes/dados.js`.
3. Não guarde dado de cliente (nome, telefone, endereço, descrição da OS), nem no banco.
4. Nunca coloque senha, chave de IA ou conta de serviço aqui. `firebase-config.js` é público por natureza: quem protege os dados é `firestore.rules`.
5. O banco é o Firestore. Não use planilha como banco.
6. O painel apoia uma conversa, não acusa. Escreva o que o GPS mostrou ("começou depois do horário"), sem adjetivo e sem concluir o motivo.

## Como é feito

- Um arquivo só: `index.html`, em JavaScript puro, sem etapa de montagem. O segundo bloco `<style>` é o visual atual e vale só para tela; a impressão usa o primeiro.
- Todo texto que vem do banco passa por `e()` antes de entrar no HTML.
- Toda gravação passa por `muda()`, que também registra no histórico.
- Uma permissão nova precisa existir em `firestore.rules`. Esconder o botão não basta.
- Ao publicar, aumente o número em `sw.js` (`rota-vN`).

## Regras de negócio

- Início e fim seguem o expediente do técnico. Sábado, domingo e feriado têm horário próprio, e datas específicas valem acima de tudo.
- O dia começa quando o carro liga pela primeira vez e anda.
- Na hora de início o carro já deve estar perto da OS ou na empresa. Quem mora longe, saiu antes do início e fez o trajeto no tempo normal conta como distância, não como atraso.
- Auxiliar não entra nas contas. Folga, férias, atestado e day off ficam fora das médias. Atraso abonado não conta.
- Mudar uma regra vale dali para a frente. O passado só muda se o responsável escolher.

## Antes de publicar

1. Abra uma proposta (pull request) com o que mudou, em português simples, e uma imagem com dados inventados se a tela mudou.
2. Os testes precisam passar. Mudou um comportamento? Mude ou crie o teste junto.
3. Só o responsável aprova.

```
cd testes
npm install
npx playwright install chromium
npm run painel   # telas, contraste, permissões e avisos
npm run regras   # firestore.rules no simulador do Firebase (precisa de Java 21)
```

As regras do banco **não** vão ao ar com o site: o responsável cola `firestore.rules` no console do Firebase, trocando `EMAIL_DO_RESPONSAVEL`.
