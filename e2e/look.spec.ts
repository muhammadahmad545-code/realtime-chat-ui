import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  API,
  box,
  drawPng,
  live,
  makeRoom,
  messagesIn,
  noSidewaysScroll,
  openAs,
  PASSWORD,
  unique,
} from './helpers';

/** Not a real recording: these tests only look at it. */
async function sendVoice(
  who: Awaited<ReturnType<typeof account>>,
  room: string,
) {
  const body = new FormData();
  body.append(
    'voice',
    new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), 'x'.repeat(20)]),
  );
  const response = await fetch(`${API}/chat/voice`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${who.token}` },
    body,
  });
  const { id } = (await response.json()) as { id: string };
  return who.api<{ _id: string }>('POST', '/chat/send', {
    room,
    voiceId: id,
    voiceSeconds: 65,
  });
}

/** A room with a bit of everything in it. */
async function setUp() {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob], {
    icon: '🏏',
    description: 'Matches, teams and who brings the bat this weekend',
  });
  const send = (who: typeof ann, content: string, replyTo?: string) =>
    who.api<{ _id: string }>('POST', '/chat/send', { room, content, replyTo });
  const first = await send(bob, `Hello @${ann.username}`);
  await send(ann, 'Hello to you https://example.com', first._id);
  await send(bob, `One long word ${'na'.repeat(120)}`);
  await send(bob, '*Bold*, _italic_, ~gone~ and `code`');
  const poll = await ann.api<{ _id: string }>('POST', '/chat/send', {
    room,
    content: 'Where do we play?',
    pollOptions: ['Park', `A long answer ${'na'.repeat(30)}`],
  });
  await bob.api('PUT', `/chat/messages/${poll._id}/vote`, { options: [0] });
  const voice = await sendVoice(bob, room);
  await ann.api('POST', `/chat/messages/${voice._id}/forward`, { room });
  await ann.api('PUT', `/saved/${first._id}`);
  await ann.api('PATCH', `/rooms/${room}/me`, { top: true });
  const last = await send(ann, 'Bye');
  await ann.api('PUT', `/chat/messages/${first._id}/pin`, { pinned: true });
  for (const [who, id] of [
    [bob, last._id],
    [ann, first._id],
  ] as const) {
    await who.api('POST', `/chat/messages/${id}/reactions`, {
      emoji: '👍',
      on: true,
    });
  }
  await bob.api('POST', `/chat/messages/${last._id}/report`, { reason: 'x' });
  const later = (sendAt: number) =>
    ann.api('POST', '/later', {
      room,
      content: `Do not forget ${'the ball'.repeat(12)}`,
      sendAt: new Date(Date.now() + sendAt).toISOString(),
    });
  await later(3_600_000);
  await later(7_200_000);
  await ann.api('PUT', `/rooms/${room}/timer`, { hours: 168 });
  await send(bob, 'This one disappears');
  const other = await makeRoom(bob);
  await bob.api('POST', `/rooms/${other}/invitations`, {
    username: ann.username,
  });
  const { code } = await ann.api<{ code: string }>(
    'GET',
    `/rooms/${room}/invite`,
  );
  const cat = await account('cat');
  const { name: direct } = await bob.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  await bob.api('POST', '/chat/send', {
    room: direct,
    content: 'Only for you',
  });
  await ann.api('PUT', `/users/me/blocked/${cat.username}`);
  return { ann, bob, room, code, direct };
}

type Check = (name: string) => Promise<void>;

/** Goes through all pages and calls `check` on each. */
async function pages(page: Page, check: Check) {
  const { ann, room, code } = await setUp();
  for (const path of ['/', '/login', '/register', '/recover']) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await check(path);
  }
  await page.goto('/register');
  await page.getByLabel('Username').fill(unique('new'));
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByTestId('recovery-code')).toBeVisible();
  await check('recovery code');

  await openAs(page, ann, `/invite/${code}`);
  await expect(
    page.getByRole('button', { name: 'Open the room' }),
  ).toBeVisible();
  await check('invitation');
  await page.goto('/chat/not-there');
  await expect(
    page.getByRole('heading', { name: /There is no/ }),
  ).toBeVisible();
  await check('no such room');
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: new RegExp(room) }),
  ).toBeVisible();
  await check('rooms');
  await ann.api('POST', `/rooms/${room}/read`);
  await expect(
    page.getByRole('link', { name: new RegExp(room) }),
  ).not.toContainText('unread');
  await page.getByRole('button', { name: `Actions for #${room}` }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Mark as unread' }).click();
  await expect(
    page.getByText('Marked as unread', { exact: true }),
  ).toBeAttached();
  await check('marked as unread');
  await page
    .getByRole('searchbox', { name: 'Search chats and messages' })
    .fill('na');
  await expect(page.getByText(/^\d+ found/)).toBeVisible();
  await check('search everywhere');
  await page.goto('/discover');
  await expect(page.getByRole('list', { name: 'Public rooms' })).toContainText(
    'member',
  );
  await check('discover');
  await page.getByRole('button', { name: 'Create a room' }).click();
  await check('create a room');
  await page.goto('/inbox');
  await expect(page.getByRole('button', { name: 'No thanks' })).toBeVisible();
  await check('inbox');
  await page.goto('/saved');
  await expect(
    page.getByRole('list', { name: 'Messages for later' }),
  ).toContainText('Do not forget');
  await expect(
    page.getByRole('list', { name: 'Saved messages' }),
  ).toContainText('Hello');
  await check('saved messages');
  await page.goto('/settings');
  await expect(page.getByText('This device,')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Unblock/ })).toBeVisible();
  await check('settings');
}

