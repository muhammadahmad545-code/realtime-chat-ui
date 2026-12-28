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
import { COLOURS } from '../src/lib/theme';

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
  await expect(page.getByText(/is free$/)).toBeVisible();
  await check('a free username');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByTestId('recovery-code')).toBeVisible();
  await check('recovery code');

  await openAs(page, ann, `/invite/${code}`);
  await expect(
    page.getByRole('button', { name: 'Open the group' }),
  ).toBeVisible();
  await check('invitation');
  await page.goto('/chat/not-there');
  await expect(
    page.getByRole('heading', { name: /^Group not found/ }),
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
  await page.getByRole('button', { name: `Actions for ${room}` }).focus();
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
  await expect(page.getByRole('list', { name: 'Public groups' })).toContainText(
    'member',
  );
  await check('discover');
  await page.getByRole('button', { name: 'New group' }).click();
  await check('create a room');
  await page.goto('/activity');
  await expect(page.getByRole('button', { name: 'No thanks' })).toBeVisible();
  await check('activity');
  await page.goto('/starred');
  await expect(
    page.getByRole('list', { name: 'Messages for later' }),
  ).toContainText('Do not forget');
  await expect(
    page.getByRole('list', { name: 'Starred messages' }),
  ).toContainText('Hello');
  await check('saved messages');
  await page.goto('/settings');
  await expect(page.getByRole('list', { name: 'Your things' })).toBeVisible();
  await check('settings');
  for (const [part, shows] of [
    ['profile', page.getByLabel('Status')],
    ['invite', page.getByRole('img', { name: /^QR code/ })],
    ['blocked', page.getByRole('button', { name: /^Unblock/ })],
    ['account', page.getByText('This device,')],
  ] as const) {
    await page.goto(`/settings/${part}`);
    await expect(shows).toBeVisible();
    await check(part);
  }
  await page.goto(`/u/${ann.username}`);
  await expect(page.getByText('This is what your friends see')).toBeVisible();
  await check('your link');
  await page.goto('/events');
  await expect(page.getByText('Nothing is planned')).toBeVisible();
  await page.getByRole('button', { name: 'New event' }).click();
  await check('where to make an event');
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
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
    .click();
  await check('add');
  await page.getByRole('button', { name: 'Poll', exact: true }).click();
  await check('new poll');
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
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
  await page.getByRole('button', { name: 'Emoji and stickers' }).click();
  await page.getByRole('button', { name: 'stickers', exact: true }).click();
  await expect(
    page.getByRole('list', { name: 'Stickers', exact: true }),
  ).toBeVisible();
  await check('stickers');
  await page.getByRole('button', { name: 'Send sticker: Hello' }).click();
  await page.getByLabel('Document', { exact: true }).setInputFiles({
    name: 'A plan.txt',
    mimeType: '',
    buffer: Buffer.from('x'),
  });
  await check('document to send');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(
    messagesIn(page).getByRole('button', { name: /^Save A plan/ }),
  ).toBeVisible();
  await check('sticker and document');
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await check('chat menu');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: `Group info: ${room}` }).click();
  await expect(page.getByText('Reason:')).toBeVisible();
  await check('room settings');
  const panel = page.getByRole('complementary', { name: 'Group info' });
  const back = panel.getByRole('button', { name: 'Back to group info' });
  for (const part of [
    'See all',
    'Pinned messages',
    'Starred messages',
    'Search in this chat',
    'Group settings',
  ]) {
    const opener = panel.getByRole('button', { name: part });
    if (part === 'See all' && !(await opener.count())) continue;
    await opener.click();
    await expect(back).toBeVisible();
    await page.waitForTimeout(150);
    await check(part);
    await back.click();
  }
  await panel.getByRole('button', { name: /^Mute notifications/ }).click();
  await check('mute');
  await page.keyboard.press('Escape');
  await panel.getByRole('button', { name: /^Media, links/ }).click();
  await expect(panel.getByText(/No pictures/)).toBeVisible();
  await check('no pictures');
  for (const kind of ['Links', 'Voice']) {
    await panel.getByRole('button', { name: kind, exact: true }).click();
    await expect(panel.getByRole('list', { name: kind })).toBeVisible();
    await check(kind);
  }
  await back.click();
  await expect(panel).toContainText('(you)');
  await panel.getByRole('button', { name: /bob-/ }).click();
  await expect(page.getByText('Here since')).toBeVisible();
  await check('profile card');

  await page.goto('/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await check('main menu');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'New chat' }).first().click();
  await page.getByRole('searchbox').last().fill(bob.username);
  await expect(
    page.getByRole('button', { name: `Message ${bob.username}` }),
  ).toBeVisible();
  await check('new message');
  await page.goto(`/chat/${direct}`);
  await expect(messagesIn(page).getByText('Only for you')).toBeVisible();
  await check('direct message');
  await page
    .getByRole('button', { name: `Contact info: ${bob.username}` })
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
      .getByRole('button', {
        name: 'Add a document, pictures, a poll and more',
      })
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

  await page.getByRole('button', { name: /^Members/ }).click();
  await page.getByRole('button', { name: 'Show as a QR code' }).click();
  await check('QR code');
  await page.keyboard.press('Escape');
  const panel = page.getByRole('complementary', { name: 'Group info' });
  await panel.getByRole('button', { name: 'Back to group info' }).click();
  await panel.getByRole('button', { name: /^Media, links/ }).click();
  await panel.getByRole('button', { name: 'Events', exact: true }).click();
  await expect(panel.getByRole('list', { name: 'Events' })).toBeVisible();
  await check('shared events');

  await page.goto('/activity');
  await expect(page.getByRole('region', { name: 'Coming up' })).toBeVisible();
  await check('coming up');
  await page.goto('/starred');
  await expect(page.getByRole('list', { name: 'Reminders' })).toBeVisible();
  await check('reminders');
  await page.goto('/events');
  await expect(page.getByRole('region', { name: 'Coming up' })).toBeVisible();
  await check('all events');
  await page.goto('/settings/notifications');
  await page.getByRole('button', { name: 'For one hour' }).click();
  await expect(page.getByText(/^No notifications until/)).toBeVisible();
  await page.getByText('Play a sound for new messages').click();
  await expect(page.getByLabel(/^When someone writes/)).toBeVisible();
  await page.getByText('Quiet hours every day').click();
  await expect(page.getByLabel('From')).toBeVisible();
  await check('sounds and quiet hours');
  await page.goto('/settings');
  await page.getByRole('button', { name: /^Keyboard/ }).click();
  await check('keyboard');
  await page.goto('/settings/appearance');
  for (const colour of [...Object.values(COLOURS), 'My own colour']) {
    await page.getByRole('radio', { name: colour }).check({ force: true });
    await check(colour);
  }
  await page.goto('/settings/chats');
  await expect(page.getByRole('switch')).toHaveCount(3);
  await check('writing and list');
}

