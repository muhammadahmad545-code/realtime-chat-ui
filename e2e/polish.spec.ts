import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  enter,
  fillRoom,
  live,
  makeRoom,
  member,
  messagesIn,
  noSidewaysScroll,
  openAs,
  person,
  roomLink,
  say,
} from './helpers';

const MAP_LINK =
  'https://www.google.com/maps/place/Gaddafi+Stadium/@31.5134,74.3333,17z/data=!3m1!4b1' +
  '!4m6!3m5!1s0x391904f0f1a5c6d3:0x3f2b1f1a5c6d3!8m2!3d31.5134!4d74.3333!16zL20vMDZ3';
const inHours = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000).toISOString();
/** The one hint of the app. A screen reader has the name of the button instead. */
const hint = (page: Page) => page.locator('.tooltip');

test('a button says what it does, for the mouse and the keyboard', async ({
  browser,
}) => {
  const ann = await person(browser, 'ann');
  const room = await makeRoom(ann);
  const { page } = ann;
  await enter(page, room);
  await page.getByRole('button', { name: 'Search messages' }).hover();
  await expect(hint(page)).toHaveText('Search messages');
  await expect(hint(page)).toBeVisible();
  // Pressed, it is in the way.
  await page.getByRole('button', { name: 'Chat menu' }).hover();
  await expect(hint(page)).toHaveText('Chat menu');
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await expect(hint(page)).toBeHidden();
  await page.keyboard.press('Escape');

  await page.mouse.move(600, 400);
  await box(page).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(hint(page)).toHaveText(
    'Add a document, pictures, a poll and more',
  );
  await expect(hint(page)).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(hint(page)).toBeHidden();

  // Also on top of an open dialog, and never outside the window.
  await page.getByRole('button', { name: 'New chat' }).click();
  await page.getByRole('button', { name: 'Close' }).hover();
  await expect(hint(page)).toHaveText('Close');
  const shown = await hint(page).evaluate((box) => {
    const { left, right, top, bottom } = box.getBoundingClientRect();
    const inside =
      left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
    return inside && box.matches(':popover-open');
  });
  expect(shown).toBe(true);
  expect(await page.locator('[title]').count()).toBe(0);
});

test('a long link from a map is a name and a button', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await ann.api('POST', '/chat/send', {
    room,
    content: 'Final',
    eventAt: inHours(30),
    eventPlace: MAP_LINK,
  });
  await enter(bob.page, room);
  const card = messagesIn(bob.page);
  await expect(card.getByText('Gaddafi Stadium')).toBeVisible();
  await expect(card.getByText(/maps\/place/)).toHaveCount(0);
  const map = card.getByRole('link', { name: 'Open map: Gaddafi Stadium' });
  await expect(map).toHaveAttribute('href', MAP_LINK);
  await expect(map).toHaveAttribute('rel', /noopener/);
  await map.hover();
  await expect(hint(bob.page)).toHaveText('Opens google.com in a new tab');
  await card.getByRole('button', { name: 'Apple, Outlook' }).hover();
  await expect(hint(bob.page)).toContainText('Saves a small file');
  // The same on the page with all events, next to a row that leads to the chat.
  await bob.page.goto('/events');
  await expect(
    bob.page.getByRole('link', { name: 'Open map: Gaddafi Stadium' }),
  ).toHaveAttribute('href', MAP_LINK);

  // Any other website is named on the button: a finger sees no hints.
  await ann.api('POST', '/chat/send', {
    room,
    content: 'Meeting',
    eventAt: inHours(31),
    eventPlace: 'Lahore Zoom https://evil.example/login',
  });
  await enter(bob.page, room);
  await expect(
    messagesIn(bob.page).getByRole('link', { name: 'Open evil.example' }),
  ).toHaveText('Open evil.example');

  // In a message it stays on one line, and copying gives all of it.
  await ann.api('POST', '/chat/send', { room, content: MAP_LINK });
  await enter(bob.page, room);
  const link = messagesIn(bob.page).getByRole('link', { name: MAP_LINK });
  await expect(link).toHaveText(MAP_LINK);
  expect((await link.boundingBox())!.height).toBeLessThan(32);
});

