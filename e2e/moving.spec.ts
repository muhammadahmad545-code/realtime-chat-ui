import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  makeRoom,
  messagesIn,
  live,
  openAs,
  roomLink,
  unique,
} from './helpers';

/** Moving around: every page has a way back, and nothing is lost on the way. */

const panelOf = (page: Page) =>
  page.getByRole('complementary', { name: 'Group info' });
const people = (page: Page) =>
  page.getByRole('button', { name: /^Members, \d+ online/ });

for (const width of [1360, 1000]) {
  test(`the side panel closes with a click anywhere else, at ${width} pixels`, async ({
    page,
  }) => {
    const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
    const room = await makeRoom(ann, [bob]);
    const other = await makeRoom(ann);
    await bob.api('POST', '/chat/send', { room, content: 'Good morning' });
    await page.setViewportSize({ width, height: 800 });
    await openAs(page, ann, '/activity');
    await page.goto(`/chat/${room}`);
    await live(page);
    const panel = panelOf(page);
    await expect(panel).toHaveCount(0);

    await people(page).click();
    await expect(panel).toBeVisible();
    // Inside it stays open, also in a dialog on top of it.
    await panel.getByRole('button', { name: 'Back to group info' }).click();
    await panel.getByRole('button', { name: 'Pinned messages' }).click();
    await panel.getByText('Nothing is pinned yet').click();
    await panel.getByRole('button', { name: 'Back to group info' }).click();
    await panel.getByRole('button', { name: new RegExp(bob.username) }).click();
    await page.mouse.click(5, 5);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(panel).toBeVisible();

    await messagesIn(page).getByText('Good morning').click();
    await expect(panel).toHaveCount(0);
    await expect(page).toHaveURL(`/chat/${room}`);

    // The click also does what it is meant for.
    await people(page).click();
    await expect(panel).toBeVisible();
    await box(page).click({ position: { x: 10, y: 20 } });
    await expect(panel).toHaveCount(0);
    await expect(box(page)).toBeFocused();

    await people(page).click();
    await expect(panel).toBeVisible();
    await roomLink(page, other).click();
    await expect(page).toHaveURL(`/chat/${other}`);
    await expect(panel).toHaveCount(0);

    await people(page).click();
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(people(page)).toBeFocused();
  });
}

test('every page leads back to where you were', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await live(page);
  const back = (to: string) =>
    page.getByRole('button', { name: `Back to ${to}`, exact: true });
  const menu = (name: string) =>
    page.getByRole('link', { name, exact: true }).click();

  await menu('Discover');
  // Nobody presses the next one before the page is there.
  await expect(back(room)).toBeVisible();
  await menu('Settings');
  await expect(back('Discover')).toBeVisible();
  // Pressing the page you are on does not count as coming from it.
  await menu('Settings');
  await back('Discover').click();
  await expect(page).toHaveURL('/discover');
  await back(`${room}`).click();
  await expect(page).toHaveURL(`/chat/${room}`);

  // "Chats" brings back the open chat instead of an empty page.
  await menu('Activity');
  await menu('Chats');
  await expect(page).toHaveURL(`/chat/${room}`);
  await menu('Chats');
  await expect(page).toHaveURL(`/chat/${room}`);
  // The logo leads to the home page, and "Chats" back to the chat.
  await menu('Home page');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: /^Good / })).toBeVisible();
  await menu('Chats');
  await expect(page).toHaveURL(`/chat/${room}`);

  // Opened directly there is no page before it, but still a way out.
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Back to your chats' }).click();
  await expect(roomLink(page, room)).toBeVisible();
});

