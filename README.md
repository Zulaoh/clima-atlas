# Clima Atlas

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
- Interface responsiva com navegação por teclado e mensagens de estado.

## Executar

Requer Node.js 20 ou superior. Nenhuma dependência precisa ser instalada.

```bash
node server.mjs
```

Abra http://127.0.0.1:3000. A previsão real e a busca exigem acesso à internet. Para alterar a porta no PowerShell, use `$env:PORT=3001` antes de iniciar.

## Testes

```bash
node --test
```

Os testes cobrem o modelo de conforto, a transformação de previsões, critérios, consultas com respostas simuladas e rotas HTTP.

## Arquitetura

```
src/model.mjs       Índice de conforto e dados de demonstração
src/weather.mjs     Integração meteorológica e avaliação de horários
public/             Interface, estilos e ilustrações
server.mjs          Servidor HTTP local
test/               Testes automatizados
```

O navegador consulta diretamente os serviços públicos da Open-Meteo. O servidor entrega os arquivos locais. O modelo de conforto é compartilhado com os testes.

## Metodologia

O índice de 0 a 100 penaliza desvios da temperatura ideal da atividade, chuva e vento. A recomendação escolhe o horário futuro com maior índice dentro dos limites definidos. Trovoadas são excluídas das recomendações. O índice é indicativo e não substitui alertas oficiais.

Para atividades com várias horas, cada hora precisa atender aos limites. As janelas são ordenadas pela média dos índices e não se sobrepõem nas alternativas exibidas. A agenda compara a melhor janela de cada dia.

A previsão depende de modelos meteorológicos e pode mudar. Para uso comercial, consulte os [termos e planos da Open-Meteo](https://open-meteo.com/en/pricing). A busca utiliza a [API de geocodificação](https://open-meteo.com/en/docs/geocoding-api).

## Licença

Os ícones usam [Lucide](https://lucide.dev/) e seus termos estão em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). A paisagem vetorial e suas animações fazem parte do projeto. A interface respeita a preferência de movimento reduzido do sistema.

Código sob licença MIT. Consulte [LICENSE](LICENSE).