test('go to a day of a long conversation', async ({ page }) => {
  const { room, owner } = await fillRoom(70);
  const bob = await member(room);
  await openAs(page, owner, `/chat/${room}`);
  await live(page);
  await expect(messagesIn(page).getByText('Message 70')).toBeVisible();
  const open = async () => {
    await page.getByRole('button', { name: 'Chat menu' }).click();
    await page.getByRole('button', { name: 'Go to a day' }).click();
    return page.getByRole('dialog', { name: 'Go to a day' });
  };
  const dialog = await open();
  await dialog.getByRole('button', { name: 'The beginning' }).click();
  await expect(
    messagesIn(page).getByText('Message 1', { exact: true }),
  ).toBeInViewport();

  // What comes in meanwhile is counted, though it is not loaded here.
  await bob.api('POST', '/chat/send', { room, content: 'Just now' });
  await expect(
    page.getByRole('button', { name: '1 new message', exact: true }),
  ).toBeVisible();

  // From the day itself, to a day without messages.
  await messagesIn(page).getByRole('button', { name: 'Today' }).last().click();
  await dialog.getByLabel('Another day').fill('2020-05-01');
  await dialog.getByRole('button', { name: 'Show this day' }).click();
  await expect(page.getByRole('status').last()).toContainText(
    'There are no messages from that day',
  );
  await open();
  const ahead = `${new Date().getFullYear() + 1}-05-01`;
  await dialog.getByLabel('Another day').fill(ahead);
  await dialog.getByRole('button', { name: 'Show this day' }).click();
  await expect(dialog.getByRole('alert')).toContainText('in the future');
});

test('take back what you did by accident', async ({ browser }) => {
  const { page, ...ann } = await person(browser, 'ann');
  const room = await makeRoom(ann);
  await ann.api('PATCH', `/rooms/${room}/me`, { top: true });
  await enter(page, room);
  await say(page, 'Worth keeping');
  const undo = page.getByRole('button', { name: 'Undo' });
  const list = page.getByRole('region', { name: 'Your chats' });

  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(roomLink(page, room)).toHaveCount(0);
  await undo.click();
  await expect(roomLink(page, room)).toBeVisible();
  // It is at the top again, as before.
  await expect(list.getByLabel('At the top')).toBeVisible();

  // With the keyboard, from wherever you are. In a text field it is for the text.
  const press = () => page.keyboard.press('ControlOrMeta+z');
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(roomLink(page, room)).toHaveCount(0);
  await box(page).fill('Hello');
  await press();
  await expect(roomLink(page, room)).toHaveCount(0);
  await box(page).fill('');
  await box(page).blur();
  await press();
  await expect(roomLink(page, room)).toBeVisible();

  const menu = await actionsFor(page, 'Worth keeping');
  await menu.getByRole('button', { name: 'Star' }).click();
  await page.getByRole('link', { name: 'Starred' }).click();
  const starred = page.getByRole('list', { name: 'Starred messages' });
  await starred.getByRole('button', { name: /^Remove the star/ }).click();
  await expect(starred.getByText('Worth keeping')).toHaveCount(0);
  await undo.click();
  await expect(starred.getByText('Worth keeping')).toBeVisible();

  // Whoever uses this browser next has nothing to take back.
  await starred.getByRole('button', { name: /^Remove the star/ }).click();
  await expect(undo).toBeVisible();
  await page.evaluate(() => {
    localStorage.removeItem('realtime-chat.session');
    dispatchEvent(new StorageEvent('storage', { key: null }));
  });
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0);
  await expect(undo).toHaveCount(0);
});