test('a search is still there when you come back', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await ann.api('POST', '/chat/send', { room, content: 'Bring the ladder' });
  await openAs(page, ann, '/discover');
  await page.getByRole('searchbox').fill(room);
  await expect(page).toHaveURL(`/discover?q=${room}`);
  await expect(
    page.getByRole('list', { name: 'Public groups' }).getByRole('listitem'),
  ).toHaveCount(1);
  // Your own room opens from anywhere on its row.
  const row = (await page
    .getByRole('heading', { name: `${room}` })
    .boundingBox())!;
  await page.mouse.click(row.x + 5, row.y + 5);
  await expect(page).toHaveURL(`/chat/${room}`);
  await page.goBack();
  await expect(page.getByRole('searchbox')).toHaveValue(room);

  // The list of chats is whole again after opening what was found.
  await page.goto('/');
  const chats = page.getByRole('searchbox', {
    name: 'Search chats and messages',
  });
  await chats.fill(room);
  await roomLink(page, room).click();
  await expect(chats).toHaveValue('');

  // Looking at one result keeps the others.
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.getByRole('button', { name: 'Search messages' }).click();
  const search = page.getByRole('searchbox', { name: `Search in ${room}` });
  await expect(search).toBeFocused();
  await search.fill('ladder');
  await panelOf(page)
    .getByRole('button', { name: /Bring the ladder/ })
    .click();
  await expect(panelOf(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Search messages' }).click();
  await expect(search).toHaveValue('ladder');
});

test('joining a room right after typing its name leads into it', async ({
  page,
}) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(bob);
  await openAs(page, ann, '/discover');
  const join = page.getByRole('button', { name: `Join ${room}` });
  await page.getByRole('searchbox').fill(room);
  await expect(join).toBeVisible();
  await expect(page).toHaveURL(`/discover?q=${room}`);
  // The chat page takes a moment to load, longer than the search waits.
  await page.route(/assets\/ChatPage/, async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.continue();
  });
  await page.getByRole('searchbox').fill(room.slice(0, -1));
  await join.click();
  await expect(box(page)).toBeVisible();
  await expect(page).toHaveURL(`/chat/${room}`);
});

test('what you typed in a form is not lost', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, '/settings/profile');
  const save = page.getByRole('button', { name: 'Save profile' });
  await expect(save).toBeDisabled();
  await page.getByLabel('Status').fill('On a train');
  await expect(page.getByText('Not saved yet')).toBeVisible();
  await page.getByRole('link', { name: 'Activity' }).click();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('link', { name: new RegExp(ann.username) }).click();
  await expect(page.getByLabel('Status')).toHaveValue('On a train');
  await save.click();
  await expect(page.getByText('Not saved yet')).toHaveCount(0);
  await expect(page.getByLabel('Status')).toHaveValue('On a train');
  await page.getByLabel('Status').fill('Something else');
  await page.getByRole('button', { name: 'Undo changes' }).click();
  await expect(page.getByLabel('Status')).toHaveValue('On a train');

  // A click next to the panel closes it, but keeps the half-written text.
  await page.goto(`/chat/${room}`);
  await live(page);
  const about = page.getByRole('button', { name: /^Group info: / });
  const edit = panelOf(page).getByRole('button', { name: /^Group settings/ });
  await about.click();
  await edit.click();
  const topic = panelOf(page).getByLabel('What is it about?');
  await topic.fill('Ladders and paint');
  await page
    .getByRole('region', { name: 'Messages' })
    .click({ position: { x: 20, y: 20 } });
  await expect(panelOf(page)).toHaveCount(0);
  await about.click();
  await edit.click();
  await expect(topic).toHaveValue('Ladders and paint');
  await panelOf(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Not saved yet')).toHaveCount(0);
  await expect(topic).toHaveValue('Ladders and paint');
});

