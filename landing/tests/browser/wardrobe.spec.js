import { test, expect } from '@playwright/test';

const app = '/app/index.html';

test('outfit arrangement stays open until explicitly saved', async ({ page }) => {
  await page.goto(`${app}#outfits`);
  await page.getByRole('button', { name: 'Choose some pieces' }).click();
  await page.locator('[data-piece-id="sample-0"]').click();
  await page.locator('[data-piece-id="sample-8"]').click();
  await page.getByRole('button', { name: 'Save outfit', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Outfit name').fill('Audit test outfit');
  await dialog.getByRole('button', { name: 'Arrange Cable knit' }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Arrange Cable knit' }).press('ArrowRight');
  await dialog.getByRole('button', { name: 'Save outfit', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Audit test outfit' })).toBeVisible();
});

test('wear logging persists, prevents duplicates, and supports undo', async ({ page }) => {
  await page.goto(app);
  await page.locator('[data-piece-id="sample-0"]').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Wore today', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Worn today · Undo' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Worn today · Undo' })).toBeVisible();
  await page.getByRole('button', { name: 'Worn today · Undo' }).click();
  await expect(page.getByRole('button', { name: 'Wore today', exact: true })).toBeVisible();
});

test('production shell and lazy views reopen offline', async ({ page, context }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(app);
  await expect(page.getByRole('heading', { name: 'Your wardrobe.' })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your wardrobe.' })).toBeVisible();
  for (const [route, heading] of [['today', 'Today.'], ['settings', 'Make yourself at home.'], ['outfits', 'Your outfits.'], ['collections', 'Your collections.'], ['ideas', 'A few ideas.'], ['imports', 'New pieces.']]) {
    await page.goto(`${app}#${route}`);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('photo import, keeping a piece, and ZIP export/merge preserve the wardrobe', async ({ page }, testInfo) => {
  await page.goto(`${app}#settings`);
  await page.getByRole('checkbox', { name: 'Remove backgrounds' }).click();
  await expect(page.getByRole('checkbox', { name: 'Remove backgrounds' })).not.toBeChecked();
  await page.getByRole('checkbox', { name: 'Suggest categories & tags' }).click();
  await expect(page.getByRole('checkbox', { name: 'Suggest categories & tags' })).not.toBeChecked();
  await page.goto(`${app}#overview`);
  await page.locator('input[type="file"]').setInputFiles('../design/test-fixtures/CC0-test-tshirt.jpg');
  await expect(page.getByRole('heading', { name: 'New pieces.', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Keep this piece', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your wardrobe.', exact: true })).toBeVisible();
  await page.goto(`${app}#settings`);
  const downloadPending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export wardrobe', exact: true }).click();
  const download = await downloadPending;
  const backupPath = testInfo.outputPath('wardrobe.zip');
  await download.saveAs(backupPath);
  await page.locator('input[type="file"][accept=".zip,application/zip"]').setInputFiles(backupPath);
  await expect(page.getByText('0 new pieces will be added.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Merge backup', exact: true }).click();
  await expect(page.getByText('Backup merged. Existing pieces were kept.', { exact: true })).toBeVisible();
  await page.goto(`${app}#overview`);
  await expect(page.locator('.ca-page-heading').getByText('17 pieces', { exact: true })).toBeVisible();
});

test('landing page opens and links to the wardrobe', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your whole wardrobe, finally in view.' })).toBeVisible();
  await page.getByRole('link', { name: 'Open the closet' }).click();
  await expect(page.getByRole('heading', { name: 'Your wardrobe.', exact: true })).toBeVisible();
});

test('on-device cutout processing retains the original photo', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto(`${app}#settings`);
  await page.getByRole('checkbox', { name: 'Suggest categories & tags' }).click();
  await expect(page.getByRole('checkbox', { name: 'Suggest categories & tags' })).not.toBeChecked();
  await page.goto(`${app}#overview`);
  await page.locator('input[type="file"]').setInputFiles('../design/test-fixtures/CC0-test-tshirt.jpg');
  await expect(page.getByRole('heading', { name: 'New pieces.', exact: true })).toBeVisible();
  await expect(page.getByText('0 tasks waiting · 0 need attention', { exact: true })).toBeVisible({ timeout: 45000 });
  const photo = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('my-closet', 2);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction('pieces'), all = tx.objectStore('pieces').getAll();
      all.onsuccess = async () => {
        const imported = all.result.find(piece => !piece.sample), photo = imported.photos[0];
        resolve({ cutout: photo.cutout, type: photo.blob.type, originalType: photo.original.type, originalSize: photo.original.size, size: photo.blob.size });
      };
      all.onerror = () => reject(all.error);
      tx.oncomplete = () => db.close();
    };
  }));
  expect(photo).toMatchObject({ cutout: true, type: 'image/png', originalType: 'image/jpeg' });
  expect(photo.originalSize).toBeGreaterThan(0);
  expect(photo.size).toBeGreaterThan(0);
});
