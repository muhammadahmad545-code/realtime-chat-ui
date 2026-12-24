import { expect, test } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  enter,
  joinButton,
  makeRoom,
  messagesIn,
  openAs,
  openPanel,
  person,
  roomLink,
  say,
  signUpInstead,
  unique,
} from './helpers';

test('make a public room; someone finds and joins it', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann', '/discover'),
    person(browser, 'bob', '/discover'),
  ]);
  const name = unique('Film Night');
  const room = name.toLowerCase().replace(' ', '-');
  await ann.page.getByRole('button', { name: 'Create a room' }).click();
  const dialog = ann.page.getByRole('dialog', { name: 'Create a room' });
  await dialog.getByRole('button', { name: 'Create room' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('What is it about?').fill('One film every Friday');
  await dialog.getByText('🎬').click();
  await dialog.getByRole('button', { name: 'Create room' }).click();
  await expect(ann.page).toHaveURL(`/chat/${room}`);
  await expect(
    ann.page.getByRole('heading', { name: `#${room}` }).first(),
  ).toBeVisible();

  await bob.page.getByRole('searchbox').fill(room);
  await bob.page.getByRole('button', { name: `Join #${room}` }).click();
  await say(bob.page, 'Hello');
  await expect(messagesIn(ann.page).getByText('Hello')).toBeVisible();

  // The same name cannot be used twice.
  await bob.page.goto('/discover');
  await bob.page.getByRole('button', { name: 'Create a room' }).click();
  await dialogName(bob.page).fill(room);
  await bob.page.getByRole('button', { name: 'Create room' }).click();
  await expect(bob.page.getByRole('alert')).toContainText('already taken');
});
const dialogName = (page: import('@playwright/test').Page) =>
  page.getByRole('dialog').getByLabel('Name');

test('a private room is hidden until you are invited', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [], { visibility: 'private' });
  await bob.page.goto('/discover');
  await bob.page.getByRole('searchbox').fill(room);
  await expect(
    bob.page.getByRole('heading', { name: /No public room matches/ }),
  ).toBeVisible();
  await bob.page.goto(`/chat/${room}`);
  await expect(
    bob.page.getByRole('heading', { name: `There is no #${room}` }),
  ).toBeVisible();

  await enter(ann.page, room);
  await openPanel(ann.page, /^People, /);
  await ann.page.getByLabel('Invite someone').fill(bob.username);
  await ann.page
    .getByRole('button', { name: `Invite ${bob.username}` })
    .click();
  const inbox = bob.page.getByRole('link', { name: /Inbox/ });
  await expect(inbox).toContainText('1 new');
  await inbox.click();
  await bob.page.getByRole('button', { name: 'Join' }).click();
  await expect(bob.page).toHaveURL(`/chat/${room}`);
  await say(bob.page, 'Thanks');
  await expect(messagesIn(ann.page).getByText('Thanks')).toBeVisible();
});

test('an invitation link works for a new person until it is replaced', async ({
  browser,
  page,
}) => {
  const ann = await person(browser, 'ann');
  const room = await makeRoom(ann, [], { visibility: 'private' });
  await enter(ann.page, room);
  await openPanel(ann.page, /^People, /);
  const field = ann.page.getByLabel('Invitation link');
  await expect(field).toHaveValue(/\/invite\/.{22}$/);
  const link = await field.inputValue();

  await page.goto(link);
  await signUpInstead(page);
  await expect(page.getByRole('heading', { name: `#${room}` })).toBeVisible();
  await page.getByRole('button', { name: 'Join the room' }).click();
  await expect(page).toHaveURL(`/chat/${room}`);
  await expect(
    ann.page.getByRole('button', { name: 'People, 2 online' }),
  ).toBeVisible();

  await ann.page.getByRole('button', { name: 'Make a new link' }).click();
  await ann.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Make new link' })
    .click();
  await expect(field).not.toHaveValue(link);
  const bob = await person(browser, 'bob');
  await bob.page.goto(link);
  await expect(
    bob.page.getByRole('heading', { name: 'This invitation does not work' }),
  ).toBeVisible();
});

test('a full room says so', async ({ page }) => {
  const [ann, bob, cat] = await Promise.all([
    account('ann'),
    account('bob'),
    account('cat'),
  ]);
  const room = await makeRoom(ann, [bob], { capacity: 2 });
  await openAs(page, cat, '/discover');
  await page.getByRole('searchbox').fill(room);
  await expect(
    page.getByRole('button', { name: `Full: #${room}` }),
  ).toBeDisabled();
  await page.goto(`/chat/${room}`);
  await joinButton(page).click();
  await expect(page.getByRole('alert')).toContainText('This room is full');

  await bob.api('POST', `/rooms/${room}/leave`);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(box(page)).toBeVisible();
});

