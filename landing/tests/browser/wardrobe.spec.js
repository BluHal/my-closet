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

test('landing page shows the complete closet and links to accounts', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your whole wardrobe, finally in view.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close the doors' })).toHaveAttribute('aria-pressed', 'true');
  if (testInfo.project.name === 'desktop') {
    const image = await page.locator('.hero-figure .furniture-scene').boundingBox();
    expect(image.y + image.height).toBeLessThanOrEqual(page.viewportSize().height - 16);
    await page.setViewportSize({ width: 1425, height: 1024 });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Close the doors' })).toHaveAttribute('aria-pressed', 'true');
    const tallerImage = await page.locator('.hero-figure .furniture-scene').boundingBox();
    expect(tallerImage.y + tallerImage.height).toBeLessThanOrEqual(1008);
  }
  await page.screenshot({ path: testInfo.outputPath('landing-complete-closet.png') });
  await expect(page.getByRole('link', { name: 'Find your favorites' })).toHaveAttribute('href', `${app}#sign-in`);
  await expect(page.getByRole('link', { name: 'Step into your closet' })).toHaveAttribute('href', `${app}#sign-in`);
  await page.getByRole('link', { name: 'Open the closet' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await page.getByRole('button', { name: 'Create an account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A closet of your own.' })).toBeVisible();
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

test('Today logs selected pieces and adapts its journal layout', async ({ page }, testInfo) => {
  await page.goto(`${app}#today`);
  await expect(page.getByRole('heading', { name: 'What you wore today.' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('today-empty.png'), fullPage: true });
  await page.getByRole('button', { name: 'Choose pieces', exact: true }).click();
  await page.locator('[data-piece-id="sample-0"]').click();
  await page.getByRole('button', { name: 'Log pieces', exact: true }).click();
  const journal = page.getByRole('region', { name: 'Daily wear log' });
  await expect(journal.getByText('1 piece', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('today-logged.png'), fullPage: true });
  await journal.getByRole('button', { name: 'Remove Cable knit' }).click();
  await expect(journal.getByText('0 pieces', { exact: true })).toBeVisible();
  await page.getByRole('status').getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(journal.getByText('1 piece', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('account creation stays discoverable while cloud setup is pending', async ({ page }) => {
  await page.goto(app);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page).toHaveURL(/#sign-up$/);
  await expect(page.getByRole('heading', { name: 'A closet of your own.' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Account setup isn’t finished yet.');
  await expect(page.getByRole('button', { name: 'Create account', exact: true })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'A closet of your own.' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to wardrobe' }).click();
  await expect(page.getByRole('heading', { name: 'Your wardrobe.', exact: true })).toBeVisible();
  await expect(page.locator('.ca-page-heading').getByText('16 pieces', { exact: true })).toBeVisible();
});

test('mobile camera centers the preview and shutter and saves the visible framing', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Phone camera layout');
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#d42e20';
      ctx.fillRect(0, 0, 640, 480);
      const stream = canvas.captureStream(12);
      requestAnimationFrame(() => ctx.fillRect(0, 0, 640, 480));
      return stream;
    };
  });
  await page.goto(`${app}#settings`);
  for (const name of ['Remove backgrounds', 'Suggest categories & tags']) {
    const toggle = page.getByRole('checkbox', { name });
    await toggle.click();
    await expect(toggle).not.toBeChecked();
  }
  await page.goto(`${app}#overview?panel=camera`);
  const shutter = page.getByRole('button', { name: 'Take photo', exact: true });
  await expect(shutter).toBeEnabled();
  for (const [width, height] of [[844, 390], [320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const preview = await page.locator('video').boundingBox();
    const button = await shutter.boundingBox();
    expect(preview.width).toBeGreaterThanOrEqual(width - 2);
    expect(preview.height).toBeGreaterThan(height * .65);
    expect(Math.abs(preview.x + preview.width / 2 - width / 2)).toBeLessThan(2);
    expect(Math.abs(button.x + button.width / 2 - width / 2)).toBeLessThan(2);
    expect(button.y + button.height).toBeLessThanOrEqual(height);
  }
  const preview = await page.locator('video').boundingBox();
  await shutter.click();
  await page.getByRole('button', { name: 'Done · 1' }).click();
  await expect(page.getByRole('heading', { name: 'New pieces.' })).toBeVisible();
  const saved = page.locator('.ca-import-photo img');
  await expect(saved).toBeVisible();
  await expect.poll(() => saved.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  const ratio = await saved.evaluate(img => img.naturalWidth / img.naturalHeight);
  expect(ratio).toBeCloseTo(preview.width / preview.height, 2);
});
