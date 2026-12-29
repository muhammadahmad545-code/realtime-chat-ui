import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  API,
  box,
  enter,
  joinButton,
  makeRoom,
  messagesIn,
  openAs,
  PASSWORD,
  person,
  roomLink,
  say,
  signUp,
  unique,
} from './helpers';

/** What goes wrong in real life: old browsers, lost files, other people's computers. */

const signIn = async (page: Page, username: string) => {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
};

test('whoever left a room is not put back into it by opening its address', async ({
  browser,
}) => {
  const ann = await account('ann');
  const bob = await person(browser, 'bob');
  const room = await makeRoom(ann, [bob]);
  await enter(bob.page, room);
  await bob.api('POST', `/rooms/${room}/leave`);
  await bob.page.goto(`/chat/${room}`);
  await expect(bob.page.getByRole('alert')).toContainText('Join the group');
  await expect(roomLink(bob.page, room)).toHaveCount(0);
  await joinButton(bob.page).click();
  await say(bob.page, 'Back again');
  await expect(messagesIn(bob.page).getByText('Back again')).toBeVisible();
  await expect(roomLink(bob.page, room)).toBeVisible();
});

test('an address without a group says so, and a new group follows its messages', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = unique('room');
  await openAs(page, ann, `/chat/${room}`);
  await expect(
    page.getByRole('heading', { name: /^Group not found/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'New group' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name', { exact: true }).fill(room);
  await dialog.getByRole('button', { name: 'Create group' }).click();
  await expect(box(page)).toBeVisible();
  // It follows the newest message, also when there are more than fit.
  for (let i = 1; i <= 9; i++) await say(page, `Line ${i}\nwith\nmore\nlines`);
  await expect(messagesIn(page).getByText('Line 9')).toBeInViewport();
});

test('a broken address or a lost file does not leave an empty page', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann);
  // Many hosts refuse this address themselves, so it is opened within the page.
  await page.evaluate(() => {
    history.pushState(null, '', '/chat/%E0%A4%A');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page).toHaveURL(/\/chat\/[^%]*$/);
  await expect(page.getByRole('heading').first()).toBeVisible();

  // As after an update of the site, when the old files are gone.
  await page.route(/EmojiPanel.*\.js/, (route) => route.abort());
  await enter(page, room);
  await box(page).fill('Not lost');
  await page.getByRole('button', { name: 'Emoji and stickers' }).click();
  await expect(page.getByText('The emoji could not be loaded')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveValue('Not lost');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(messagesIn(page).getByText('Not lost')).toBeVisible();
});

test('the next person on the same computer starts at the beginning', async ({
  page,
}) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await box(page).fill('Private thoughts');
  await ann.api('POST', '/auth/logout');
  await expect(page).toHaveURL('/login');
  await signIn(page, bob.username);
  await expect(page).toHaveURL('/');
  await page.goto(`/chat/${room}`);
  await joinButton(page).click();
  await expect(box(page)).toHaveValue('');
});

test('a sign-in that runs out does not lose what you were writing', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await box(page).fill('A long story');
  await ann.api('POST', '/auth/logout');
  await expect(page.getByText('Your sign-in has ended')).toBeVisible();
  await signIn(page, ann.username);
  await expect(page).toHaveURL(`/chat/${room}`);
  await expect(box(page)).toHaveValue('A long story');
});

test('works with blocked storage and in an older browser', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
    const old = HTMLElement.prototype as unknown as Record<string, unknown>;
    delete old.showPopover;
    delete old.hidePopover;
    delete (URL as unknown as Record<string, unknown>).canParse;
  });
  const name = unique('old');
  await signUp(page, name);
  await page.getByRole('button', { name: 'New group' }).first().click();
  await page.getByRole('dialog').getByLabel('Name').fill(unique('room'));
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Create group' })
    .click();
  await say(page, 'See https://example.com');
  await expect(
    messagesIn(page).getByRole('link', { name: 'https://example.com' }),
  ).toBeVisible();
  await (
    await actionsFor(page, 'See https')
  )
    .getByRole('button', { name: 'Star', exact: true })
    .click();
  await expect(messagesIn(page).getByText('Starred')).toBeVisible();
  expect(problems.filter((text) => !/Blocked/.test(text))).toEqual([]);
});

