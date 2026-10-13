/* Eskiz smoke kontrolu. Playwright uygulama bagimliligi degildir. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { proposeStaffing } = require('../allocator.js');
const base = process.env.SKETCH_URL || 'http://127.0.0.1:8765';
const screenshots = path.resolve(__dirname, '../previews');
const report = { pages: [], interactions: [], consoleErrors: [] };

async function main() {
  fs.mkdirSync(screenshots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    page.on('pageerror', error => report.consoleErrors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push(message.text()); });
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const name of ['tasks', 'profile', 'calendar', 'finance', 'finance-detail-1', 'availability', 'team', 'record', 'notifications', 'components']) {
        await page.goto(`${base}/index.html#${name}`);
        await page.locator('#main h1').waitFor();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        assert.equal(overflow, false, `${name} has page overflow at ${width}px`);
        if ([1440, 390].includes(width) && ['tasks', 'profile', 'calendar', 'finance', 'availability', 'components', 'team'].includes(name)) {
          await page.screenshot({ path: path.join(screenshots, `${name}-${width === 1440 ? 'desktop' : 'mobile'}.png`), fullPage: width === 1440 });
        }
        report.pages.push(`${name}:${width}`);
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${base}/index.html#tasks`);
    const countRows = () => page.locator('.desktop-records tbody tr').count();
    assert.equal(await countRows(), 5);
    await page.getByRole('button', { name: 'Hepsi', exact: true }).click();
    assert.equal(await countRows(), 7);
    await page.getByRole('button', { name: 'Tamamlanan', exact: true }).click();
    assert.equal(await countRows(), 2);
    await page.getByRole('button', { name: 'Aktif', exact: true }).click();
    await page.locator('#task-search').fill('zz-no-result');
    await page.getByRole('heading', { name: 'Bu görünümde kayıt yok' }).waitFor();
    await page.getByRole('button', { name: 'Aktif görünüme dön' }).click();
    assert.equal(await countRows(), 5);
    await page.getByRole('button', { name: '+ Filtre ekle', exact: true }).click();
    await page.locator('#overlay').getByRole('button', { name: 'Durum' }).click();
    await page.locator('#overlay').getByRole('button', { name: 'Kapandı', exact: true }).click();
    assert.equal(await countRows(), 1);
    await page.getByRole('button', { name: 'Temizle', exact: true }).click();
    assert.equal(await countRows(), 5);
    report.interactions.push('active/all/completed/status precedence/search/reset');

    await page.goto(`${base}/index.html#profile`);
    await page.getByRole('button', { name: 'Düzenle', exact: true }).click();
    await page.locator('[name="nickname"]').fill('sample-draft');
    await page.locator('#navigation').getByRole('link', { name: 'Takvim', exact: true }).click();
    assert.match(page.url(), /#profile$/);
    assert.equal(await page.locator('[name="nickname"]').inputValue(), 'sample-draft');
    await page.getByRole('button', { name: 'Değişiklikleri kaydet' }).click();
    await page.getByText('@sample-draft', { exact: true }).waitFor();
    report.interactions.push('profile draft leave guard/save');

    await page.goto(`${base}/index.html#calendar`);
    await page.getByRole('button', { name: 'Ajanda', exact: true }).click();
    const layer = page.locator('[data-layer="birthday"]');
    await layer.check();
    await page.getByRole('button', { name: /Deniz.in doğum günü/ }).waitFor();
    await page.getByRole('button', { name: '+ Oluştur', exact: true }).click();
    await page.locator('[name="kind"]').selectOption('block');
    await page.locator('[name="title"]').fill('Özel çalışma bloğu');
    await page.locator('[name="scope"]').selectOption('personal');
    await page.getByRole('button', { name: 'Örneği ekle' }).click();
    await page.getByRole('button', { name: /Özel çalışma bloğu/ }).waitFor();
    await page.getByRole('button', { name: 'Kulüp', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: /Özel çalışma bloğu/ }).count(), 0);
    assert.equal(await page.getByRole('button', { name: /Atölye malzemelerini kontrol et/ }).count(), 0);
    await page.getByRole('button', { name: 'Dışa aktar', exact: true }).click();
    await page.locator('#overlay').getByText('Dışa aktarım önizlemesi', { exact: true }).waitFor();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Örnek CSV indir' }).click();
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(), /calendar-ornek\.csv$/);
    await page.getByRole('button', { name: 'Kapat', exact: true }).last().click();
    report.interactions.push('calendar layers/quick create/personal privacy/export CSV');

    await page.goto(`${base}/index.html#finance-detail-1`);
    await page.getByRole('button', { name: 'Satın alındı olarak işaretle', exact: true }).click();
    await page.locator('#overlay').getByRole('button', { name: 'Onayla', exact: true }).click();
    await page.locator('#main .callout').getByText('Tedarik alanları kilitli.', { exact: false }).waitFor();
    report.interactions.push('finance review confirmation/locked state');

    await page.goto(`${base}/index.html#availability`);
    await page.getByRole('button', { name: 'Öneri üret', exact: true }).click();
    await page.getByText('1 kişi-saat açık.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Planı yayımla', exact: true }).isDisabled(), true);
    await page.locator('[data-user="0"][data-slot="5"]').click();
    await page.locator('[data-user="0"][data-slot="5"]').click();
    await page.getByRole('button', { name: 'Öneri üret', exact: true }).click();
    await page.getByText('Tüm aralıklar karşılandı.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Planı yayımla', exact: true }).click();
    await page.locator('#overlay').getByRole('button', { name: 'Onayla', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Yayımlandı (örnek)' }).isDisabled(), true);
    await page.locator('[data-action="claim-slot"][data-slot="5"]').click();
    assert.equal(await page.locator('[data-action="claim-slot"][data-slot="5"]').getAttribute('aria-pressed'), 'true');
    report.interactions.push('staffing shortage/no forced assignment/availability edit/complete proposal/publish/claim');

    await page.goto(`${base}/index.html#components`);
    await page.locator('[data-action="demo-picker"]').click();
    await page.locator('#toast').evaluate(element => { element.hidden = true; });
    await page.screenshot({ path: path.join(screenshots, 'picker-desktop.png'), fullPage: true });
    await page.locator('#picker-search').fill('nobody');
    await page.getByText('Kişi bulunamadı', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#overlay').evaluate(element => element.open), false);
    assert.equal(await page.locator('#floating-picker').evaluate(element => element.matches(':popover-open')), false);
    await page.getByRole('button', { name: 'Koyu tema', exact: true }).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await page.locator('#toast').evaluate(element => { element.hidden = true; });
    await page.screenshot({ path: path.join(screenshots, 'components-dark.png'), fullPage: true });
    await page.getByRole('button', { name: 'Mobil önizleme', exact: true }).click();
    assert.equal(await page.locator('#product').evaluate(element => element.classList.contains('mobile-preview')), true);
    report.interactions.push('picker empty/Escape/theme/mobile frame');

    const zero = proposeStaffing([[0, 3], [3, 0]], 3, 2);
    assert.equal(zero.assignments.flat().some(Boolean), false);
    assert.deepEqual(zero.shortfalls, [3, 3]);
    const limited = proposeStaffing([[1, 1, 1], [2, 2, 2]], 2, 1);
    assert.ok(limited.loads.every(load => load <= 1));
    assert.deepEqual(proposeStaffing([[1, 2], [2, 1]], 1, 1), proposeStaffing([[1, 2], [2, 1]], 1, 1));
    assert.throws(() => proposeStaffing([[1], [1, 2]], 1, 1), /invalid_plan/);
    report.interactions.push('allocator unavailable/unknown exclusion/caps/determinism/input validation');
    assert.deepEqual(report.consoleErrors, []);
    fs.writeFileSync(path.resolve(__dirname, 'results.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ pageChecks: report.pages.length, interactionGroups: report.interactions.length, consoleErrors: report.consoleErrors }));
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
