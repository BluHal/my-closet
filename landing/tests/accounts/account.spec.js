import { test, expect } from '@playwright/test';
import { stat } from 'node:fs/promises';

const app = '/app/index.html';
const owner = '11111111-1111-4111-8111-111111111111';
function session() {
  const now = Math.floor(Date.now() / 1000);
  const token = [Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'), Buffer.from(JSON.stringify({ sub: owner, aud: 'authenticated', role: 'authenticated', exp: now + 3600, iat: now })).toString('base64url'), 'testsignature'].join('.');
  return { access_token: token, refresh_token: 'test-refresh-token', expires_in: 3600, expires_at: now + 3600, token_type: 'bearer', user: { id: owner, aud: 'authenticated', role: 'authenticated', email: 'closet@example.test', user_metadata: { name: 'Nico' }, created_at: new Date().toISOString() } };
}
async function mockCloud(context, backend = { rows: new Map(), photos: new Map(), failWrites: false, uploads: [] }) {
  await context.route('**/auth/v1/**', async route => {
    const url = new URL(route.request().url());
    let body = {}; try { body = route.request().postDataJSON() || {}; } catch { /* GET requests have no body. */ }
    if (url.pathname.endsWith('/authorize')) {
      backend.oauthRequest = { provider: url.searchParams.get('provider'), redirectTo: url.searchParams.get('redirect_to'), prompt: url.searchParams.get('prompt') };
      const auth = session();
      const fragment = new URLSearchParams({ access_token: auth.access_token, refresh_token: auth.refresh_token, expires_in: String(auth.expires_in), token_type: 'bearer' });
      return route.fulfill({ status: 302, headers: { location: `${url.origin}${app}#${fragment}` } });
    }
    if (url.pathname.endsWith('/token')) {
      if (body.password === 'wrong-password') return route.fulfill({ status: 400, json: { error: 'invalid_grant', msg: 'Invalid login credentials' } });
      return route.fulfill({ json: session() });
    }
    if (url.pathname.endsWith('/signup')) return route.fulfill({ json: { ...session().user, identities: [{ id: owner }] } });
    if (url.pathname.endsWith('/user')) return route.fulfill({ json: session().user });
    return route.fulfill({ json: {} });
  });
  await context.route('**/rest/v1/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.includes('/rpc/')) {
      if (backend.failWrites) return route.fulfill({ status: 503, json: { message: 'Cloud unavailable. Your changes are saved on this device.' } });
      const body = route.request().postDataJSON();
      const row = { kind: body.p_kind, record_id: body.p_record_id, data: body.p_data, deleted: body.p_deleted, client_updated_at: body.p_changed_at, version: body.p_version };
      backend.rows.set(`${row.kind}:${row.record_id}`, row);
      return route.fulfill({ json: [row] });
    }
    const rows = [...backend.rows.values()].filter(row => !url.searchParams.has('kind') || url.searchParams.get('kind') === `eq.${row.kind}`).filter(row => !url.searchParams.has('record_id') || url.searchParams.get('record_id') === `eq.${row.record_id}`);
    return route.fulfill({ json: route.request().headers().accept?.includes('vnd.pgrst.object') ? rows[0] : rows });
  });
  await context.route('**/storage/v1/**', async route => {
    const request = route.request(), path = decodeURIComponent(new URL(request.url()).pathname).split('/wardrobe-photos/')[1];
    if (request.method() === 'POST') {
      const form = await new Response(request.postDataBuffer(), { headers: { 'content-type': request.headers()['content-type'] } }).formData();
      const file = form.get('');
      const blob = Buffer.from(await file.arrayBuffer());
      backend.photos.set(path, { blob, type: file.type });
      backend.uploads.push({ bytes: blob.length, type: file.type });
      return route.fulfill({ json: { Key: path } });
    }
    const photo = backend.photos.get(path);
    return photo ? route.fulfill({ body: photo.blob, contentType: photo.type }) : route.fulfill({ status: 404, json: { message: 'Missing photo' } });
  });
  return backend;
}
async function signIn(page) {
  await page.goto(app);
  await page.getByLabel('Email', { exact: true }).fill('closet@example.test');
  await page.getByLabel('Password', { exact: true }).fill('a-good-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your wardrobe.', exact: true })).toBeVisible();
}

