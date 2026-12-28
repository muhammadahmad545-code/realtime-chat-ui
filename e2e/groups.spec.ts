import { readFile } from 'node:fs/promises';
import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  drawPng,
  enter,
  makeRoom,
  messagesIn,
  openAs,
  openPanel,
  PASSWORD,
  person,
  roomLink,
  say,
  signUpInstead,
  unique,
} from './helpers';

const filter = (page: Page, name: RegExp | string) =>
  page.getByRole('group', { name: 'Show' }).getByRole('button', { name });
const info = (page: Page, name = 'Group info') =>
  page.getByRole('complementary', { name });
/** Two people in a group of their own. */
async function two(browser: Browser) {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await enter(bob.page, room);
  return { ann, bob, room };
}
/** Opens the emoji panel at the stickers. */
async function stickers(page: Page) {
  await page.getByRole('button', { name: 'Emoji and stickers' }).click();
  await page.getByRole('button', { name: 'stickers', exact: true }).click();
}

test('make a private group with a picture and people in it', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const { page } = ann;
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('button', { name: 'New group' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'New group' });
  await dialog.getByRole('button', { name: 'Create group' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Give the group a');
  const title = `${unique('Our')} Family 🏡`;
  await dialog.getByLabel('Name', { exact: true }).fill(title);
  await dialog.getByLabel('Choose a picture').setInputFiles({
    name: 'home.png',
    mimeType: 'image/png',
    buffer: await drawPng(page, 300, 200),
  });
  await expect(dialog.getByAltText('Picture of the group')).toBeVisible();
  await dialog.getByLabel('Invite people').fill(bob.username);
  await dialog.getByRole('button', { name: `Add ${bob.username}` }).click();
  // Enter in the search looks for people. It does not make the group.
  await dialog.getByLabel('Invite people').press('Enter');
  await dialog.getByRole('button', { name: 'Create group' }).click();
  await expect(
    page.getByRole('region', { name: `Group ${title}` }),
  ).toBeVisible();
  await expect(roomLink(page, 'Family').locator('img')).toBeVisible();
  // Nobody can guess the address of a private group.
  expect(page.url()).toMatch(/\/chat\/.*family-[a-z0-9]{6,}$/);

  await bob.page.getByRole('link', { name: /Activity/ }).click();
  await expect(bob.page.getByRole('main')).toContainText(title);
  await bob.page.getByRole('button', { name: 'Join' }).click();
  await say(bob.page, 'Home at last');
  await expect(messagesIn(page).getByText('Home at last')).toBeVisible();

  // A new name reaches everyone at once.
  await openPanel(page, /^Group info: /);
  await info(page)
    .getByRole('button', { name: /^Group settings/ })
    .click();
  await page.getByLabel('Name', { exact: true }).fill('Casa Ahmad');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(roomLink(bob.page, 'Casa Ahmad')).toBeVisible();
  await expect(
    bob.page.getByRole('heading', { name: 'Casa Ahmad' }).first(),
  ).toBeVisible();
});

test('unread, favourite and group filters', async ({ browser }) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann'),
    account('bob'),
    account('cat'),
  ]);
  const { page } = ann;
  const [one, two] = await Promise.all([
    makeRoom(bob, [ann]),
    makeRoom(bob, [ann]),
  ]);
  const { name: direct } = await cat.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  await cat.api('POST', '/chat/send', { room: direct, content: 'Hi' });
  await bob.api('POST', '/chat/send', { room: one, content: 'News' });
  await page.goto('/');
  await expect(filter(page, 'Unread 2')).toBeVisible();

  await filter(page, 'Groups').click();
  await expect(roomLink(page, two)).toBeVisible();
  await expect(roomLink(page, cat.username)).toHaveCount(0);

  await filter(page, 'Unread 2').click();
  await expect(roomLink(page, two)).toHaveCount(0);
  await roomLink(page, one).click();
  await expect(messagesIn(page).getByText('News')).toBeVisible();
  // Reading it does not take it away under your hands.
  await expect(filter(page, 'Unread 1')).toBeVisible();
  await expect(roomLink(page, one)).toBeVisible();
  await roomLink(page, cat.username).click();
  await expect(roomLink(page, one)).toHaveCount(0);

  await filter(page, 'Favourites').click();
  await expect(page.getByText('No favourites yet')).toBeVisible();
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Add to favourites' }).click();
  await expect(roomLink(page, cat.username)).toBeVisible();
  // Kept on the server, so on every device.
  await page.reload();
  await filter(page, 'Favourites').click();
  await expect(roomLink(page, cat.username)).toBeVisible();

  // A search looks through everything, whatever is chosen above.
  await page.getByRole('searchbox', { name: /^Search chats/ }).fill(two);
  await expect(roomLink(page, two)).toBeVisible();
});

