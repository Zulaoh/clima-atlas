# Clima Atlas — decidir o treino ao ar livre olhando o clima da sua cidade

**A dor real:** você quer treinar ou fazer uma atividade ao ar livre — caminhada, corrida, pedal, piquenique — mas não sabe se vale sair agora, mais tarde ou deixar pra outro dia. A previsão genérica mostra temperatura e chance de chuva, mas não responde a pergunta prática: *qual é a melhor janela de horário pra mim, na minha cidade, pra essa atividade?* O Clima Atlas pega a previsão por hora da cidade e transforma isso em recomendação de horário, com o porquê explicado.

**Quem usaria:** quem treina ou se exercita ao ar livre e precisa encaixar a atividade no dia sem tomar chuva, calor forte ou vento contra no caminho — e qualquer pessoa planejando um passeio ou piquenique no fim de semana.

## Como usar (passo a passo)

1. Abra a página do projeto no navegador.
2. Busque sua cidade na busca (ou escolha uma das cidades iniciais).
3. Escolha a atividade (caminhada, ciclismo ou piquenique) e a duração que você pretende, de uma a quatro horas.
4. Se quiser, ajuste seus limites de temperatura, chuva e vento — o que é confortável pra você.
5. Veja as janelas de horário recomendadas do dia, com a explicação de cada uma, e a agenda da semana ordenada pelo conforto médio.
6. Salve a cidade nos favoritos pra voltar rápido depois; suas preferências ficam salvas no navegador.

---

Planejamento de atividades ao ar livre com previsão meteorológica por hora e recomendações explicáveis. A interface reúne condições locais, evolução de temperatura e uma visão de sete dias.

![Ilustração vetorial do painel](public/landscape.svg)

## Recursos

- Previsões reais da Open-Meteo e busca mundial de cidades.
- Gráfico horário e seleção de dias.
- Recomendações para caminhada, ciclismo e piquenique.
- Janelas de uma a quatro horas com alternativas sem sobreposição.
- Agenda semanal ordenada pelo conforto médio de cada janela.
- Preferências de atividade, duração e limites salvas no navegador.
- Limites personalizáveis de temperatura, chuva e vento.
- Favoritos locais, cache de dez minutos e atualização manual.
- Simulação identificada para cidades iniciais quando o serviço está indisponível.
- Layout responsivo, temas claro e escuro e navegação por teclado.

## Rodando localmente

```bash
npm install
npm run dev
```

Acesse a URL exibida pelo Vite, normalmente `http://localhost:5173`.

## Qualidade

```bash
npm test
npm run build
```

Os testes cobrem formatação, conforto, janelas, agenda, preferências, cache e contratos das fontes de dados.

## Dados e privacidade

- Previsão: [Open-Meteo](https://open-meteo.com/)
- Busca de cidades: Open-Meteo Geocoding
- Nenhuma chave de API é necessária.
- Preferências, favoritos e cache ficam somente no navegador.

## Stack

- HTML semântico, CSS moderno e JavaScript modular.
- Vite para desenvolvimento e build.
- Testes com o runner nativo do Node.js.
