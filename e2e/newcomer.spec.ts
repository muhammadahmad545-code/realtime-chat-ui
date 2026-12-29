import { expect, test } from '@playwright/test';
import {
  account,
  box,
  makeRoom,
  openAs,
  PASSWORD,
  signOut,
  unique,
} from './helpers';

/** What somebody notices in the first days. */

test('an invitation is above your chats, also when there are none', async ({
  page,
}) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  await openAs(page, bob);
  await expect(page.getByText('Nothing here yet.')).toBeVisible();
  const invite = async () => {
    const room = await makeRoom(ann);
    await ann.api('POST', `/rooms/${room}/invitations`, {
      username: bob.username,
    });
    return room;
  };
  const room = await invite();
  const chats = page.getByRole('region', { name: 'Your chats' });
  const hint = chats.getByRole('link', { name: /invite/ });
  await expect(hint).toHaveText(`${ann.username} invites you to ${room}`);
  await invite();
  await expect(hint).toHaveText('You are invited to 2 groups');
  await hint.click();
  await page.getByRole('button', { name: 'No thanks' }).first().click();
  const join = page.getByRole('button', { name: 'Join', exact: true });
  await expect(join).toHaveCount(1);
  await join.click();
  await expect(box(page)).toBeVisible();
  await expect(hint).toHaveCount(0);
});

test('nobody signs out by accident or loses what they wrote', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await box(page).fill('Not finished');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Sign out/ }).click();
  const question = page.getByRole('dialog', { name: 'Sign out now?' });
  await expect(question).toContainText('did not send yet would be lost');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('link', { name: 'Chats', exact: true }).click();
  await expect(box(page)).toHaveValue('Not finished');
  await box(page).fill('');
  await page.getByRole('link', { name: 'Settings' }).click();
  await signOut(page);
  await expect(page).toHaveURL('/login');
});

test('everybody can read what happens with their data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'What happens with your data' }).click();
  const title = page.getByRole('heading', { name: /happens with your data/ });
  await expect(title).toBeVisible();
  await expect(page.getByText('not end-to-end encrypted')).toBeVisible();
  await page.getByRole('link', { name: 'Back to the home page' }).click();

  // Reading it while signing up does not empty the form.
  await page.goto('/register');
  await page.getByLabel('Username').fill('somebody');
  const opened = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'What happens with your data' }).click();
  await expect(
    (await opened).getByRole('heading', { name: /happens with your data/ }),
  ).toBeVisible();
  await expect(page.getByLabel('Username')).toHaveValue('somebody');

  await openAs(page, await account('ann'), '/settings');
  await page
    .getByRole('link', { name: /^What happens with your data/ })
    .click();
  await page.getByRole('button', { name: 'Back to settings' }).click();
  await expect(page).toHaveURL('/settings');
});

test('the name of a deleted account stays taken', async ({ page }) => {
  const ann = await account('ann');
  await ann.api('POST', '/users/me/delete', { password: PASSWORD });
  await page.goto('/register');
  await page.getByLabel('Username').fill(ann.username);
  await expect(
    page.getByText(`@${ann.username} is already taken.`),
  ).toBeVisible();
  await page.getByLabel('Username').fill(unique('ann'));
  await expect(page.getByText(/is free$/)).toBeVisible();
});

test('who knows nobody yet is told what to do', async ({ page }) => {
  await openAs(page, await account('ann'));
  await page.getByRole('button', { name: 'New chat' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New chat' });
  await expect(dialog).toContainText('You do not know anybody here yet.');
  await dialog.getByRole('link', { name: 'Invite a friend' }).click();
  await expect(page).toHaveURL('/settings/invite');
});