test('a message to take something back waits for you, then goes', async ({
  browser,
}) => {
  const { page, ...ann } = await person(browser, 'ann');
  await enter(page, await makeRoom(ann));
  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  const undo = page.getByRole('button', { name: 'Undo' });
  await undo.hover();
  await page.waitForTimeout(9500);
  await expect(undo).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(undo).toHaveCount(0, { timeout: 9500 });
});

test('what you began to write shows in your list', async ({ browser }) => {
  const { page, ...ann } = await person(browser, 'ann');
  const [one, two] = [await makeRoom(ann), await makeRoom(ann)];
  await enter(page, one);
  await box(page).fill('See you at *six*');
  await expect(roomLink(page, one)).not.toContainText('Draft');
  await roomLink(page, two).click();
  await expect(roomLink(page, one)).toContainText('Draft: See you at six');
  await roomLink(page, one).click();
  await expect(box(page)).toHaveValue('See you at *six*');
  await page.getByRole('button', { name: 'Send' }).click();
  await roomLink(page, two).click();
  await expect(roomLink(page, one)).toContainText('You: See you at six');

  // Only a file counts too, also when it is ready after you have left.
  await expect(box(page)).toHaveAccessibleName(`Message ${two}`);
  await page.getByLabel('Document', { exact: true }).setInputFiles({
    name: 'list.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Milk'),
  });
  await expect(
    page.getByRole('list', { name: 'Documents to send' }),
  ).toBeVisible();
  await roomLink(page, one).click();
  await expect(roomLink(page, two)).toContainText('Draft');
});

test('a pause shows while the page is still loading', async ({ page }) => {
  await page.route('**/push', async (route) => {
    // The answer from before the pause comes after it.
    const response = await route.fetch();
    await new Promise((done) => setTimeout(done, 1500));
    await route.fulfill({ response });
  });
  await openAs(page, await account('ann'), '/settings/notifications');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'For one hour' }).click();
  const quiet = page.getByText(/^No notifications until/);
  await expect(quiet).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(quiet).toBeVisible();
});

test('larger text fits, and stays after loading again', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, '/settings/appearance');
  const size = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  expect(await size()).toBe('16px');
  await page.getByText('Larger', { exact: true }).click();
  expect(await size()).toBe('20px');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Larger' })).toBeChecked();
  expect(await size()).toBe('20px');
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    for (const path of ['/', `/chat/${room}`, '/settings', '/discover']) {
      await page.goto(path);
      await expect(page.locator('main, section').first()).toBeAttached();
      await noSidewaysScroll(page);
    }
  }
  // Next to the list and the info there is still room for the conversation.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/chat/${room}`);
  await page.getByRole('button', { name: /^Group info/ }).click();
  await expect(
    page.getByRole('complementary', { name: 'Group info' }),
  ).toBeVisible();
  expect((await box(page).boundingBox())!.width).toBeGreaterThan(250);

  // Even on the smallest phone you see whose chat it is.
  await ann.api('POST', '/chat/send', {
    room,
    content: 'Final',
    eventAt: inHours(30),
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`/chat/${room}`);
  const title = page.getByRole('heading', { name: room, level: 2 }).first();
  expect((await title.boundingBox())!.width).toBeGreaterThan(50);
  const cut = await messagesIn(page)
    .getByRole('button')
    .evaluateAll((all) =>
      all
        .filter((b) => b.scrollWidth > b.clientWidth + 1)
        .map((b) => b.textContent),
    );
  expect(cut).toEqual([]);
  const card = (await messagesIn(page).locator('.message-row').boundingBox())!;
  const file = (await page
    .getByRole('button', { name: 'Apple, Outlook' })
    .boundingBox())!;
  expect(file.x + file.width).toBeLessThan(card.x + card.width);
});