test('documents: send, save, and find them again', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.page.goto(`/chat/${name}`);
  const field = ann.page.getByLabel('Document', { exact: true });
  const text = 'Naran, then Hunza';
  await field.setInputFiles([
    { name: 'virus.exe', mimeType: '', buffer: Buffer.from('MZ') },
    { name: 'Trip plan.txt', mimeType: '', buffer: Buffer.from(text) },
  ]);
  await expect(ann.page.getByRole('alert')).toContainText('virus.exe');
  const waiting = ann.page.getByRole('list', { name: 'Documents to send' });
  await expect(waiting.getByRole('listitem')).toHaveCount(1);
  // It waits with the message while you look somewhere else.
  await ann.page.getByRole('link', { name: 'Starred', exact: true }).click();
  await ann.page.getByRole('button', { name: /^Back to/ }).click();
  await expect(waiting).toContainText('Trip plan.txt');
  await say(ann.page, 'The plan');
  await expect(waiting).toHaveCount(0);

  await expect(roomLink(bob.page, ann.username)).toContainText('Trip plan.txt');
  await roomLink(bob.page, ann.username).click();
  const card = messagesIn(bob.page).getByRole('button', {
    name: /^Save Trip plan.txt/,
  });
  const download = bob.page.waitForEvent('download');
  await card.click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe('Trip plan.txt');
  expect(await readFile((await saved.path())!, 'utf8')).toBe(text);

  await openPanel(bob.page, /^Contact info: /);
  const panel = info(bob.page, 'Contact info');
  await panel.getByRole('button', { name: /^Media, links/ }).click();
  await panel.getByRole('button', { name: 'Docs' }).click();
  await expect(panel.getByText('Trip plan.txt')).toBeVisible();
  await panel.getByRole('button', { name: 'Back to contact info' }).click();
  await expect(panel.getByText(`@${ann.username}`)).toBeVisible();
});

test('stickers: ours, your own, and one you got', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  await stickers(ann.page);
  await ann.page
    .getByRole('button', { name: 'Send sticker: Tea time' })
    .click();
  await expect(
    messagesIn(bob.page).getByRole('button', { name: /: Tea time\. Open/ }),
  ).toBeVisible();

  await stickers(ann.page);
  await ann.page.getByLabel('Make a sticker from a picture').setInputFiles({
    name: 'cat.png',
    mimeType: 'image/png',
    buffer: await drawPng(ann.page, 500, 300),
  });
  await ann.page.getByRole('button', { name: 'Send your sticker 1' }).click();
  const got = messagesIn(bob.page).getByRole('button', {
    name: `Sticker from ${ann.username}. Open`,
  });
  await got.click();
  const dialog = bob.page.getByRole('dialog', { name: 'Sticker' });
  await dialog.getByRole('button', { name: 'Add to my stickers' }).click();
  await dialog.getByRole('button', { name: 'Send it here too' }).click();
  await expect(
    messagesIn(ann.page).getByRole('button', {
      name: `Sticker from ${bob.username}. Open`,
    }),
  ).toBeVisible();
  await stickers(bob.page);
  await bob.page.getByRole('button', { name: 'Remove some' }).click();
  await bob.page.getByRole('button', { name: 'Remove your sticker 1' }).click();
  await expect(
    bob.page.getByText('Make your own from a picture'),
  ).toBeVisible();
  // The one in the chat stays.
  await expect(got.locator('img')).toHaveJSProperty('complete', true);
});