/** Everything in an open room and a conversation. */
async function chats(page: Page, check: Check) {
  const { ann, bob, room, direct } = await setUp();
  await openAs(page, ann);
  await page.goto(`/chat/${room}`);
  await live(page);
  await expect(messagesIn(page).getByText('Bye')).toBeVisible();
  await check('room');
  await actionsFor(page, 'Bye');
  await check('menu');
  await page.getByRole('button', { name: 'Forward' }).click();
  await check('forward');
  await page.keyboard.press('Escape');
  await (
    await actionsFor(page, 'Bye')
  )
    .getByRole('button', { name: 'Seen and reactions' })
    .click();
  await check('seen and reactions');
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Add pictures, a poll, an event and more' })
    .click();
  await check('add');
  await page.getByRole('button', { name: 'Poll', exact: true }).click();
  await check('new poll');
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Add pictures, a poll, an event and more' })
    .click();
  await page.getByRole('button', { name: 'Send later' }).click();
  await check('send later');
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: '2 messages wait to be sent' })
    .click();
  await check('waiting messages');
  await page.keyboard.press('Escape');
  await box(page).fill('Some text');
  await box(page).press('ControlOrMeta+a');
  await expect(page.getByRole('toolbar')).toBeVisible();
  await check('text style');
  await box(page).fill('');
  await page.getByRole('button', { name: `About #${room}` }).click();
  await expect(page.getByText('Reason:')).toBeVisible();
  await check('room settings');
  const panel = page.getByRole('complementary', { name: 'Room details' });
  for (const tab of ['People', 'Pinned', 'Search']) {
    await panel.getByRole('button', { name: tab, exact: true }).click();
    await page.waitForTimeout(150);
    await check(tab);
  }
  await panel.getByRole('button', { name: 'Shared', exact: true }).click();
  await expect(panel.getByText(/No pictures/)).toBeVisible();
  await check('no pictures');
  for (const kind of ['Links', 'Voice']) {
    await panel.getByRole('button', { name: kind, exact: true }).click();
    await expect(panel.getByRole('list', { name: kind })).toBeVisible();
    await check(kind);
  }
  await panel.getByRole('button', { name: 'People', exact: true }).click();
  await expect(panel).toContainText('(you)');
  await panel.getByRole('button', { name: /bob-/ }).click();
  await expect(page.getByText('Here since')).toBeVisible();
  await check('profile card');

  await page.goto('/');
  await page.getByRole('button', { name: 'New message' }).first().click();
  await page.getByRole('searchbox').last().fill(bob.username);
  await expect(
    page.getByRole('button', { name: `Message ${bob.username}` }),
  ).toBeVisible();
  await check('new message');
  await page.goto(`/chat/${direct}`);
  await expect(messagesIn(page).getByText('Only for you')).toBeVisible();
  await check('direct message');
  await page
    .getByRole('button', { name: `About ${bob.username}` })
    .first()
    .click();
  await check('about a person');
}

