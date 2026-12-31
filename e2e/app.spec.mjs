import { AxeBuilder } from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

/** Sete dias iguais, com uma janela perfeita das 9h às 11h de amanhã. Nada depende da previsão real. */
function week() {
  const today = new Date().toISOString().slice(0, 10);
  const time = Array.from({ length: 168 }, (_, i) => new Date(Date.parse(today + 'T00:00Z') + i * 3600000).toISOString().slice(0, 16));
  const perfect = i => i === 33 || i === 34;
  return { timezone: 'UTC', utc_offset_seconds: 0, current: { time: today + 'T00:00' }, hourly: { time,
    temperature_2m: time.map((_, i) => (perfect(i) ? 23 : 28)), precipitation_probability: time.map((_, i) => (perfect(i) ? 0 : 20)),
    wind_speed_10m: time.map((_, i) => (perfect(i) ? 5 : 20)), weather_code: time.map(() => 1), is_day: time.map((_, i) => Number(i % 24 >= 6 && i % 24 < 18)) } };
}
const test = base.extend({
  api: async ({ page }, use) => {
    const api = { online: true };
    await page.route(/api\.open-meteo\.com/, route => (api.online ? route.fulfill({ json: week(), headers: { 'access-control-allow-origin': '*' } }) : route.abort()));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await use(api);
    expect(errors).toEqual([]);
  },
});

test('recomenda a melhor janela e respeita atividade, duração e limites', async ({ page, api }) => {
  await page.goto('/');
  await expect(page.locator('#headline')).toHaveText('Amanhã, 09:00 às 11:00');
  await page.getByRole('radio', { name: '1 h' }).check();
  await expect(page.locator('#headline')).toHaveText('Amanhã, 09:00 às 10:00');
  await page.getByRole('button', { name: 'Ajustar limites' }).click();
  await page.getByLabel('Temperatura máxima').fill('16');
  await expect(page.locator('#headline')).toHaveText('Nenhuma janela nesta semana');
  await page.reload();
  await expect(page.locator('#headline')).toHaveText('Nenhuma janela nesta semana');
});

test('sem a Open-Meteo, usa a previsão salva e avisa', async ({ page, api }) => {
  await page.goto('/');
  await expect(page.locator('#headline')).toHaveText(/^Amanhã/);
  api.online = false;
  await page.getByRole('button', { name: 'Atualizar' }).click();
  await expect(page.locator('#notice')).toContainText('previsão salva em');
  await page.getByRole('button', { name: 'São Paulo', exact: true }).click();
  await page.locator('#places').getByRole('button', { name: /Curitiba/ }).click();
  await expect(page.locator('#notice')).toContainText('são uma simulação');
});

/** Chove das 8h às 12h em Curitiba, todos os dias. São Paulo fica seca. */
async function openDelivery(page) {
  await page.route(/api\.open-meteo\.com.*latitude=-25/, route => {
    const data = week();
    data.hourly.precipitation_probability = data.hourly.time.map((_, i) => (i % 24 >= 8 && i % 24 < 12 ? 85 : 5));
    return route.fulfill({ json: data, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/');
  await page.getByRole('radio', { name: 'Entrega entre cidades' }).check();
  await page.getByRole('button', { name: 'Destino Escolher cidade' }).click();
  await page.locator('#places').getByRole('button', { name: /Curitiba/ }).click();
}
test('entrega: desvia da chuva na descarga, explica o alerta e lembra o plano', async ({ page, api }) => {
  await openDelivery(page);
  await expect(page.locator('#deliveryHeadline')).toHaveText('Saia hoje, 06:00');
  await expect(page.locator('#stops')).toContainText('Descarga em Curitiba');
  await page.locator('#departures button').first().click();
  await expect(page.locator('#deliveryHeadline')).toHaveText('Saindo hoje, 02:00');
  await expect(page.locator('#stops')).toContainText('Chuva acima do limite: 08h (85%), 09h (85%).');
  await expect(page.locator('#delivery')).toContainText('não tem dados de trânsito');
  await page.getByLabel('Viagem, em horas').fill('200');
  await expect(page.locator('#planError')).toContainText('de 0,5 a 96 h');
  await page.getByLabel('Viagem, em horas').fill('8');
  await expect(page.locator('#deliveryHeadline')).toHaveText('Saia hoje, 04:00');
  await page.reload();
  await expect(page.locator('#deliveryHeadline')).toHaveText('Saia hoje, 04:00');
  await page.getByRole('radio', { name: 'Atividade ao ar livre' }).check();
  await expect(page.locator('#headline')).toHaveText('Amanhã, 09:00 às 11:00');
});

test('entrega: sem previsão real, não planeja com a simulação', async ({ page, api }) => {
  api.online = false;
  await page.goto('/');
  await page.getByRole('radio', { name: 'Entrega entre cidades' }).check();
  await page.getByRole('button', { name: 'Destino Escolher cidade' }).click();
  await page.locator('#places').getByRole('button', { name: /Curitiba/ }).click();
  await expect(page.locator('#deliveryHeadline')).toHaveText('Sem previsão real agora');
  await expect(page.locator('#departures button')).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark']) {
  test(`acessibilidade e largura de celular, tema ${colorScheme}`, async ({ page, api }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await expect(page.locator('#headline')).toHaveText(/^Amanhã/);
    const check = async () => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
    };
    await check();
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await page.getByRole('button', { name: 'Ajustar limites' }).click();
    await check();
    await page.keyboard.press('Escape');
    await openDelivery(page);
    await expect(page.locator('#deliveryHeadline')).toHaveText(/^Saia/);
    await check();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await page.setViewportSize({ width: 1280, height: 800 });
    await check();
  });
}