test('a sound for new messages, only when you want it', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob', '/settings/notifications'),
  ]);
  const room = await makeRoom(ann, [bob]);
  const { page } = bob;
  // Counts the notes instead of listening to them.
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    const counted = window as unknown as { notes: number };
    counted.notes = 0;
    OscillatorNode.prototype.start = function (...when) {
      counted.notes += 1;
      return start.apply(this, when);
    };
  });
  await page.reload();
  const notes = () =>
    page.evaluate(() => (window as unknown as { notes: number }).notes);
  const talk = () => ann.api('POST', '/chat/send', { room, content: 'Hello' });
  const badge = page.getByRole('link', { name: /^Chats/ });
  await talk();
  await expect(badge).toContainText('1');
  await page.waitForTimeout(1200);
  expect(await notes()).toBe(0);

  await page.getByText('Play a sound for new messages').click();
  await expect(
    page.getByRole('switch', { name: /^Play a sound/ }),
  ).toBeChecked();
  await expect.poll(notes).toBe(2);
  // Several at once are heard as one, so this one comes a little later.
  await page.waitForTimeout(1200);
  await talk();
  await expect.poll(notes).toBe(4);
  // A muted chat is quiet.
  await bob.api('PATCH', `/rooms/${room}/me`, { notify: 'off' });
  await page.waitForTimeout(500);
  await talk();
  await page.waitForTimeout(1500);
  expect(await notes()).toBe(4);
});

test('a file above the window shows where it goes', async ({ browser }) => {
  const { page, ...ann } = await person(browser, 'ann');
  const room = await makeRoom(ann);
  await enter(page, room);
  const drag = (type: string) =>
    page.evaluate((type) => {
      const data = new DataTransfer();
      data.items.add(new File(['Milk'], 'list.txt', { type: 'text/plain' }));
      document.body.dispatchEvent(
        new DragEvent(type, { bubbles: true, dataTransfer: data }),
      );
    }, type);
  const place = page.getByText('Drop it here to add it to your message');
  await drag('dragenter');
  await expect(place).toBeVisible();
  await drag('dragleave');
  await expect(place).toHaveCount(0);
  await drag('dragenter');
  await drag('drop');
  await expect(place).toHaveCount(0);
  await expect(
    page.getByRole('list', { name: 'Documents to send' }),
  ).toContainText('list.txt');
});

test('a sound comes from a tab that may play it', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await bob.context.addInitScript(() => {
    localStorage.setItem('realtime-chat.sound', 'on');
    const counted = window as unknown as { notes: number };
    counted.notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...when) {
      counted.notes += 1;
      return start.apply(this, when);
    };
    // The way browsers treat a page nobody has pressed anything on.
    if (location.pathname === '/events') {
      AudioContext.prototype.resume = () => new Promise(() => {});
      Object.defineProperty(AudioContext.prototype, 'state', {
        get: () => 'suspended',
      });
    }
  });
  const silent = await bob.context.newPage();
  await Promise.all([silent.goto('/events'), bob.page.goto('/discover')]);
  await expect(silent.getByRole('heading', { name: 'Events' })).toBeVisible();
  await bob.page.getByRole('heading', { name: 'Discover' }).click();
  const notes = (page: Page) =>
    page.evaluate(() => (window as unknown as { notes: number }).notes);
  for (const heard of [2, 4, 6]) {
    await ann.api('POST', '/chat/send', { room, content: 'Hello' });
    await expect.poll(() => notes(bob.page)).toBe(heard);
    await bob.page.waitForTimeout(1200);
  }
  expect(await notes(silent)).toBe(0);
});

test('no hint stays behind when a dialog closes', async ({ browser }) => {
  const { page, ...ann } = await person(browser, 'ann');
  await enter(page, await makeRoom(ann));
  await page
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
    .click();
  await page.getByRole('button', { name: 'Poll', exact: true }).click();
  await page.getByLabel('Question').click();
  await page.keyboard.type('a');
  await page.keyboard.press('Backspace');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.mouse.move(700, 300);
  await page.waitForTimeout(700);
  await expect(hint(page)).toBeHidden();
});