/** Checklists, places, contacts, statuses, own lists and a look for one chat. */
async function more(page: Page, check: Check) {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const { name: direct } = await bob.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  const send = (who: typeof ann, body: Record<string, unknown>) =>
    who.api<{ _id: string; list: { items: { id: string }[] } | null }>(
      'POST',
      '/chat/send',
      { room: direct, content: '', ...body },
    );
  for (const who of [bob, ann]) {
    const { _id, list } = await send(who, {
      content: 'Shopping for the big dinner',
      listItems: ['Milk', `Something long ${'na'.repeat(40)}`],
    });
    await ann.api('PUT', `/lists/${_id}/items/${list!.items[0]!.id}`, {
      done: true,
    });
    await send(who, { lat: 31.52, lng: 74.35 });
    await send(who, { contact: bob.username });
  }
  await bob.api('POST', '/statuses', { text: 'At the sea', colour: 'blue' });
  await bob.api('POST', '/statuses', {
    text: 'Long '.repeat(55),
    colour: 'clay',
  });
  await ann.api('POST', '/statuses', { text: 'Tea', colour: 'graphite' });
  await openAs(page, ann, '/');
  const statuses = page.getByRole('group', { name: 'Statuses' });
  await expect(statuses).toBeVisible();
  await check('statuses above the chats');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'New list of chats' }).click();
  await check('new list');
  await page.getByLabel('Name', { exact: true }).fill('Family');
  await page.getByRole('checkbox', { name: bob.username }).check();
  await page.getByRole('button', { name: 'Make the list' }).click();
  await expect(page.getByRole('button', { name: /^Family/ })).toBeVisible();
  await check('a list');

  await page.goto('/status');
  await expect(page.getByText('From people you chat with')).toBeVisible();
  await check('status page');
  await page.getByRole('button', { name: 'New status' }).click();
  await check('new status');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Status of/ }).click();
  await page.getByRole('button', { name: 'Stop here' }).click();
  await check('a status');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('dialog').getByText('Long Long')).toBeVisible();
  await check('a long status');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /^Your status|Your status/ }).click();
  await page.getByRole('button', { name: 'Nobody has seen it yet' }).click();
  await check('your status');

  await page.goto(`/chat/${direct}`);
  await expect(messagesIn(page).getByRole('checkbox').first()).toBeVisible();
  await check('cards');
  for (const what of ['Checklist', 'Location', 'Contact']) {
    await page
      .getByRole('button', {
        name: 'Add a document, pictures, a poll and more',
      })
      .click();
    await page.getByRole('button', { name: what, exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(what);
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Put on a list' }).click();
  await check('lists of a chat');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Colour and background' }).click();
  await check('look of a chat');
  await page.getByText('Northern lights', { exact: true }).click();
  await page.keyboard.press('Escape');
  for (const colour of Object.keys(COLOURS)) {
    await ann.api('PATCH', `/rooms/${direct}/me`, { colour });
    await expect(
      page.locator(
        `main[data-colour=${colour}], section[data-colour=${colour}]`,
      ),
    ).toHaveCount(1);
    await check(`chat in ${colour}`);
  }
}

/** Games, bills, one-time pictures, and what others can see. */
async function together(page: Page, check: Check) {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const { name: direct } = await bob.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  const send = (who: typeof ann, body: Record<string, unknown>) =>
    who.api<{ _id: string }>('POST', '/chat/send', {
      room: direct,
      content: '',
      ...body,
    });
  const people = [ann.username, bob.username];
  for (const [who, other] of [
    [bob, ann],
    [ann, bob],
  ] as const) {
    const three = await send(who, { game: 'three' });
    const moves = [
      [other, 0],
      [who, 4],
      [other, 1],
      [who, 8],
      [other, 2],
    ] as const;
    for (const [turn, [player, place]] of moves.entries()) {
      await player.api('POST', `/games/${three._id}/moves`, { place, turn });
    }
    const four = await send(who, { game: 'four' });
    await other.api('POST', `/games/${four._id}/moves`, { place: 3, turn: 0 });
    const bill = await send(who, {
      content: `Taxi ${'na'.repeat(40)}`,
      billAmount: 99_999_999_999,
      billCurrency: 'PKR',
      billPeople: people,
    });
    if (who === ann) {
      await bob.api('PUT', `/bills/${bill._id}/paid`, {
        share: people.indexOf(bob.username),
        paid: true,
      });
      await send(who, {
        content: 'Rent',
        billAmount: 9000,
        billCurrency: 'EUR',
        billPeople: people,
        billPaidBy: '',
      });
      await send(who, {
        content: 'Tea',
        billAmount: 550,
        billCurrency: 'EUR',
        billPeople: people,
      });
    }
  }
  await openAs(page, ann);
  await page.goto(`/chat/${direct}`);
  await expect(messagesIn(page).getByText('Tea')).toBeVisible();
  await page.getByLabel('Picture', { exact: true }).setInputFiles({
    name: 'a.png',
    mimeType: 'image/png',
    buffer: await drawPng(page, 900, 500),
  });
  await page.getByText('One-time picture').click();
  await check('a one-time picture');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(
    messagesIn(page).getByText('has not opened it yet'),
  ).toBeVisible();
  for (const what of ['Game', 'Split a bill']) {
    await page
      .getByRole('button', {
        name: 'Add a document, pictures, a poll and more',
      })
      .click();
    await page.getByRole('button', { name: what, exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(what);
    await page.keyboard.press('Escape');
  }
  for (const colour of ['petrol', 'blue', 'violet', 'rose', 'green', 'clay']) {
    await ann.api('PATCH', `/rooms/${direct}/me`, { colour });
    await expect(
      page.locator(
        `main[data-colour=${colour}], section[data-colour=${colour}]`,
      ),
    ).toHaveCount(1);
    await check(`games and bills in ${colour}`);
  }
  await page.goto('/bills');
  await expect(
    page.getByRole('region', { name: 'Others have to pay you' }),
  ).toBeVisible();
  await check('all bills');
  await page.goto('/settings/privacy');
  await expect(page.getByRole('switch')).toHaveCount(2);
  await check('privacy');
  await page.goto('/settings/account');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await page.getByRole('dialog').getByLabel('Your password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('Is the app on this device?').click();
  await check('authenticator app');
}

const PARTS = [
  ['pages', pages],
  ['chats', chats],
  ['extras', extras],
  ['more', more],
  ['together', together],
] as const;

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [part, walk] of PARTS)
    test(`no accessibility problems, ${part}, ${colorScheme}`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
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
        // The browser itself logs the answer for the group that is not there.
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
  await openAs(page, await account('ann'), '/settings/appearance');
  await page.getByText('Dark', { exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByText('Like my device').first().click();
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
  const button = page.getByRole('button', { name: 'New group' });
  await button.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
});