test('draw a sticker without losing the message', async ({ browser }) => {
  const ann = await person(browser, 'ann');
  const room = await makeRoom(ann);
  await enter(ann.page, room);
  await box(ann.page).fill('Half a message');
  await stickers(ann.page);
  await ann.page.getByRole('button', { name: 'Draw a sticker' }).click();
  const dialog = ann.page.getByRole('dialog');
  const board = (await dialog.locator('canvas').boundingBox())!;
  await ann.page.mouse.move(board.x + 40, board.y + 40);
  await ann.page.mouse.down();
  await ann.page.mouse.move(board.x + 120, board.y + 90, { steps: 4 });
  await ann.page.mouse.up();
  await dialog.getByRole('button', { name: 'Make a sticker' }).click();
  await expect(
    ann.page.getByRole('button', { name: 'Send your sticker 1' }),
  ).toBeVisible();
  await expect(box(ann.page)).toHaveValue('Half a message');
});

test('mute a chat for a while, from its info', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    account('bob'),
  ]);
  const room = await makeRoom(bob, [ann]);
  const { page } = ann;
  await enter(page, room);
  await openPanel(page, /^Group info: /);
  await info(page)
    .getByRole('button', { name: /^Mute notifications/ })
    .click();
  await page.getByRole('button', { name: 'Mute: 8 hours' }).click();
  await expect(info(page)).toContainText('Muted until');
  await expect(roomLink(page, room).getByLabel('Muted')).toBeVisible();
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Unmute' }).click();
  await expect(info(page)).toContainText('Every message');
  await expect(roomLink(page, room).getByLabel('Muted')).toHaveCount(0);
});

test('a username can only be taken once', async ({ page }) => {
  const ann = await account('ann');
  await page.goto('/register');
  await page.getByLabel('Username').fill(ann.username.toUpperCase());
  await expect(page.getByText('is already taken')).toBeVisible();
  const idea = page
    .getByRole('status')
    .getByRole('button', { name: new RegExp(ann.username.slice(0, 6), 'i') })
    .first();
  const name = await idea.innerText();
  await idea.click();
  await expect(page.getByText(`@${name} is free`)).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByTestId('recovery-code')).toBeVisible();
});

test('invite a friend who has no account yet', async ({ browser, page }) => {
  const ann = await person(browser, 'ann', '/settings');
  await ann.page.getByRole('link', { name: /^Invite a friend/ }).click();
  const link = await ann.page
    .getByRole('textbox', { name: 'Your link' })
    .inputValue();
  await page.goto(link);
  await expect(
    page.getByText(`@${ann.username} wants to chat with you`),
  ).toBeVisible();
  await signUpInstead(page);
  await page.getByRole('button', { name: `Message ${ann.username}` }).click();
  await say(page, 'Your link works');
  await expect(roomLink(ann.page, 'new-')).toHaveCount(0);
  await ann.page.getByRole('link', { name: /^Chats/ }).click();
  await expect(roomLink(ann.page, 'new-')).toContainText('Your link works');

  await page.goto('/u/nobody.at.all');
  await expect(
    page.getByRole('heading', { name: 'Nobody has this username' }),
  ).toBeVisible();
});

test('plan an event from the list of events', async ({ page }) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob]);
  await openAs(page, ann, '/events');
  await page.getByRole('button', { name: 'New event' }).click();
  await page.getByRole('button', { name: `Make an event in ${room}` }).click();
  await expect(page).toHaveURL(`/chat/${room}`);
  const dialog = page.getByRole('dialog', { name: /event/i });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  // Only this once, not again after loading the page.
  await page.reload();
  await expect(box(page)).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test('starred messages of one chat, and groups in common', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    account('bob'),
  ]);
  const { page } = ann;
  const [room, other] = await Promise.all([
    makeRoom(bob, [ann]),
    makeRoom(bob, [ann]),
  ]);
  await bob.api('POST', '/chat/send', { room, content: 'Door code 4711' });
  await enter(page, room);
  const menu = await actionsFor(page, 'Door code');
  await menu.getByRole('button', { name: 'Star', exact: true }).click();
  await openPanel(page, /^Group info: /);
  await info(page).getByRole('button', { name: 'Starred messages' }).click();
  await expect(info(page).getByText('Door code 4711')).toBeVisible();
  await enter(page, other);
  await openPanel(page, /^Group info: /);
  await info(page).getByRole('button', { name: 'Starred messages' }).click();
  await expect(info(page).getByText('Nothing is starred here')).toBeVisible();

  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await page.goto(`/chat/${name}`);
  await openPanel(page, /^Contact info: /);
  const common = page.getByRole('region', { name: 'Groups you are both in' });
  await expect(common.getByRole('listitem')).toHaveCount(2);
  await common.getByRole('link', { name: room }).click();
  await expect(page).toHaveURL(`/chat/${room}`);
});

