import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  countNotes,
  drawPng,
  enter,
  makeRoom,
  messagesIn,
  noSidewaysScroll,
  notesIn,
  openAs,
  person,
  roomLink,
  say,
  signOut,
} from './helpers';
import { LETTERS, SIZES, SPACES } from '../src/lib/theme';

const pick = (page: Page, group: string, name: string) =>
  page
    .getByRole('group', { name: group, exact: true })
    .getByText(name, { exact: true })
    .click();
const root = (page: Page) => page.locator('html');
const styleOf = (page: Page, name: string) =>
  page.evaluate(
    (name) =>
      getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
    name,
  );
/** Longer than a page waits before it says something, and than sounds are kept apart. */
const LATER = 1500;

test('every look shows at once, stays, and can all be undone', async ({
  page,
}) => {
  await openAs(page, await account('ann'), '/settings/appearance');
  const reset = page.getByRole('button', { name: 'Set all back to usual' });
  await expect(reset).toBeDisabled();
  const second = await page.context().newPage();
  await second.goto('/discover');

  await pick(page, 'Light or dark', 'Black');
  await pick(page, 'Colour', 'Red');
  await pick(page, 'Font', 'Like a book');
  await pick(page, 'Shape of messages', 'Square');
  await pick(page, 'Space between messages and chats', 'Closer together');
  await pick(page, 'Background of your chats', 'Zigzag');
  await page.getByText('Animations').click();
  const chosen = {
    'data-colour': 'red',
    'data-letters': 'book',
    'data-shape': 'square',
    'data-space': 'tight',
    'data-backdrop': 'zigzag',
    'data-movement': 'less',
  };
  const isChosen = async (page: Page) => {
    await expect(root(page)).toHaveClass(/dark black/);
    for (const [name, value] of Object.entries(chosen)) {
      await expect(root(page)).toHaveAttribute(name, value);
    }
  };
  await isChosen(page);
  // Also in another tab that was open already.
  await isChosen(second);
  await page.reload();
  await isChosen(page);
  await expect(
    page.getByRole('radio', { name: 'Square', exact: true }),
  ).toBeChecked();
  expect(
    await page
      .locator('.bubble-mine')
      .first()
      .evaluate((bubble) => getComputedStyle(bubble).borderTopLeftRadius),
  ).toBe('4px');

  await reset.click();
  await expect(root(page)).toHaveAttribute('data-colour', 'petrol');
  await expect(root(page)).not.toHaveClass(/dark/);
  await expect(reset).toBeDisabled();
  await page.getByRole('button', { name: 'Undo' }).click();
  await isChosen(page);
});

test('a colour of your own is mixed with a slider', async ({ page }) => {
  await openAs(page, await account('ann'), '/settings/appearance');
  await expect(page.getByRole('slider')).toHaveCount(0);
  await pick(page, 'Colour', 'My own colour');
  const slider = page.getByRole('slider', { name: /^Mix your own colour/ });
  const colourOf = () =>
    page
      .locator('.bubble-mine')
      .first()
      .evaluate((bubble) => getComputedStyle(bubble).backgroundColor);
  await slider.fill('30');
  const red = await colourOf();
  await expect(slider).toHaveAttribute('aria-valuetext', 'Red');
  await slider.fill('250');
  expect(await colourOf()).not.toBe(red);
  await page.reload();
  await expect(slider).toHaveValue('250');
  expect(await styleOf(page, '--own-hue')).toBe('250');
});

test('a photo of your own is behind the chats, until you sign out', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await ann.api('POST', '/chat/send', { room, content: 'On a photo' });
  await openAs(page, ann, '/settings/appearance');
  const requests: string[] = [];
  page.on('request', (request) => {
    const isLive = request.url().includes('/socket.io/');
    if (request.method() !== 'GET' && !isLive) requests.push(request.url());
  });
  const field = page.getByLabel('Photo behind your chats');
  await field.setInputFiles({
    name: 'x.txt',
    mimeType: 'image/png',
    buffer: Buffer.from('no picture'),
  });
  await expect(
    page.getByText('That file is not a picture this browser can open.'),
  ).toBeVisible();
  await field.setInputFiles({
    name: 'field.png',
    mimeType: 'image/png',
    buffer: await drawPng(page, 2400, 1200),
  });
  await expect(root(page)).toHaveAttribute('data-backdrop', 'photo');
  await page
    .getByRole('slider', { name: /^How clear the photo is/ })
    .fill('100');
  expect(await styleOf(page, '--photo-clear')).toBe('100%');
  // It stays on this device.
  expect(requests).toEqual([]);

  await page.goto(`/chat/${room}`);
  await expect(messagesIn(page).getByText('On a photo')).toBeVisible();
  const behind = await page
    .locator('section .backdrop')
    .evaluate((part) => getComputedStyle(part).backgroundImage);
  expect(behind).toContain('data:image/jpeg');
  // Text on it stays easy to read.
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);

  // Another background, and the photo again.
  await page.goto('/settings/appearance');
  await pick(page, 'Background of your chats', 'Dots');
  await page.getByRole('button', { name: 'Show my photo again' }).click();
  await expect(root(page)).toHaveAttribute('data-backdrop', 'photo');
  await page.goto('/settings');
  await signOut(page);
  await expect(page).toHaveURL(/login|\/$/);
  expect(
    await page.evaluate(() => localStorage.getItem('realtime-chat.photo')),
  ).toBeNull();
  await expect(root(page)).toHaveAttribute('data-backdrop', 'glow');
});

