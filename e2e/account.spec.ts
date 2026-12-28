import { expect, test } from '@playwright/test';
import {
  account,
  drawPng,
  enter,
  makeRoom,
  messagesIn,
  openAs,
  PASSWORD,
  passWelcome,
  person,
  say,
  signUp,
  signUpInstead,
  unique,
} from './helpers';

const NEW_PASSWORD = 'battery staple nine';

test('from the start page to an account, out and in again', async ({
  page,
}) => {
  const name = unique('ann');
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Talk with your people.' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Create an account' }).first().click();
  await page.getByLabel('Username').fill(name);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  // The code must be saved first; other pages lead back to it.
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as file' }).click();
  expect((await download).suggestedFilename()).toContain('recovery-code');
  await passWelcome(page);
  await expect(page).toHaveURL('/discover');

  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /^Sign out/ }).click();
  await expect(page).toHaveURL('/login');

  await page.getByLabel('Username').fill(name);
  await page.getByLabel('Password', { exact: true }).fill('wrong password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Wrong username or password',
  );
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
});

test('sign-up explains what is wrong', async ({ page }) => {
  const { username } = await account('ann');
  await page.goto('/register');
  const submit = page.getByRole('button', { name: 'Create account' });
  const password = page.getByLabel('Password', { exact: true });
  const alert = page.getByRole('alert');

  await submit.click();
  await expect(alert).toHaveText('Enter your username and password.');
  await page.getByLabel('Username').fill('a b');
  await password.fill('short');
  await submit.click();
  await expect(alert).toContainText('3 to 20 characters');
  await page.getByLabel('Username').fill(username.toUpperCase());
  await submit.click();
  await expect(alert).toContainText('at least 8 characters');
  await password.fill('password123');
  await submit.click();
  await expect(alert).toContainText(/guess|common|simple/i);
  await password.fill(PASSWORD);
  await submit.click();
  await expect(alert).toHaveText('That username is already taken');
});

test('a link to a room opens it after signing up', async ({ page }) => {
  const room = await makeRoom(await account('bob'));
  await page.goto(`/chat/${room}`);
  await expect(page).toHaveURL('/login');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await signUpInstead(page);
  await expect(page).toHaveURL(`/chat/${room}`);
});

test('the recovery code sets a new password once', async ({ page }) => {
  const ann = await account('ann');
  const recover = async (code: string) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot your password?' }).click();
    // The sign-in page has a username field too.
    await expect(page.getByRole('heading')).toHaveText('Reset your password');
    await page.getByLabel('Username').fill(ann.username);
    await page.getByLabel('Recovery code').fill(code);
    await page.getByLabel('New password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Set new password' }).click();
  };
  await recover(ann.code.toLowerCase());
  await expect(page.getByRole('heading')).toContainText('Welcome back');
  expect(await passWelcome(page)).not.toBe(ann.code);
  await expect(page.getByRole('heading', { name: 'Chats' })).toBeVisible();

  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /^Sign out/ }).click();
  await recover(ann.code);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL('/recover');
});

test('an old or forged sign-in goes back to the sign-in page', async ({
  page,
}) => {
  const ann = await account('ann');
  await openAs(page, ann);
  await page.evaluate(() => {
    const key = 'realtime-chat.session';
    const saved = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...saved, token: 'x.y.z' }));
  });
  await page.reload();
  await expect(page).toHaveURL('/login');
  await expect(page.getByText('sign-in has ended')).toBeVisible();
});

test('signing out in one tab signs out the other', async ({
  page,
  context,
}) => {
  await openAs(page, await account('ann'), '/settings');
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByRole('heading', { name: 'Chats' })).toBeVisible();
  await page.getByRole('button', { name: /^Sign out/ }).click();
  await expect(second.getByRole('link', { name: 'Sign in' })).toBeVisible();
});

