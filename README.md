# Clima Atlas

**Ajuda a escolher o horário pela previsão: para uma atividade ao ar livre ou para carregar e descarregar entre duas cidades.**

[Abrir o Clima Atlas](https://zulaoh.github.io/clima-atlas/)

![Escolha do destino, melhor saída, alertas por cidade e chuva hora a hora](docs/demo.gif)

## O problema

A previsão diz que amanhã tem 40% de chance de chuva. Isso não responde a que horas o caminhão deve sair para não descarregar debaixo de chuva. Também não responde se dá para correr às 7h.

Para descobrir, a pessoa abre a previsão por hora das duas cidades e compara de cabeça. O Clima Atlas faz essa comparação e explica o resultado.

## Quem usa

- **Quem planeja entregas**, em pátio aberto ou com carga que não pode molhar. Compara a chuva e o vento na carga, na origem, com a descarga, no destino.
- **Quem faz atividade ao ar livre**: corrida, caminhada, ciclismo ou piquenique.

## Um exemplo

Números fictícios, os mesmos do [teste](e2e/app.spec.mjs). A viagem de São Paulo a Curitiba leva 6 horas, a carga leva 1 hora e a descarga leva 2. O destino recebe das 8h às 18h, e o limite de chuva é 30%. Em Curitiba, a previsão é de 85% de chance de chuva das 8h às 12h.

| Saída | Descarga | Resultado |
| --- | --- | --- |
| 02:00 | 08:00 às 10:00 | Chuva acima do limite: 08h (85%), 09h (85%) |
| 06:00 | 12:00 às 14:00 | Sem alerta. É a sugestão |

O tempo de viagem é informado por você. O Clima Atlas não conhece trânsito, rota ou estrada, e um alerta não quer dizer que a entrega vai atrasar.

## Demonstração rápida

1. Abra o [Clima Atlas](https://zulaoh.github.io/clima-atlas/) e escolha **Entrega entre cidades**.
2. Escolha o destino e informe as horas de viagem.
3. Veja a saída sugerida e clique em outros horários para comparar os alertas.

Em **Atividade ao ar livre**, escolha a atividade e a duração. O quadro mostra as 168 horas da semana e a melhor janela de cada dia.

| Entrega | Atividade | Celular |
| --- | --- | --- |
| ![Entrega entre São Paulo e Curitiba com alertas por cidade](docs/entrega.png) | ![Quadro da semana com a melhor janela para caminhar](docs/desktop.png) | ![Entrega no celular](docs/celular.png) |

As capturas usam a previsão real do dia em que foram feitas.

## Como executar

Precisa do [Node.js](https://nodejs.org/) 22 ou mais novo. Não há dependências para instalar.

```bash
git clone https://github.com/Zulaoh/clima-atlas.git
cd clima-atlas
npm start
```

Abra <http://127.0.0.1:3000>. Para usar outra porta, defina a variável `PORT`.

## Como testar

```bash
npm test
```

Testa a nota, os limites, as janelas, os alertas de entrega, os fusos horários, a leitura da Open-Meteo e o servidor.

```bash
npm install
npx playwright install
npm run test:browser
```

Testa as telas no Chromium, no Firefox e no WebKit com uma previsão fixa: recomendação, entrega, falta de conexão, acessibilidade nos dois temas e largura de celular.

## Decisões técnicas

### Critérios da entrega

Uma hora recebe alerta quando a chance de chuva ou o vento passa do seu limite, ou quando há previsão de trovoadas. Só contam as horas de carga na origem e de descarga no destino.

1. Descarta as saídas em que a descarga não cabe no horário de recebimento.
2. Sugere a primeira saída sem alerta.
3. Se todas têm alerta, sugere a que tem menos horas com alerta. No empate, vence o menor pico de chuva.

Cada cidade usa o próprio fuso. Uma viagem de São Paulo a Manaus chega no horário de Manaus. As regras estão em [`src/delivery.mjs`](src/delivery.mjs).

### Critérios da atividade

Cada hora começa com 100 pontos e perde:

- 3 pontos por grau de distância da temperatura ideal da atividade (19° para corrida, 21° para ciclismo, 23° para caminhada, 26° para piquenique);
- pontos proporcionais à chance de chuva, com peso maior para corrida e ciclismo;
- 1,2 ponto por km/h de vento acima de 12.

Uma hora fora dos seus limites nunca entra em uma recomendação. São regras simples, escolhidas à mão, em [`src/model.mjs`](src/model.mjs). Não há modelo treinado.

### Outras escolhas

- **Sem servidor próprio.** O navegador consulta a [Open-Meteo](https://open-meteo.com/) direto, sem chave de API. Cidades favoritas, limites e o último plano ficam no navegador.
- **Quando a rede falha**, usa a última previsão salva e mostra a data dela. Sem previsão salva, as atividades mostram uma simulação identificada. A entrega não usa simulação: prefere dizer que não sabe.
- **Regras separadas da tela.** A pasta `src/` não toca na página, então os testes usam o mesmo código.

| Arquivo | Papel |
| --- | --- |
| `src/delivery.mjs` | Saídas possíveis e alertas da entrega |
| `src/model.mjs` | Atividades, nota de conforto e simulação |
| `src/weather.mjs` | Open-Meteo, limites, janelas e explicações |
| `public/` | Página, gráficos e estado |
| `server.mjs` | Servidor local, com uma lista fechada de arquivos |

## Limitações

- Não tem dados de trânsito, rota, estrada, obras ou bloqueios.
- Não olha o tempo no caminho entre as cidades.
- A previsão pode errar, e cobre só sete dias.
- A chance de chuva não diz quanto vai chover.
- Os dados salvos ficam em um navegador só. Não há conta nem uso em equipe.

## Próximos passos

1. Mostrar a quantidade de chuva prevista ao lado da chance.
2. Aceitar mais de uma parada na mesma viagem.
3. Exportar o horário escolhido para a agenda (`.ics`).

## Contribuir

Achou uma sugestão que não faz sentido? [Abra uma issue](https://github.com/Zulaoh/clima-atlas/issues/new) com as cidades, os limites e o horário. Para mudar código, rode `npm test` antes de abrir o pull request e inclua um teste se mexer em `src/`.

## Licença e créditos

Código sob a licença [MIT](LICENSE). Previsão e busca de cidades da [Open-Meteo](https://open-meteo.com/). Ícones do [Lucide](https://lucide.dev/) e fonte Barlow, detalhados em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