test('sign-up confirmation, sign-in errors, password visibility, and reset links', async ({ page, context }, info) => {
  await mockCloud(context);
  await page.goto(app);
  await page.getByRole('button', { name: 'Create an account', exact: true }).click();
  await page.getByLabel('Your name').fill('Nico');
  await page.getByLabel('Email', { exact: true }).fill('closet@example.test');
  await page.getByLabel('Password', { exact: true }).fill('a-good-password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.screenshot({ path: info.outputPath('create-account.png'), fullPage: true });
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Check your email');
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).first().click();
  await expect(page.getByRole('alert')).toContainText('Invalid login credentials');
  await page.getByRole('button', { name: 'Forgot your password?' }).click();
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText('password reset link');
});

test('account sign-in, sync failure/retry, reload, and sign-out', async ({ page, context }) => {
  const backend = await mockCloud(context);
  await signIn(page);
  await expect(page.getByText('Make this wardrobe yours.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Your account' }).click();
  await expect(page.getByText('Your wardrobe is up to date.', { exact: true })).toBeVisible();
  backend.failWrites = true;
  await page.getByRole('combobox', { name: 'Currency' }).selectOption('JPY');
  await expect(page.getByRole('alert')).toContainText('Cloud unavailable', { timeout: 10000 });
  backend.failWrites = false;
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect(page.getByText('Your wardrobe is up to date.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Currency' })).toHaveValue('JPY');
  await page.goto('/');
  await page.getByRole('link', { name: 'Open the closet', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your wardrobe.', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/#overview$/);
  await page.getByRole('button', { name: 'Your account' }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
});

test('compressed private photos and wardrobe records reach a second device', async ({ page, context, browser }, info) => {
  const backend = await mockCloud(context);
  await signIn(page);
  await page.goto(`${app}#settings`);
  await page.getByRole('checkbox', { name: 'Remove backgrounds' }).click();
  await expect(page.getByRole('checkbox', { name: 'Remove backgrounds' })).not.toBeChecked();
  await page.getByRole('checkbox', { name: 'Suggest categories & tags' }).click();
  await expect(page.getByRole('checkbox', { name: 'Suggest categories & tags' })).not.toBeChecked();
  await page.goto(`${app}#overview`);
  await page.locator('input[type="file"]').setInputFiles('../design/test-fixtures/CC0-test-tshirt.jpg');
  await page.getByRole('button', { name: 'Keep this piece', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your wardrobe.', exact: true })).toBeVisible();
  await page.goto(`${app}#settings`);
  await expect.poll(() => [...backend.rows.values()].filter(row => row.kind === 'pieces' && !row.data.draft).length, { timeout: 20000 }).toBe(1);
  await expect(page.getByText('Your wardrobe is up to date.', { exact: true })).toBeVisible();
  expect(backend.uploads.length).toBeGreaterThan(0);
  expect(backend.uploads.every(photo => photo.bytes <= 163840 && photo.type === 'image/webp')).toBe(true);
  const second = await browser.newContext({ ...info.project.use });
  try {
    await mockCloud(second, backend);
    const phone = await second.newPage();
    await signIn(phone);
    await expect(phone.locator('.ca-page-heading').getByText('1 piece', { exact: true })).toBeVisible({ timeout: 15000 });
    await phone.locator('[data-piece-id]').click();
    await expect(phone.getByRole('dialog')).toBeVisible();
    const image = phone.getByRole('dialog').locator('.ca-photo img').first();
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
    const row = [...backend.rows.values()].find(value => value.kind === 'pieces');
    backend.rows.set(`pieces:${row.record_id}`, { ...row, data: { ...row.data, name: 'Renamed from another device' }, version: crypto.randomUUID() });
    await page.getByRole('button', { name: 'Sync now' }).click();
    await expect(page.getByText('Your wardrobe is up to date.', { exact: true })).toBeVisible();
    const local = await page.evaluate(owner => new Promise((resolve, reject) => {
      const request = indexedDB.open(`my-closet-user-${owner}`, 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result, all = db.transaction('pieces').objectStore('pieces').getAll();
        all.onsuccess = () => { const piece = all.result[0]; resolve({ name: piece.name, originalSize: piece.photos[0].original.size }); db.close(); };
        all.onerror = () => reject(all.error);
      };
    }), owner);
    expect(local.name).toBe('Renamed from another device');
    expect(local.originalSize).toBe((await stat('../design/test-fixtures/CC0-test-tshirt.jpg')).size);
  } finally { await second.close(); }
});

test('Google sign-in works from both account screens and returns to the wardrobe', async ({ page, context }) => {
  const backend = await mockCloud(context);
  await page.goto(`${app}#sign-up`);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('heading', { name: 'Your wardrobe.', exact: true })).toBeVisible();
  expect(backend.oauthRequest).toEqual({ provider: 'google', redirectTo: `http://127.0.0.1:4191${app}`, prompt: 'select_account' });
});
