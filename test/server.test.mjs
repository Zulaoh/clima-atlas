import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';
test('servidor entrega interface, módulos e respostas de erro', async () => {
  const server = createApp();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Clima Atlas/);
    for (const path of ['/styles.css','/app.mjs','/src/model.mjs','/views.mjs','/fonts/barlow-400.woff2','/favicon.svg']) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200, path);
    }
    assert.equal((await fetch(base + '/inexistente')).status, 404);
    assert.equal((await fetch(base, {method:'POST'})).status, 405);
    assert.equal((await fetch(base, {method:'HEAD'})).status, 200);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