test('settings lead back to where you were', async ({ page }) => {
  const ann = await account('ann');
  await openAs(page, ann, '/settings/appearance');
  // Opened directly, there is nothing to go back to but the menu.
  await page.getByRole('link', { name: 'Back to settings' }).click();
  await page.getByRole('link', { name: /^Blocked people/ }).click();
  await page.getByRole('button', { name: 'Back to settings' }).click();
  await expect(page).toHaveURL('/settings');
  await page.goto('/settings/nothing');
  await expect(page).toHaveURL('/settings');
});

test('a big file in one chat does not hold up the others, and can be stopped', async ({
  browser,
}) => {
  const { ann, bob, room } = await two(browser);
  const other = await makeRoom(ann, [bob]);
  const { page } = ann;
  await enter(page, room);
  const slow = await page.context().newCDPSession(page);
  await slow.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: 60_000,
  });
  await page.getByLabel('Document', { exact: true }).setInputFiles({
    name: 'Big.txt',
    mimeType: 'text/plain',
    buffer: Buffer.alloc(4_000_000, 'a'),
  });
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(messagesIn(page).getByText(/^Sending… \d+%/)).toBeVisible();
  await roomLink(page, other).click();
  await expect(
    page.getByRole('heading', { name: other }).first(),
  ).toBeVisible();
  await say(page, 'Urgent!');
  await expect(roomLink(bob.page, other)).toContainText('Urgent!');
  await roomLink(page, room).click();
  await messagesIn(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(messagesIn(page).getByText('Big.txt')).toHaveCount(0);
  await say(page, 'Never mind');
  await expect(messagesIn(bob.page).getByText('Never mind')).toBeVisible();
  await expect(messagesIn(bob.page).getByText('Big.txt')).toHaveCount(0);
});

test('choices for a chat hold before anyone has written, and a mute remembers', async ({
  browser,
}) => {
  const { ann, bob, room } = await two(browser);
  const { page } = bob;
  await page.goto(`/u/${ann.username}`);
  await page.getByRole('button', { name: `Message ${ann.username}` }).click();
  await openPanel(page, /^Contact info: /);
  await page.getByText('Favourite', { exact: true }).click();
  await expect(page.getByLabel('Favourite', { exact: true })).toBeChecked();
  await page.getByRole('button', { name: /^Mute notifications/ }).click();
  await page.getByRole('button', { name: 'Mute: 8 hours' }).click();
  await expect(
    page.getByRole('button', { name: /^Mute notifications/ }),
  ).toContainText('Muted until');
  // An empty chat is not on the list, so it cannot be marked there.
  await expect(
    page.getByRole('button', { name: 'Mark as unread' }),
  ).toHaveCount(0);

  await enter(page, room);
  await openPanel(page, /^Group info: /);
  const mute = page.getByRole('button', { name: /^Mute notifications/ });
  await mute.click();
  await page.getByRole('button', { name: /^Only mentions/ }).click();
  await expect(mute).toContainText('Only mentions');
  await mute.click();
  await page.getByRole('button', { name: 'Mute: Always' }).click();
  await expect(mute).toContainText('Muted');
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Unmute' }).click();
  await openPanel(page, /^Group info: /);
  await expect(mute).toContainText('Only mentions');
});

test('a sticker keeps the whole picture', async ({ browser }) => {
  const ann = await person(browser, 'ann');
  const room = await makeRoom(ann);
  const { page } = ann;
  await enter(page, room);
  await stickers(page);
  await page.getByLabel('Make a sticker from a picture').setInputFiles({
    name: 'wide.png',
    mimeType: 'image/png',
    buffer: await drawPng(page, 800, 200),
  });
  const mine = page.getByRole('button', { name: 'Send your sticker 1' });
  await expect(mine).toBeVisible();
  const [middle, above] = await mine.locator('img').evaluate(async (image) => {
    const response = await fetch((image as HTMLImageElement).src);
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const alpha = (y: number) =>
      context.getImageData(4, bitmap.height * y, 1, 1).data[3];
    return [alpha(0.5), alpha(0.1)];
  });
  // The left edge is there, with nothing above it.
  expect([middle, above]).toEqual([255, 0]);
});
