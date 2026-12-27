import { AxeBuilder } from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

/** Sete dias iguais, com uma janela perfeita das 9h às 11h de amanhã. Nada depende da previsão real. */
function week() {
  const today = new Date().toISOString().slice(0, 10);
  const time = Array.from({ length: 168 }, (_, i) => new Date(Date.parse(today + 'T00:00Z') + i * 3600000).toISOString().slice(0, 16));
  const perfect = i => i === 33 || i === 34;
  return { timezone: 'UTC', current: { time: today + 'T00:00' }, hourly: { time,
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
  });
}