test('the time, the last message and statuses in the list', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann', '/settings/appearance', { locale: 'en-US' }),
    account('bob'),
  ]);
  const { page } = ann;
  const room = await makeRoom(ann, [bob]);
  await ann.api('POST', '/direct', { username: bob.username });
  await bob.api('POST', '/statuses', { text: 'At the sea', colour: 'gold' });
  await bob.api('POST', '/chat/send', { room, content: 'Nobody sees this' });
  const { name: direct } = await bob.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  await bob.api('POST', '/chat/send', { room: direct, content: 'Hi' });
  await page.goto('/');
  const link = roomLink(page, room);
  await expect(link).toContainText(/\d [AP]M/);
  await expect(link).toContainText('Nobody sees this');
  const statuses = page.getByRole('group', { name: 'Statuses' });
  await expect(statuses).toBeVisible();

  await page.goto('/settings/appearance');
  await pick(page, 'How the time is shown', '24 hours (17:30)');
  await page.goto('/settings/chats');
  await page.getByText('Show the last message of each chat').click();
  await page.getByText('Show statuses above your chats').click();
  await page.goto('/');
  await expect(link).toContainText(/\d\d:\d\d/);
  await expect(link).not.toContainText(/[AP]M/);
  await expect(link).not.toContainText('Nobody sees this');
  await expect(link).toContainText('unread');
  await expect(statuses).toHaveCount(0);
  await page.goto(`/chat/${room}`);
  await box(page).fill('Not for others');
  await expect(messagesIn(page).locator('time').first()).toHaveText(
    /^\d\d:\d\d$/,
  );
  await page
    .getByRole('link', { name: 'Realtime Chat' })
    .or(page.getByRole('link', { name: 'Home page' }))
    .first()
    .click();
  await expect(link).toContainText('Draft');
  await expect(link).not.toContainText('Not for others');
});

test('Enter makes a new line when you want that', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, '/settings/chats');
  await page.getByText('Send with the Enter key').click();
  await enter(page, room);
  await box(page).fill('One');
  await box(page).press('Enter');
  await box(page).pressSequentially('Two');
  await expect(box(page)).toHaveValue('One\nTwo');
  await box(page).press('ControlOrMeta+Enter');
  await expect(box(page)).toHaveValue('');
  await expect(messagesIn(page).getByText('One Two')).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('button', { name: /^Keyboard/ }).click();
  const send = page
    .getByRole('dialog')
    .locator('dl > div')
    .filter({ hasText: /^Send/ });
  await expect(send.locator('kbd')).toHaveCount(2);
});

test('every size, space and font looks different from the others', async ({
  page,
}) => {
  await openAs(page, await account('ann'), '/settings/appearance');
  const preview = page.getByRole('img', { name: 'How your chats look now' });
  const height = async () => (await preview.boundingBox())!.height;
  const growing = async (legend: string, names: Record<string, string>) => {
    const heights: number[] = [];
    for (const name of Object.values(names)) {
      await pick(page, legend, name);
      heights.push(await height());
    }
    expect(heights).toEqual([...new Set(heights)].sort((a, b) => a - b));
  };
  await growing('Text size', SIZES);
  await pick(page, 'Text size', 'Normal');
  await growing('Space between messages and chats', SPACES);

  const fonts = new Set<string>();
  for (const name of Object.values(LETTERS)) {
    await pick(page, 'Font', name);
    const font = await preview.evaluate((e) => getComputedStyle(e).fontFamily);
    fonts.add(font);
    // The ones that come with the site are really there.
    if (font.includes('Variable') || font.includes('Comic')) {
      const first = font.split(',')[0]!;
      await expect
        .poll(() =>
          page.evaluate(
            (first) =>
              [...document.fonts].some(
                ({ family, status }) =>
                  status === 'loaded' &&
                  family.replace(/"/g, '') === first.replace(/"/g, ''),
              ),
            first,
          ),
        )
        .toBe(true);
    }
  }
  expect(fonts.size).toBe(Object.keys(LETTERS).length);
});