test('other devices can be signed out, also by a new password', async ({
  page,
  browser,
}) => {
  const ann = await account('ann');
  await openAs(page, ann, '/settings/account');
  const signInElsewhere = async () => {
    const other = await (await browser.newContext()).newPage();
    await other.goto('/login');
    await other.getByLabel('Username').fill(ann.username);
    await other.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await other.getByRole('button', { name: 'Sign in' }).click();
    await expect(other.getByRole('heading', { name: 'Chats' })).toBeVisible();
    return other;
  };
  const phone = await signInElsewhere();
  await page.reload();
  const devices = page.getByRole('region', { name: 'Where you are signed in' });
  await expect(devices.getByRole('listitem')).toHaveCount(2);
  await devices.getByRole('button', { name: /^Sign out Chrome/ }).click();
  await expect(phone).toHaveURL('/login');
  await expect(devices.getByRole('listitem')).toHaveCount(1);

  const tablet = await signInElsewhere();
  const form = page.getByRole('region', { name: 'Password' });
  await form.getByLabel('Current password').fill('not this one');
  await form.getByLabel('New password').fill(NEW_PASSWORD);
  await form.getByRole('button', { name: 'Change password' }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await form.getByLabel('Current password').fill(PASSWORD);
  await form.getByRole('button', { name: 'Change password' }).click();
  await expect(tablet).toHaveURL('/login');
  await page.reload();
  await expect(devices).toContainText('This device');
});

test('a changed profile is seen by the others straight away', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann', '/settings/profile'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(bob, [ann]);
  await enter(bob.page, room);
  await ann.api('POST', '/chat/send', { room, content: 'Hello' });
  const messages = messagesIn(bob.page);
  await expect(messages).toContainText(ann.username);

  await ann.page.getByLabel('Name').fill('Ann Lee');
  await ann.page.getByLabel('Status').fill('On a train');
  await ann.page.getByLabel('About you').fill('Likes maps.');
  await ann.page.getByRole('button', { name: 'Save profile' }).click();
  await expect(messages).toContainText('Ann Lee');
  const picture = await drawPng(ann.page, 900, 500);
  await ann.page.getByLabel('Add a picture').setInputFiles({
    name: 'me.png',
    mimeType: 'image/png',
    buffer: picture,
  });
  const button = messages.getByRole('button', { name: 'About Ann Lee' });
  await expect(button.locator('img')).toHaveJSProperty('naturalWidth', 256);
  await button.click();
  const card = bob.page.getByRole('dialog', { name: 'Ann Lee' });
  await expect(card).toContainText('On a train');
  await expect(card).toContainText('Likes maps.');
  await bob.page.keyboard.press('Escape');

  await ann.page.getByRole('button', { name: 'Remove' }).click();
  await expect(button.locator('img')).toHaveCount(0);
  await ann.page.getByLabel('Add a picture').setInputFiles({
    name: 'fake.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a picture'),
  });
  await expect(ann.page.getByRole('alert')).toContainText('not a picture');
});

test('a picture can be added while signing up', async ({ page }) => {
  await page.goto('/register');
  await signUp(page, unique('ann'), await drawPng(page, 900, 500));
  await expect(
    page.getByRole('link', { name: 'Settings', exact: true }).locator('img'),
  ).toHaveJSProperty('naturalWidth', 256);
});

test('deleting an account takes the name off its messages', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(bob, [ann]);
  await enter(ann.page, room);
  await say(ann.page, 'I was here');
  await expect(messagesIn(ann.page).getByText('Sent')).toBeVisible();

  await ann.page.goto('/settings/account');
  await ann.page.getByRole('button', { name: 'Delete my account' }).click();
  const dialog = ann.page.getByRole('dialog');
  await dialog.getByLabel('Your password').fill('wrong one here');
  await dialog.getByRole('button', { name: 'Delete for good' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByLabel('Your password').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Delete for good' }).click();
  await expect(ann.page.getByText('Your account is deleted.')).toBeVisible();

  await enter(bob.page, room);
  await expect(messagesIn(bob.page)).toContainText('Deleted account');
  await expect(messagesIn(bob.page)).toContainText('I was here');
  await expect(messagesIn(bob.page)).not.toContainText(ann.username);
});

test('saving a profile does not undo changes from another device', async ({
  page,
}) => {
  const ann = await account('ann');
  await ann.api('PATCH', '/users/me', { name: 'Ann Lee', status: 'Away' });
  // This browser still has the old profile.
  await openAs(page, ann, '/settings/profile');
  await expect(page.getByLabel('Status')).toHaveValue('Away');
  await page.getByLabel('About you').fill('Likes maps.');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();
  expect(await ann.api('GET', '/auth/me')).toMatchObject({
    name: 'Ann Lee',
    status: 'Away',
    bio: 'Likes maps.',
  });
});

test('a new recovery code replaces the old one', async ({ page }) => {
  const ann = await account('ann');
  await openAs(page, ann, '/settings/account');
  await page.getByRole('button', { name: 'Make a new code' }).click();
  await page.getByLabel('Your password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Make new code' }).click();
  const code = await page.getByTestId('recovery-code').innerText();
  const recover = (used: string) =>
    ann.api('POST', '/auth/recover', {
      username: ann.username,
      code: used,
      password: NEW_PASSWORD,
    });
  await expect(recover(ann.code)).rejects.toThrow();
  await recover(code);
  // That also ends this sign-in.
  await expect(page).toHaveURL('/login');
});