test('the owner picks admins, mutes, removes and bans', async ({ browser }) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
    person(browser, 'cat'),
  ]);
  const room = await makeRoom(ann, [bob, cat]);
  await Promise.all([ann, bob, cat].map(({ page }) => enter(page, room)));
  await openPanel(ann.page, /^People, /);
  const panel = ann.page.getByRole('complementary', { name: 'Room details' });
  const card = ann.page.getByRole('dialog');

  await panel.getByRole('button', { name: new RegExp(bob.username) }).click();
  await card.getByRole('button', { name: 'Make admin' }).click();
  await expect(
    card.getByRole('button', { name: 'Remove as admin' }),
  ).toBeVisible();
  await card.getByRole('button', { name: 'Close' }).click();

  // The new admin can use it at once, without reloading.
  await openPanel(bob.page, /^People, /);
  await bob.page
    .getByRole('complementary', { name: 'Room details' })
    .getByRole('button', { name: new RegExp(cat.username) })
    .click();
  await bob.page.getByLabel(/^Mute/).selectOption({ label: '10 minutes' });
  await bob.page.getByRole('button', { name: `Mute ${cat.username}` }).click();
  await expect(cat.page.getByText('An admin has muted you')).toBeVisible();
  await expect(box(cat.page)).toHaveCount(0);
  await bob.page.getByRole('button', { name: 'Unmute' }).click();
  await expect(box(cat.page)).toBeVisible();

  await bob.page.getByRole('button', { name: 'Ban' }).click();
  await bob.page
    .getByRole('dialog', { name: `Ban ${cat.username}?` })
    .getByRole('button', { name: 'Ban' })
    .click();
  await expect(cat.page).toHaveURL('/');
  await expect(cat.page.getByRole('status').last()).toContainText(
    'removed for good',
  );
  await expect(roomLink(cat.page, room)).toHaveCount(0);
  await cat.page.goto(`/chat/${room}`);
  await joinButton(cat.page).click();
  await expect(cat.page.getByRole('alert')).toContainText('You were removed');

  await panel.getByRole('button', { name: 'Room', exact: true }).click();
  await panel
    .getByRole('button', { name: `Allow ${cat.username} again` })
    .click();
  await expect(ann.page.getByRole('status').last()).toContainText(
    'may come back',
  );
  await cat.page.getByRole('button', { name: 'Try again' }).click();
  await expect(box(cat.page)).toBeVisible();
});

test('a reported message reaches the people who run the room', async ({
  browser,
}) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
    account('cat'),
  ]);
  const room = await makeRoom(ann, [bob, cat]);
  await cat.api('POST', '/chat/send', { room, content: 'Buy my coins' });
  await enter(bob.page, room);
  const menu = await actionsFor(bob.page, 'Buy my coins');
  await menu.getByRole('button', { name: 'Report' }).click();
  await bob.page.getByLabel('What is wrong with it?').fill('Advertising');
  await bob.page.getByRole('button', { name: 'Send report' }).click();
  await expect(bob.page.getByRole('status').last()).toContainText('Reported');

  await ann.page.getByRole('link', { name: /Inbox/ }).click();
  await expect(ann.page.getByRole('main')).toContainText('reported a message');
  await enter(ann.page, room);
  await openPanel(ann.page, 'About this room');
  await expect(ann.page.getByText('Advertising')).toBeVisible();
  const remove = await actionsFor(ann.page, 'Buy my coins');
  await remove.getByRole('button', { name: 'Delete' }).click();
  await ann.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(messagesIn(bob.page).getByText('Message deleted')).toBeVisible();
});

test('settings, leaving and deleting a room', async ({ browser }) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
    person(browser, 'cat'),
  ]);
  const room = await makeRoom(ann, [bob, cat]);
  await Promise.all([ann, bob, cat].map(({ page }) => enter(page, room)));
  await openPanel(ann.page, 'About this room');
  await ann.page.getByLabel('What is it about?').fill('Now with a topic');
  await ann.page
    .getByRole('radio', { name: /^Private/ })
    .check({ force: true });
  await ann.page.getByRole('button', { name: 'Save' }).click();
  await expect(bob.page.getByText('Now with a topic')).toBeVisible();
  await expect(roomLink(bob.page, room).getByLabel('Private')).toBeVisible();

  await openPanel(bob.page, 'About this room');
  await expect(bob.page.getByRole('button', { name: 'Save' })).toHaveCount(0);
  await bob.page.getByRole('button', { name: 'Leave this room' }).click();
  await bob.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Leave' })
    .click();
  await expect(bob.page).toHaveURL('/');
  await expect(roomLink(bob.page, room)).toHaveCount(0);

  await ann.page.getByRole('button', { name: 'Delete this room' }).click();
  await ann.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete room' })
    .click();
  await expect(ann.page).toHaveURL('/');
  await expect(cat.page).toHaveURL('/');
  await expect(cat.page.getByRole('status').last()).toContainText('deleted');
});

test('hand a room over, and turn an invitation down', async ({ browser }) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
    account('cat'),
  ]);
  const room = await makeRoom(ann, [cat]);
  await ann.api('POST', `/rooms/${room}/invitations`, {
    username: bob.username,
  });
  await bob.page.getByRole('link', { name: /Inbox/ }).click();
  await bob.page.getByRole('button', { name: 'No thanks' }).click();
  await expect(bob.page.getByText('Nothing here yet')).toBeVisible();

  await enter(ann.page, room);
  await openPanel(ann.page, /^People, /);
  await ann.page
    .getByRole('complementary', { name: 'Room details' })
    .getByRole('button', { name: new RegExp(cat.username) })
    .click();
  await ann.page.getByRole('button', { name: 'Make owner' }).click();
  await ann.page
    .getByRole('dialog', { name: `Make ${cat.username} the owner?` })
    .getByRole('button', { name: 'Make owner' })
    .click();
  await openPanel(ann.page, 'About this room');
  await expect(
    ann.page.getByRole('button', { name: 'Leave this room' }),
  ).toBeVisible();
  expect(await cat.api('GET', `/rooms/${room}`)).toMatchObject({
    role: 'owner',
  });
});
