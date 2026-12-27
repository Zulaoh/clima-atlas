# Clima Atlas

**A melhor hora da semana para sair.** Escolha a atividade, a duração e os seus limites. O Clima Atlas lê a previsão hora a hora da sua cidade e responde com um horário, não com uma tabela de números.

**[Abrir o Clima Atlas](https://zulaoh.github.io/clima-atlas/)**

![Escolha da atividade e da duração, o quadro da semana e os gráficos de um dia](docs/demo.gif)

## O problema

A previsão diz que amanhã faz 31° com 40% de chance de chuva. Isso não responde se dá para correr às 7h ou se é melhor deixar para quinta. Para descobrir, você abre a previsão por hora, dia por dia, e compara de cabeça.

Aqui a comparação já vem feita: 168 horas em um quadro, com a melhor janela de cada dia marcada e o motivo de cada nota.

| Computador | Celular |
| --- | --- |
| ![Tela no computador, com a melhor janela da semana em destaque](docs/desktop.png) | ![A mesma tela no celular](docs/celular.png) |

## O que ele faz

- **Mostra a semana inteira de uma vez.** Cada linha é um dia, cada célula é uma hora, e a cor é o conforto para a sua atividade.
- **Explica a nota.** Toda janela diz quantos pontos a temperatura, a chuva e o vento tiraram dos 100.
- **Diz por que não há janela.** "Chuva acima do limite em 9 de 13 horas com luz do dia" ajuda mais do que uma lista vazia.
- **Ignora a madrugada.** Por padrão, só recomenda horas com luz do dia. Dá para desligar.
- **Respeita os seus limites.** Uma hora fora da faixa de temperatura, chuva ou vento nunca entra em uma recomendação.
- **Funciona quando a rede falha.** Usa a última previsão salva da cidade e avisa a data dela. Sem previsão salva, as quatro cidades iniciais mostram uma simulação identificada como simulação.
- **Lembra de você.** Cidades favoritas, atividade, duração e limites ficam no navegador.

Tem tema claro e escuro, funciona inteiro pelo teclado e respeita a preferência por menos movimento.

## Rodar no seu computador

Precisa do [Node.js](https://nodejs.org/) 22 ou mais novo. Não há dependências para instalar.

```bash
git clone https://github.com/Zulaoh/clima-atlas.git
cd clima-atlas
npm start
```

Abra <http://127.0.0.1:3000>. Para usar outra porta, defina a variável `PORT`.

## Como a nota é calculada

Cada hora começa com 100 pontos e perde:

- 3 pontos por grau de distância da temperatura ideal da atividade (19° para corrida, 21° para ciclismo, 23° para caminhada, 26° para piquenique);
- pontos proporcionais à chance de chuva, com peso maior para corrida e ciclismo;
- 1,2 ponto por km/h de vento acima de 12.

A nota da janela é a média das horas dela. São regras simples e escolhidas à mão, não um modelo treinado. Elas estão em [`src/model.mjs`](src/model.mjs), e o código permite usar as mesmas funções fora da página:

```js
import { comfort, penalties } from './src/model.mjs';

comfort(20, 10, 17, 'corrida');   // 83
penalties(20, 10, 17, 'corrida'); // quantos pontos cada condição tirou
```

## Estrutura

| Arquivo | Papel |
| --- | --- |
| `src/model.mjs` | Atividades, nota de conforto e a simulação |
| `src/weather.mjs` | Open-Meteo, limites, janelas e explicações |
| `public/app.mjs` | Estado, armazenamento e textos da página |
| `public/views.mjs` | O quadro da semana e os gráficos do dia |
| `server.mjs` | Servidor local, com uma lista fechada de arquivos |

Não há etapa de build. O [workflow de publicação](.github/workflows/pages.yml) roda os testes, copia `public/` e `src/` e publica no GitHub Pages.

## Testes

```bash
npm test
```

Usa o executor de testes do próprio Node.js, sem instalar nada. Cobre a nota, os limites, as janelas, a luz do dia, as explicações, o fuso horário, o contrato com a Open-Meteo e o servidor.

Os testes no navegador usam o [Playwright](https://playwright.dev/) e rodam no Chromium, no Firefox e no WebKit, o motor do Safari:

```bash
npm install
npx playwright install
npm run test:browser
```

Usam uma previsão fixa, então não dependem da internet. Conferem a recomendação, os limites, a previsão salva, a acessibilidade nos dois temas e a largura de celular.

## Próximos passos

- Índice UV e sensação térmica como limites opcionais.
- Exportar uma janela para a agenda (`.ics`).
- Comparar duas cidades no mesmo quadro.

## Contribuir

Achou uma recomendação que não faz sentido? [Abra uma issue](https://github.com/Zulaoh/clima-atlas/issues/new) com a cidade, a atividade, os limites e o horário sugerido. Para mudar código, rode `npm test` antes de abrir o pull request e inclua um teste se mexer em `src/`.

## Licença e créditos

Código sob a licença [MIT](LICENSE). Previsão e busca de cidades da [Open-Meteo](https://open-meteo.com/), sem chave de API. Ícones do [Lucide](https://lucide.dev/) e fonte Barlow, detalhados em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
