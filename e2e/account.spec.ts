import { expect, test } from '@playwright/test';
import { drawPng, enter, PASSWORD, person, signUp, unique } from './helpers';

test('sign up, sign out and sign in again', async ({ page }) => {
  const name = unique('ann');
  await signUp(page, name);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/login');

  await page.getByLabel('Username').fill(name);
  await page.getByLabel('Password', { exact: true }).fill('wrong password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Wrong username or password',
  );

  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTitle('Your profile')).toContainText(name);
  await page.reload();
  await expect(page.getByTitle('Your profile')).toContainText(name);
});

test('sign-up explains what is wrong', async ({ page, browser }) => {
  const { username } = await person(browser, 'ann');
  await page.goto('/register');
  const submit = page.getByRole('button', { name: 'Create account' });
  const alert = page.getByRole('alert');

  await submit.click();
  await expect(alert).toHaveText('Enter your username and password.');
  await page.getByLabel('Username').fill('a b');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await submit.click();
  await expect(alert).toContainText('3 to 20 characters');
  await page.getByLabel('Username').fill(username.toUpperCase());
  await submit.click();
  await expect(alert).toContainText('at least 8 characters');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await submit.click();
  await expect(alert).toHaveText('That username is already taken');
});

test('a link to a room opens it after signing in', async ({ page }) => {
  await page.goto('/chat/garden');
  await expect(page).toHaveURL('/login');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.getByLabel('Username').fill(unique('ann'));
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/chat/garden');
});

test('an old or forged sign-in goes back to the sign-in page', async ({
  page,
}) => {
  await signUp(page, unique('ann'));
  await page.evaluate(() => {
    const key = 'realtime-chat.session';
    const saved = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...saved, token: 'x.y.z' }));
  });
  await page.reload();
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('status')).toContainText('sign-in has ended');
});

test('signing out in one tab signs out the other', async ({
  page,
  context,
}) => {
  await signUp(page, unique('ann'));
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByTitle('Your profile')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(second).toHaveURL('/login');
});

test('a profile picture is added at sign-up, changed and removed', async ({
  page,
  browser,
}) => {
  await page.goto('/register');
  const picture = await drawPng(page, 900, 500);
  const name = unique('ann');
  await signUp(page, name, picture);
  const mine = page.getByTitle('Your profile').locator('img');
  await expect(mine).toHaveJSProperty('naturalWidth', 256);

  const room = unique('pics');
  const bob = await person(browser, 'bob');
  await enter(bob.page, room);
  await enter(page, room);
  const seen = bob.page
    .getByRole('complementary', { name: 'People online' })
    .getByRole('listitem')
    .filter({ hasText: name })
    .locator('img');
  await expect(seen).toBeVisible();
  const first = await seen.getAttribute('src');

  await page.getByTitle('Your profile').click();
  await page.getByLabel('Profile picture').setInputFiles({
    name: 'b.png',
    mimeType: 'image/png',
    buffer: picture,
  });
  await expect(seen).not.toHaveAttribute('src', first!);
  await page.getByRole('button', { name: 'Remove picture' }).click();
  await expect(seen).toHaveCount(0);

  await page.getByLabel('Profile picture').setInputFiles({
    name: 'fake.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a picture'),
  });
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
    'not a picture',
  );
});