test('a dialog does not close by accident', async ({ page }) => {
  const ann = await account('ann');
  await openAs(page, ann);
  await page.getByRole('button', { name: 'New group' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New group' });
  // Nothing typed: a click next to it is enough.
  await page.mouse.click(5, 5);
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'New group' }).first().click();
  const topic = dialog.getByLabel('What is it about?');
  await topic.fill('A long text');
  // Selecting the text and letting go outside.
  const field = (await topic.boundingBox())!;
  await page.mouse.move(field.x + 60, field.y + 10);
  await page.mouse.down();
  await page.mouse.move(20, field.y + 10, { steps: 4 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);

  await page.mouse.click(5, 5);
  await page.getByRole('button', { name: 'Keep writing' }).click();
  await expect(topic).toHaveValue('A long text');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Close anyway' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a new recovery code is not closed before it is saved', async ({
  page,
}) => {
  const ann = await account('ann');
  await openAs(page, ann, '/settings/account');
  await page.getByRole('button', { name: 'Make a new code' }).click();
  await page.getByLabel('Your password').fill('correct horse');
  await page.getByRole('button', { name: 'Make new code' }).click();
  const code = page.getByTestId('recovery-code');
  await expect(code).toBeVisible();
  await page.mouse.click(5, 5);
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(code).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Yes, I saved it' }).click();
  await expect(code).toHaveCount(0);
});

test('a name in a message leads to the person', async ({ page }) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob]);
  await bob.api('POST', '/chat/send', {
    room,
    content: `Ask @${ann.username}`,
  });
  await openAs(page, ann, `/chat/${room}`);
  await live(page);
  const messages = messagesIn(page);
  const card = page.getByRole('dialog');
  await messages
    .getByRole('button', { name: bob.username, exact: true })
    .click();
  await expect(card).toContainText(`@${bob.username}`);
  await page.keyboard.press('Escape');
  await messages.getByRole('button', { name: `@${ann.username}` }).click();
  await expect(
    card.getByRole('link', { name: 'Edit your profile' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  // Escape closes one thing at a time.
  await people(page).click();
  await box(page).fill('');
  await actionsFor(page, 'Ask');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('an invitation can wait', async ({ page }) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(bob, [], { visibility: 'private' });
  const { code } = await bob.api<{ code: string }>(
    'GET',
    `/rooms/${room}/invite`,
  );
  await openAs(page, ann, `/invite/${code}`);
  await page.getByRole('link', { name: 'Not now' }).click();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
});

test('you can write again as soon as a mute is over', async ({ page }) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob], { description: unique('about') });
  const path = `/rooms/${room}/members/${bob.username}`;
  await ann.api('PATCH', path, { muteMinutes: 7 * 24 * 60 });
  await openAs(page, bob, `/chat/${room}`);
  // A week from now, so the hour alone would be misleading.
  const day = new Date(Date.now() + 7 * 24 * 60 * 60_000);
  await expect(page.getByText(/An admin has muted you until/)).toContainText(
    day.toLocaleDateString('en-US', { weekday: 'long' }),
  );

  // The shortest mute is ten minutes; pretend it is about to end.
  await page.route(`**/rooms/${room}`, async (route) => {
    const response = await route.fetch();
    const details = (await response.json()) as Record<string, unknown>;
    const mutedUntil = new Date(Date.now() + 3000).toISOString();
    await route.fulfill({ response, json: { ...details, mutedUntil } });
  });
  await page.reload();
  await expect(page.getByText(/An admin has muted you until/)).toBeVisible();
  await expect(box(page)).toBeVisible();
});

test('a person in the search can be pressed anywhere', async ({ page }) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  await openAs(page, ann);
  await page.getByRole('button', { name: 'New chat' }).first().click();
  await page.getByRole('searchbox').fill(bob.username);
  const row = (await page
    .getByRole('list', { name: 'People found' })
    .getByText(`@${bob.username}`)
    .boundingBox())!;
  await page.mouse.click(row.x + 5, row.y + 5);
  await expect(box(page)).toHaveAccessibleName(`Message ${bob.username}`);
});

test('what you type while the last change is being saved stays', async ({
  page,
}) => {
  await openAs(page, await account('ann'), '/settings/profile');
  const status = page.getByLabel('Status');
  let answer = () => {};
  const waiting = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/users/me', async (route) => {
    const response = await route.fetch();
    await waiting;
    await route.fulfill({ response });
  });
  await status.fill('First');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await status.fill('Second');
  answer();
  await expect(page.getByText('Profile saved')).toBeVisible();
  await expect(status).toHaveValue('Second');
  await page.getByRole('button', { name: 'Undo changes' }).click();
  await expect(status).toHaveValue('First');
});
