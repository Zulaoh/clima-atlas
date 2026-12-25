# Clima Atlas

Painel de planejamento de atividades ao ar livre. Compare condições de sete dias, explore horários e salve cidades favoritas em uma interface responsiva.

![Ilustração de paisagem do painel](public/landscape.svg)

## Recursos

- Quatro cidades e três atividades com critérios de conforto distintos.
- Seleção de dias, detalhamento de horários e indicação da melhor janela.
- Favoritos persistidos no navegador.
- Navegação por teclado, estados de foco e layout adaptável.
- Dados determinísticos de demonstração, sem chaves ou serviços externos.

## Executar localmente

Requisitos: Node.js 20 ou superior.

```bash
node server.mjs
```

Abra http://127.0.0.1:3000. Para usar outra porta, defina a variável de ambiente `PORT` antes de iniciar. Não é necessário instalar dependências.

## Testes

```bash
node --test
```

Os testes cobrem cálculo de conforto, datas, escolha de horários e respostas HTTP.

## Arquitetura

```
src/model.mjs       Modelo de dados e cálculo de conforto
public/            Interface, estilos e ilustrações vetoriais
server.mjs         Servidor HTTP local
test/              Testes automatizados
```

O modelo é compartilhado entre navegador e testes. A interface usa módulos JavaScript nativos e o servidor utiliza apenas recursos do Node.js.

## Metodologia e limites

O índice varia de 0 a 100 e considera distância da temperatura ideal, probabilidade de chuva e vento. Os pesos dependem da atividade. Os dados são simulados e variam de forma determinística por cidade e dia relativo. O painel não consulta previsões reais e não deve orientar decisões de segurança meteorológica.

## Licença

MIT. Consulte [LICENSE](LICENSE).