test('many messages written without a connection all arrive, in order', async ({
  page,
  context,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await expect(box(page)).toBeVisible();
  await context.setOffline(true);
  // More than the server takes in ten seconds.
  const texts = Array.from({ length: 13 }, (_, i) => `Offline ${i + 1}`);
  for (const text of texts) await say(page, text);
  await context.setOffline(false);
  const stored = async () =>
    (
      await ann.api<{ messages: { content: string }[] }>('GET', `/chat/${room}`)
    ).messages.map(({ content }) => content);
  await expect.poll(stored, { timeout: 30_000 }).toEqual(texts);
  await expect(page.getByText('Not sent')).toHaveCount(0);
});

test('a later message never overtakes one that has to be sent again', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await expect(box(page)).toBeVisible();
  // Only the first one is lost on the way, after the others are written.
  await page.route(
    '**/chat/send',
    async (route) => {
      await new Promise((done) => setTimeout(done, 1000));
      await route.abort();
    },
    { times: 1 },
  );
  for (const text of ['First', 'Second', 'Third']) await say(page, text);
  const stored = async () =>
    (
      await ann.api<{ messages: { content: string }[] }>('GET', `/chat/${room}`)
    ).messages.map(({ content }) => content);
  await expect
    .poll(stored, { timeout: 15_000 })
    .toEqual(['First', 'Second', 'Third']);
});

test('two quick votes both count, and an unfinished change is kept', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await ann.api('POST', '/chat/send', {
    room,
    content: 'Which days?',
    pollOptions: ['Monday', 'Tuesday', 'Friday'],
    pollMultiple: true,
  });
  await ann.api('POST', '/chat/send', { room, content: 'Helo all' });
  await openAs(page, ann, `/chat/${room}`);
  const answer = (name: string) =>
    messagesIn(page).getByRole('button', { name: new RegExp(`^${name}`) });
  // A slow server, so that the second click comes before the first answer.
  await page.route(/\/vote$/, async (route) => {
    await new Promise((done) => setTimeout(done, 400));
    await route.continue();
  });
  await answer('Monday').click();
  await answer('Friday').click();
  await expect(answer('Monday')).toHaveAccessibleName('Monday 1 vote');
  await expect(answer('Friday')).toHaveAccessibleName('Friday 1 vote');
  await expect(answer('Monday')).toHaveAttribute('aria-pressed', 'true');

  const edit = async () =>
    (await actionsFor(page, 'Helo all'))
      .getByRole('button', { name: 'Edit' })
      .click();
  await edit();
  const field = page.getByRole('main').locator('textarea');
  await field.fill('Hello all of you');
  // Looking at something else first, or stopping by accident.
  await page.getByRole('button', { name: 'Stop editing' }).click();
  await expect(field).toHaveValue('');
  await edit();
  await expect(field).toHaveValue('Hello all of you');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(messagesIn(page).getByText('Hello all of you')).toBeVisible();
});

test('too many open windows are explained, and one works again later', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  // Twenty other windows, opened by plain connections of the same person.
  await page.goto('/theme.js');
  await page.evaluate(
    async ([api, token]) => {
      const url = `${api!.replace('http', 'ws')}/socket.io/?EIO=4&transport=websocket`;
      const all = Array.from(
        { length: 20 },
        () =>
          new Promise<WebSocket>((done) => {
            const socket = new WebSocket(url);
            socket.onmessage = ({ data }) => {
              const text = String(data);
              if (text.startsWith('0')) {
                socket.send(`40${JSON.stringify({ token })}`);
              }
              if (text === '2') socket.send('3');
              if (text.startsWith('40')) done(socket);
            };
          }),
      );
      (window as unknown as { open20: unknown }).open20 =
        await Promise.all(all);
    },
    [API, ann.token],
  );
  const other = await page.context().newPage();
  await openAs(other, ann, '/');
  await expect(other.getByText('open in too many places')).toBeVisible();
  await page.close();
  await expect(other.getByText('open in too many places')).toHaveCount(0, {
    timeout: 15_000,
  });
  await enter(other, room);
});

test('every page says so when the server cannot be reached', async ({
  page,
}) => {
  const ann = await account('ann');
  await page.clock.install();
  await page.route(/:3210\//, (route) => route.abort());
  await page.routeWebSocket(/:3210\//, (ws) => ws.close());
  for (const path of ['/', '/discover', '/activity', '/starred']) {
    await openAs(page, ann, path);
    // It could be asleep, so the site first gives it two minutes to wake up.
    await expect(page.getByText('Cannot reach the server')).toHaveCount(0);
    await page.clock.fastForward(121_000);
    await expect(
      page.getByText('Cannot reach the server').first(),
    ).toBeVisible();
    await expect(page.getByText('Loading…')).toHaveCount(0);
  }
  // It goes on by itself when the server is back.
  await page.unrouteAll();
  // Its old address is still in some notifications and shortcuts.
  await openAs(page, ann, '/inbox');
  await expect(page).toHaveURL('/activity');
  await expect(page.getByText('Cannot reach the server')).toHaveCount(0);
});

test('a part of the site that fails to load for a moment is tried again', async ({
  page,
}) => {
  let tries = 0;
  // The first two times it does not get through.
  await page.route(/DiscoverPage.*\.js/, (route) =>
    ++tries < 3 ? route.abort() : route.continue(),
  );
  await openAs(page, await account('ann'));
  await page.getByRole('link', { name: 'Discover', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Discover' })).toBeVisible();
  expect(tries).toBe(3);
});
