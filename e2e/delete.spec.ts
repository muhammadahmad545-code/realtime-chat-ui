import { expect, test, type Page } from '@playwright/test';
import {
  account,
  makeRoom,
  messagesIn,
  person,
  roomLink,
  say,
} from './helpers';

const confirm = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
/** The three dots of a chat on the list. */
async function listMenu(page: Page, name: string) {
  await roomLink(page, name).hover();
  await page.getByRole('button', { name: `Actions for ${name}` }).click();
}
const search = (page: Page) => page.getByLabel('Search chats and messages');

test('a direct chat is deleted from the list for one person only', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.api('POST', '/chat/send', { room: name, content: 'Old words' });
  await Promise.all([
    roomLink(ann.page, bob.username).click(),
    roomLink(bob.page, ann.username).click(),
  ]);
  await expect(messagesIn(bob.page).getByText('Old words')).toBeVisible();
  // Bob has it open in a second window as well.
  const second = await bob.page.context().newPage();
  await second.goto(`/chat/${name}`);
  await expect(messagesIn(second).getByText('Old words')).toBeVisible();

  await listMenu(bob.page, ann.username);
  await bob.page.getByRole('button', { name: 'Delete chat for me' }).click();
  await confirm(bob.page, 'Cancel');
  await expect(roomLink(bob.page, ann.username)).toBeVisible();
  await listMenu(bob.page, ann.username);
  await bob.page.getByRole('button', { name: 'Delete chat for me' }).click();
  await confirm(bob.page, 'Delete for me');
  await expect(bob.page).toHaveURL('/');
  await expect(roomLink(bob.page, ann.username)).toHaveCount(0);
  await expect(messagesIn(second).getByText('Old words')).toHaveCount(0);

  // Ann notices nothing.
  await expect(messagesIn(ann.page).getByText('Old words')).toBeVisible();
  await expect(roomLink(ann.page, bob.username)).toBeVisible();

  // It can be found, and it is empty.
  await search(bob.page).fill(ann.username);
  await roomLink(bob.page, ann.username).click();
  await expect(messagesIn(bob.page).getByText('Old words')).toHaveCount(0);
  await bob.page.goto('/');

  // Only what is new comes back, also after loading the page again.
  await say(ann.page, 'New words');
  await expect(roomLink(bob.page, ann.username)).toContainText('New words');
  await roomLink(bob.page, ann.username).click();
  await expect(messagesIn(bob.page).getByText('New words')).toBeVisible();
  await bob.page.reload();
  await expect(messagesIn(bob.page).getByText('New words')).toBeVisible();
  await expect(messagesIn(bob.page).getByText('Old words')).toHaveCount(0);
});

test('a group is deleted from the list, left, or deleted for everyone', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  const menu = async (page: Page, choice: string) => {
    await listMenu(page, room);
    await page.getByRole('button', { name: choice }).click();
  };
  await ann.api('POST', '/chat/send', { room, content: 'Old words' });
  await expect(roomLink(ann.page, room)).toContainText('Old words');

  // The owner stays the owner, and Bob keeps everything.
  await menu(ann.page, 'Delete chat for me');
  await confirm(ann.page, 'Delete for me');
  await expect(roomLink(ann.page, room)).toHaveCount(0);
  await expect(roomLink(bob.page, room)).toContainText('Old words');
  await ann.page.reload();
  await search(ann.page).fill(room);
  await expect(roomLink(ann.page, room)).toBeVisible();
  await search(ann.page).fill('');
  await bob.api('POST', '/chat/send', { room, content: 'New words' });
  await expect(roomLink(ann.page, room)).toContainText('New words');

  await menu(bob.page, 'Leave group');
  await confirm(bob.page, 'Leave');
  await expect(roomLink(bob.page, room)).toHaveCount(0);
  await bob.api('POST', `/rooms/${room}/join`);
  await expect(roomLink(bob.page, room)).toBeVisible();

  await menu(ann.page, 'Delete for everyone');
  await confirm(ann.page, 'Delete group');
  await expect(roomLink(ann.page, room)).toHaveCount(0);
  await expect(roomLink(bob.page, room)).toHaveCount(0);
});

test('the right mouse button opens the actions too', async ({ browser }) => {
  const { page, ...ann } = await person(browser, 'ann');
  const room = await makeRoom(ann);
  await roomLink(page, room).click({ button: 'right' });
  await page.getByRole('button', { name: 'Keep at the top' }).click();
  await expect(
    roomLink(page, room).getByLabel('Kept at the top'),
  ).toBeVisible();
  // The next click is an ordinary one.
  await roomLink(page, room).click();
  await expect(page).toHaveURL(`/chat/${room}`);
});

test('a muted chat stays quiet when it comes back', async ({ browser }) => {
  const [{ page, ...ann }, bob] = await Promise.all([
    person(browser, 'ann'),
    account('bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await ann.api('PATCH', `/rooms/${room}/me`, { notify: 'off' });
  await ann.api('POST', `/rooms/${room}/clear`);
  await expect(roomLink(page, room)).toHaveCount(0);
  await bob.api('POST', '/chat/send', { room, content: 'Hello' });
  await expect(roomLink(page, room).getByLabel('Muted')).toBeVisible();
});
