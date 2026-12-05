// Testa o index.html num Chromium headless, com o games.json real e com dados sintéticos.
// Uso: node tests/site.e2e.mjs   (precisa do pacote playwright com o Chromium instalado)
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
import { prerender, unprerender } from '../scripts/build.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const games = JSON.parse(fs.readFileSync(path.join(root, 'games.json'), 'utf8'));

// Toda mídia citada existe, e todo arquivo em media/ é usado por algum jogo.
const cited = new Set(games.flatMap(g => [g.cap, g.clip]).filter(Boolean));
for (const f of cited) assert.ok(fs.existsSync(path.join(root, f)), `falta ${f}`);
for (const f of fs.readdirSync(path.join(root, 'media'))) assert.ok(cited.has(`media/${f}`), `media/${f} não é usado em games.json`);

const browser = await chromium.launch();
// ready: serve o index.html como está no repositório (primeira página pré-renderizada); senão, sem ela,
// para a página montar o feed a partir de `data`.
async function open(data, status = 200, { ready = false } = {}) {
  const page = await browser.newPage(); const errors = [], fetched = [];
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  page.on('pageerror', e => errors.push(e));
  await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await page.route('http://radar.test/**', r => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname), f = path.join(root, p === '/' ? 'index.html' : p);
    if (p === '/') return r.fulfill({ contentType: 'text/html', body: ready ? indexHtml : unprerender(indexHtml) });
    return !p.startsWith('/media/') && fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' });
  });
  await page.route('**/games.json', r => (fetched.push(1), r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })));
  await page.goto('http://radar.test/');
  await page.waitForFunction(() => !document.querySelector('#feed').textContent.includes('Carregando'));
  return { page, errors, fetched };
}

{ // games.json real: um cartão por jogo, todos com capa.
  const { page, errors } = await open(games);
  assert.equal(await page.locator('.lead').count(), Math.min(games.length, 30));
  assert.equal(await page.locator('.lead .ph').count(), 0, 'jogo sem capa');
  await page.locator('.lead').first().hover();
  assert.match(await page.locator('.lead video').first().getAttribute('src'), /^media\/.+-clip\.mp4$/);
  assert.deepEqual(errors, []);
}
{ // Dados hostis e paginação.
  const synth = Array.from({ length: 45 }, (_, i) => ({ t: `<b>J${i}</b>`, u: i ? 'https://online-fix.me/g/' + i : 'javascript:alert(1)',
    d: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), cap: i % 2 ? `media/${i}.jpg` : '../x.jpg', coop: true }));
  synth.push(null, { t: 'sem data' }, { t: 'data ruim', d: 'x' });
  const { page, errors } = await open(synth);
  assert.equal(await page.locator('#feed b').count(), 0, 'HTML do título não foi escapado');
  assert.equal(await page.locator('.lead[href^="javascript"]').count(), 0);
  assert.equal(await page.locator('img[src*=".."]').count(), 0);
  assert.equal(await page.locator('.lead').count(), 30);
  await page.click('#more');
  assert.equal(await page.locator('.lead').count(), 45);
  assert.equal(await page.locator('#more').count(), 0);
  assert.deepEqual(errors, []);
}
{ // index.html do repositório: está em dia com o games.json e mostra a primeira página sem baixar o games.json.
  assert.equal(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), prerender(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), games), 'rode node scripts/build.mjs');
  const { page, errors, fetched } = await open(games, 200, { ready: true });
  assert.equal(await page.locator('.lead').count(), Math.min(games.length, 30));
  assert.equal(fetched.length, 0, 'baixou o games.json mesmo com a página pronta');
  assert.equal(await page.locator('.lead img[fetchpriority="high"]').count(), 1);
  // A página pré-renderizada é idêntica à que o navegador monta sozinho a partir do mesmo games.json.
  const csr = await open(games);
  const feed = p => p.evaluate(() => document.querySelector('#feed').innerHTML.replace(/ data-watched="1"/g, ''));
  assert.equal(await feed(page), await feed(csr.page));
  await page.locator('.lead').first().hover();
  assert.match(await page.locator('.lead video').first().getAttribute('src'), /^media\/.+-clip\.mp4$/);
  assert.deepEqual(errors, []);
}
{ // Pré-renderizada com mais de uma página: "Mostrar dias anteriores" baixa o games.json uma vez.
  const synth = Array.from({ length: 45 }, (_, i) => ({ t: `J${i}`, u: 'https://online-fix.me/g/' + i, d: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), coop: true }));
  const html = prerender(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), synth);
  const page = await browser.newPage(); const errors = []; let fetched = 0;
  page.on('pageerror', e => errors.push(e));
  await page.route('http://radar.test/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.fulfill({ status: 404, body: '' }));
  await page.route('**/games.json', r => (fetched++, r.fulfill({ contentType: 'application/json', body: JSON.stringify(synth) })));
  await page.goto('http://radar.test/');
  assert.equal(await page.locator('.lead').count(), 30);
  assert.equal(fetched, 0);
  await page.click('#more');
  await page.waitForFunction(() => document.querySelectorAll('.lead').length === 45);
  assert.equal(await page.locator('#more').count(), 0);
  assert.equal(fetched, 1);
  assert.deepEqual(errors, []);
}
{ // Lista vazia e falha no fetch.
  assert.match(await (await open([])).page.textContent('#feed'), /Nenhum jogo ainda/);
  assert.match(await (await open(null, 500)).page.textContent('#feed'), /Não foi possível carregar/);
}
await browser.close();
console.log('site: ok');