/** Events, reminders, pictures, drawings and what is behind the settings. */
async function extras(page: Page, check: Check) {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob]);
  const inHours = (hours: number) =>
    new Date(Date.now() + hours * 3_600_000).toISOString();
  const event = (content: string, hours: number, eventPlace: string) =>
    bob.api<{ _id: string }>('POST', '/chat/send', {
      room,
      content,
      eventAt: inHours(hours),
      eventPlace,
    });
  const { _id } = await event(
    `Dinner ${'na'.repeat(40)}`,
    30,
    `At home, https://example.com/${'na'.repeat(40)}`,
  );
  await ann.api('PUT', `/events/${_id}/answer`, { answer: 'maybe' });
  const gone = await event('Football', 60, '');
  await bob.api('POST', `/events/${gone._id}/cancel`);
  await bob.api('POST', '/chat/send', { room, content: '🎂🎁' });
  await ann.api('PUT', `/reminders/${_id}`, { at: inHours(5) });

  await openAs(page, ann);
  await page.goto(`/chat/${room}`);
  await live(page);
  await expect(messagesIn(page).getByText('🎂🎁')).toBeVisible();
  await check('events');
  await messagesIn(page)
    .getByRole('button', { name: 'See who' })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Who comes' })).toBeVisible();
  await check('who comes');
  await page.keyboard.press('Escape');
  const menu = await actionsFor(page, '🎂🎁');
  await menu.getByRole('button', { name: 'Remind me' }).click();
  await check('remind me');
  await page.keyboard.press('Escape');
  const add = async (what: string) => {
    await page
      .getByRole('button', { name: 'Add pictures, a poll, an event and more' })
      .click();
    await page.getByRole('button', { name: what, exact: true }).click();
  };
  await add('Event');
  await check('new event');
  await page.keyboard.press('Escape');
  await add('Drawing');
  await check('new drawing');
  await page.keyboard.press('Escape');

  const picture = async (name: string) => ({
    name,
    mimeType: 'image/png',
    buffer: await drawPng(page, 900, 500),
  });
  await page
    .getByLabel('Picture', { exact: true })
    .setInputFiles([await picture('a.png'), await picture('b.png')]);
  await expect(page.getByAltText('Picture to send 2')).toBeVisible();
  await check('pictures to send');
  await page.getByRole('button', { name: 'Send' }).click();
  const pictures = messagesIn(page).getByRole('button', {
    name: /^Picture from/,
  });
  await expect(pictures).toHaveCount(2);
  await pictures.first().click();
  await expect(page.getByRole('dialog', { name: 'Picture' })).toContainText(
    '1 of 2',
  );
  await check('picture viewer');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^People/ }).click();
  await page.getByRole('button', { name: 'Show as a QR code' }).click();
  await check('QR code');
  await page.keyboard.press('Escape');
  const panel = page.getByRole('complementary', { name: 'Room details' });
  await panel.getByRole('button', { name: 'Shared', exact: true }).click();
  await panel.getByRole('button', { name: 'Events', exact: true }).click();
  await expect(panel.getByRole('list', { name: 'Events' })).toBeVisible();
  await check('shared events');

  await page.goto('/inbox');
  await expect(page.getByRole('region', { name: 'Coming up' })).toBeVisible();
  await check('coming up');
  await page.goto('/saved');
  await expect(page.getByRole('list', { name: 'Reminders' })).toBeVisible();
  await check('reminders');
  await page.goto('/settings');
  await page.getByRole('button', { name: 'For one hour' }).click();
  await expect(page.getByText(/^Quiet until/)).toBeVisible();
  await check('pause');
  await page.getByRole('button', { name: 'Show all keys' }).click();
  await check('keyboard');
  await page.keyboard.press('Escape');
  for (const colour of ['Blue', 'Violet', 'Rose', 'Green', 'Clay']) {
    await page.getByRole('radio', { name: colour }).check({ force: true });
    await check(colour);
  }
}

const PARTS = [
  ['pages', pages],
  ['chats', chats],
  ['extras', extras],
] as const;

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [part, walk] of PARTS)
    test(`no accessibility problems, ${part}, ${colorScheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await walk(page, async (name) => {
        const { violations } = await new AxeBuilder({ page }).analyze();
        const found = violations.map((v) => [
          v.id,
          v.nodes.map((n) => [n.html.slice(0, 200), n.failureSummary]),
        ]);
        expect.soft(found, name).toEqual([]);
      });
    });
}

for (const [width, height] of [
  [320, 568],
  [768, 1024],
  [1024, 768],
  [1920, 1080],
] as const) {
  for (const [part, walk] of PARTS)
    test(`${part} fit at ${width} pixels, without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        // The browser itself logs the answer for the room that is not there.
        if (message.type() === 'error' && !/404/.test(message.text())) {
          errors.push(message.text());
        }
      });
      await page.setViewportSize({ width, height });
      await walk(page, () => noSidewaysScroll(page));
      expect(errors).toEqual([]);
    });
}

test('the chosen colours are remembered', async ({ page }) => {
  await openAs(page, await account('ann'), '/settings');
  await page.getByText('Dark', { exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByText('Like my device').click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveClass(/dark/);
  // On every page, not only in the settings.
  await page.goto('/discover');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

test('a dialog keeps the keyboard inside and gives focus back', async ({
  page,
}) => {
  await openAs(page, await account('ann'), '/discover');
  const button = page.getByRole('button', { name: 'Create a room' });
  await button.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
});