test('your own emoji for quick reactions', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await ann.api('POST', '/chat/send', { room, content: 'React to me' });
  await openAs(page, ann, '/settings/chats');
  await page.getByRole('button', { name: 'Change 👍' }).click();
  await page.getByLabel('Type to search for an emoji').fill('pizza');
  await page.getByRole('button', { name: 'pepperoni' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Change 👍' })).toHaveCount(0);
  // One that is there already changes places.
  await page.getByRole('button', { name: 'Change 🙏' }).click();
  await page.getByLabel('Type to search for an emoji').fill('pizza');
  await page.getByRole('button', { name: 'pepperoni' }).last().click();
  await expect(page.getByRole('button', { name: /^Change/ })).toHaveText([
    '🙏',
    '❤️',
    '😂',
    '😮',
    '🎉',
    '🍕',
  ]);
  await page.goto(`/chat/${room}`);
  const menu = await actionsFor(page, 'React to me');
  await expect(menu.getByRole('button', { name: /^React with/ })).toHaveCount(
    6,
  );
  await menu.getByRole('button', { name: 'React with 🍕' }).click();
  await expect(
    messagesIn(page).getByRole('button', { name: /^🍕 from/ }),
  ).toBeVisible();
});

test('messages, mentions, one chat and sending each have their own sound', async ({
  browser,
}) => {
  // It has to listen for a while after each step.
  test.slow();
  const ann = await account('ann');
  const bob = await person(browser, 'bob', '/');
  const [room, other] = await Promise.all([
    makeRoom(ann, [bob]),
    makeRoom(ann, [bob]),
  ]);
  const { page } = bob;
  await countNotes(bob.context);
  await page.goto('/settings/notifications');
  const played = async (act: () => Promise<unknown>) => {
    const before = await notesIn(page);
    await act();
    await page.waitForTimeout(LATER);
    return (await notesIn(page)) - before;
  };
  expect(
    await played(() => page.getByText('Play a sound for new messages').click()),
  ).toBe(2);
  // Each one can be heard before it is chosen, and again.
  const harp = () => pick(page, 'Sound for new messages', 'Harp');
  expect(await played(harp)).toBe(5);
  expect(await played(harp)).toBe(5);
  const mention = page.getByLabel(/^When someone writes/);
  expect(await played(() => mention.selectOption('Bell'))).toBe(3);
  expect(await played(() => pick(page, 'Ringtone for calls', 'Calm'))).toBe(2);
  expect(await played(() => pick(page, 'Ringtone for calls', 'No sound'))).toBe(
    0,
  );
  await page.getByRole('slider', { name: /^How loud/ }).fill('90');
  await page.reload();
  await expect(page.getByRole('slider', { name: /^How loud/ })).toHaveValue(
    '90',
  );
  await expect(mention).toHaveValue('bell');

  await page.goto('/');
  await expect(roomLink(page, room)).toBeVisible();
  // Until something is pressed, the browser keeps the page silent.
  await page.getByRole('heading', { name: 'Chats' }).click();
  const send = (to: string, content: string) => () =>
    ann.api('POST', '/chat/send', { room: to, content });
  expect(await played(send(room, 'Hello'))).toBe(5);
  expect(await played(send(room, `Hello @${bob.username}`))).toBe(3);
  // An answer to you counts like your name.
  const mine = await bob.api<{ _id: string }>('POST', '/chat/send', {
    room,
    content: 'What time?',
  });
  expect(
    await played(() =>
      ann.api('POST', '/chat/send', {
        room,
        content: 'At five',
        replyTo: mine._id,
      }),
    ),
  ).toBe(3);
  await roomLink(page, other).hover();
  await page.getByRole('button', { name: `Actions for ${other}` }).click();
  await page.getByRole('button', { name: /^Mute/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Notifications' });
  const own = dialog.getByLabel('Sound of this chat');
  await expect(own).toHaveValue('');
  expect(await played(() => own.selectOption('Pop'))).toBe(1);
  await page.keyboard.press('Escape');
  expect(await played(send(other, 'Hello'))).toBe(1);
  expect(await played(send(room, 'Hello'))).toBe(5);

  await page.goto('/settings/notifications');
  await page.getByText('Play a sound when I send a message').click();
  await enter(page, room);
  expect(await played(() => say(page, 'Whoosh'))).toBe(1);
});

test('quiet hours are quiet, on every device', async ({ browser }) => {
  const ann = await account('ann');
  const bob = await person(browser, 'bob', '/');
  const room = await makeRoom(ann, [bob]);
  const { page } = bob;
  await countNotes(bob.context);
  const second = await bob.context.newPage();
  await Promise.all([
    page.goto('/settings/notifications'),
    second.goto('/settings/notifications'),
  ]);
  await page.getByText('Play a sound for new messages').click();
  const quiet = (page: Page) =>
    page.getByRole('switch', { name: 'Quiet hours every day' });
  await expect(quiet(second)).not.toBeChecked();
  await page.getByText('Quiet hours every day').click();
  await expect(page.getByLabel('From')).toHaveValue('22:00');
  await expect(page.getByLabel('To', { exact: true })).toHaveValue('07:00');
  await expect(quiet(second)).toBeChecked();

  // Most of the day, so it does not matter when this test runs. At half past, because
  // the start must never be the same as the end, which is 07:00 at first.
  const around = (hours: number) =>
    page.evaluate((hours) => {
      const at = new Date(Date.now() + hours * 3_600_000);
      return `${String(at.getHours()).padStart(2, '0')}:30`;
    }, hours);
  const [from, to] = [await around(-1), await around(-3)];
  await page.getByLabel('From').fill(from);
  await page.getByLabel('From').blur();
  await expect(second.getByLabel('From')).toHaveValue(from);
  await page.getByLabel('To', { exact: true }).fill(to);
  await page.getByLabel('To', { exact: true }).blur();
  await expect(second.getByLabel('To', { exact: true })).toHaveValue(to);
  await second.close();

  const send = () => ann.api('POST', '/chat/send', { room, content: 'Hello' });
  const before = await notesIn(page);
  await send();
  await expect(page.getByRole('link', { name: /^Chats/ })).toContainText('1');
  await page.waitForTimeout(LATER);
  expect(await notesIn(page)).toBe(before);

  await page.reload();
  await expect(page.getByLabel('From')).toHaveValue(from);
  // Leaving right after a change does not lose it.
  await page.getByLabel('From').fill('21:15');
  await page.getByRole('link', { name: 'Back to settings' }).click();
  await page.getByRole('link', { name: /^Notifications/ }).click();
  await expect(page.getByLabel('From')).toHaveValue('21:15');
  // Set in another part of the world.
  await expect(page.getByText(/^These are times in/)).toHaveCount(0);
  await bob.api('PUT', '/push/quiet', {
    from: 60,
    to: 120,
    zone: 'America/Argentina/Buenos_Aires',
  });
  await expect(page.getByLabel('From')).toHaveValue('01:00');
  const zone = page.getByText('These are times in Buenos Aires.');
  await expect(zone).toBeVisible();
  await page.getByRole('button', { name: /^Use the time in/ }).click();
  await expect(zone).toHaveCount(0);
  await page.getByText('Quiet hours every day').click();
  await expect(quiet(page)).not.toBeChecked();
  await page.waitForTimeout(500);
  await send();
  await expect.poll(() => notesIn(page)).toBeGreaterThan(0);
});

for (const width of [320, 1280]) {
  test(`all looks at once fit at ${width} pixels`, async ({ page }) => {
    const ann = await account('ann');
    const room = await makeRoom(ann, [await account('bob')]);
    await ann.api('POST', '/chat/send', { room, content: 'Hello '.repeat(20) });
    await page.setViewportSize({ width, height: 740 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openAs(page, ann);
    await page.evaluate(() => {
      const look = {
        theme: 'black',
        colour: 'own',
        hue: '100',
        letters: 'typewriter',
        size: 'most',
        space: 'widest',
        shape: 'round',
        backdrop: 'evening',
      };
      for (const [part, value] of Object.entries(look)) {
        localStorage.setItem(`realtime-chat.${part}`, value);
      }
    });
    for (const path of [
      '/',
      `/chat/${room}`,
      '/discover',
      '/settings',
      '/settings/appearance',
      '/settings/notifications',
      '/settings/chats',
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading').first()).toBeVisible();
      await page.waitForTimeout(300);
      await noSidewaysScroll(page);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      expect
        .soft(
          violations.map((v) => [v.id, v.nodes.map((n) => n.failureSummary)]),
          path,
        )
        .toEqual([]);
    }
  });
}
