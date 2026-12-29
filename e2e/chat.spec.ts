import { expect, test } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  drawPng,
  enter,
  fillRoom,
  live,
  makeRoom,
  member,
  messagesIn,
  openAs,
  person,
  roomLink,
  say,
} from './helpers';

test('two people talk live, with typing, seen and who is online', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await enter(ann.page, room);
  await expect(ann.page.getByText('There are no messages yet')).toBeVisible();
  await say(ann.page, 'Hello <b>there</b>');
  const messages = messagesIn(ann.page);
  await expect(messages.getByText('Hello <b>there</b>')).toBeVisible();
  await expect(messages.getByText('Sent', { exact: true })).toBeVisible();

  // Bob sees it in his list and opens it.
  await roomLink(bob.page, room).click();
  await expect(messagesIn(bob.page)).toContainText('Hello <b>there</b>');
  await expect(messages.getByText(`Seen by ${bob.username}`)).toBeVisible();
  const people = ann.page.getByRole('button', { name: /^Members, / });
  await expect(people).toHaveAccessibleName('Members, 2 online');

  await box(bob.page).pressSequentially('Hi');
  await expect(ann.page.getByText(`${bob.username} is typing`)).toBeVisible();
  await box(bob.page).press('Shift+Enter');
  await box(bob.page).pressSequentially('Ann');
  await box(bob.page).press('Enter');
  await expect(messages.getByText('Hi\nAnn')).toBeVisible();
  await expect(ann.page.getByText(/is typing/)).toBeHidden();

  // Everything is still there after a reload.
  await ann.page.reload();
  await expect(messages.getByText('Hi\nAnn')).toBeVisible();
  await expect(messages.getByText(`Seen by ${bob.username}`)).toBeVisible();

  await bob.context.close();
  await expect(people).toHaveAccessibleName('Members, 1 online');
});

test('answer, react, edit and delete, seen by both', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await enter(ann.page, room);
  await enter(bob.page, room);
  const [annSees, bobSees] = [messagesIn(ann.page), messagesIn(bob.page)];
  await say(ann.page, 'Tea or cofee?');
  await expect(bobSees.getByText('Tea or cofee?')).toBeVisible();

  let menu = await actionsFor(bob.page, 'Tea or cofee?');
  // Not his message, and he does not run the room.
  await expect(menu.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Pin' })).toHaveCount(0);
  await menu.getByRole('button', { name: 'React with 👍' }).click();
  const thumbs = annSees.getByRole('button', {
    name: `👍 from ${bob.username}`,
  });
  await expect(thumbs).toContainText('1');
  await thumbs.click();
  await expect(bobSees.getByRole('button', { name: /^👍 from/ })).toContainText(
    '2',
  );
  await bobSees.getByRole('button', { name: /^👍 from/ }).click();
  await expect(annSees.getByRole('button', { name: /^👍 from/ })).toContainText(
    '1',
  );

  menu = await actionsFor(bob.page, 'Tea or cofee?');
  await menu.getByRole('button', { name: 'Reply' }).click();
  await box(bob.page).fill('Tea');
  await box(bob.page).press('Enter');
  const quote = annSees.getByRole('button', { name: /^In answer to/ });
  await expect(quote).toContainText('Tea or cofee?');

  // Up edits your last message.
  await box(ann.page).press('ArrowUp');
  const edit = ann.page.getByRole('textbox', { name: 'Edit your message' });
  await expect(edit).toHaveValue('Tea or cofee?');
  await edit.fill('Tea or coffee?');
  await edit.press('Enter');
  await expect(bobSees.getByText('Edited')).toBeVisible();
  // The quote changes along.
  await expect(bobSees.getByText('Tea or coffee?')).toHaveCount(2);

  menu = await actionsFor(ann.page, 'Tea or coffee?');
  await ann.page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await annSees
    .getByRole('button', { name: 'Actions for this message from you' })
    .click();
  await menu.getByRole('button', { name: 'Delete' }).click();
  await ann.page
    .getByRole('dialog', { name: 'Delete this message?' })
    .getByRole('button', { name: 'Delete for everyone' })
    .click();
  await expect(bobSees.getByText('Message deleted')).toBeVisible();
  await expect(bobSees.getByText('Tea or coffee?')).toHaveCount(0);
  await expect(quote).toContainText('Deleted message');
  await bob.page.reload();
  await expect(bobSees.getByText('Message deleted')).toBeVisible();
});

test('mentions are suggested, marked and land in Activity', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await enter(ann.page, room);
  await box(ann.page).pressSequentially('Look at this @bo');
  const option = ann.page.getByRole('option', {
    name: new RegExp(bob.username),
  });
  await expect(option).toBeVisible();
  await box(ann.page).press('Enter');
  await expect(box(ann.page)).toHaveValue(`Look at this @${bob.username} `);
  await box(ann.page).press('Enter');

  await expect(roomLink(bob.page, room)).toContainText('you are mentioned');
  const activity = bob.page.getByRole('link', { name: /Activity/ });
  await expect(activity).toContainText('1 new');
  await activity.click();
  await expect(bob.page.getByRole('main')).toContainText(
    `${ann.username} mentioned you in`,
  );
  await expect(activity).not.toContainText('new');
  await bob.page.getByRole('main').getByRole('link').click();
  await expect(messagesIn(bob.page)).toContainText('Look at this');
  await bob.page.reload();
  await expect(messagesIn(bob.page)).toContainText('Look at this');
  await expect(activity).not.toContainText('new');
});

test('notifications follow the choice made for the group', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob]);
  const context = await browser.newContext();
  await context.grantPermissions(['notifications']);
  // Keeps what would be shown on the desktop.
  await context.addInitScript(() => {
    const shown: string[] = [];
    class Fake {
      static permission = 'granted';
      static requestPermission = async () => 'granted';
      onclick = null;
      constructor(title: string, options: { body: string }) {
        shown.push(`${title}: ${options.body}`);
      }
      close() {}
    }
    Object.assign(window, { Notification: Fake, shown });
  });
  const page = await context.newPage();
  const shown = () =>
    page.evaluate(() => (window as unknown as { shown: string[] }).shown);
  const send = (content: string) =>
    ann.api('POST', '/chat/send', { room, content });

  await openAs(page, bob, '/settings/notifications');
  await page.getByText('Show notifications on this device').click();
  await expect(
    page.getByRole('switch', { name: /^Show notifications/ }),
  ).toBeChecked();
  await expect(page.getByRole('link', { name: /Chats/ })).toBeVisible();
  await send('One');
  await expect.poll(shown).toEqual([`${ann.username} in ${room}: One`]);

  await page.getByRole('link', { name: /Chats/ }).click();
  await roomLink(page, room).click();
  await page.getByRole('button', { name: `Group info: ${room}` }).click();
  await page.getByRole('button', { name: /^Mute notifications/ }).click();
  await page.getByRole('button', { name: /^Only mentions/ }).click();
  await expect
    .poll(() => bob.api<{ notify: string }>('GET', `/rooms/${room}`))
    .toMatchObject({ notify: 'mentions' });
  await page.getByRole('link', { name: 'Discover' }).click();
  // While the room is still on screen there is nothing to tell.
  await expect(page.getByRole('heading', { name: 'Discover' })).toBeVisible();
  await send('Two');
  await send(`Three @${bob.username}`);
  await expect.poll(shown).toHaveLength(2);
  expect((await shown())[1]).toContain('Three');

  // The first direct message from someone.
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.api('POST', '/chat/send', { room: name, content: 'Only you' });
  await expect.poll(shown).toHaveLength(3);
  expect((await shown())[2]).toBe(`${ann.username}: Only you`);
});

test('pictures can be sent and opened, and emoji added', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await enter(ann.page, room);
  await enter(bob.page, room);

  await ann.page.getByLabel('Picture', { exact: true }).setInputFiles({
    name: 'big.png',
    mimeType: 'image/png',
    buffer: await drawPng(ann.page, 3200, 1600),
  });
  await expect(ann.page.getByAltText('Picture to send')).toBeVisible();
  await ann.page.getByRole('button', { name: 'Emoji and stickers' }).click();
  await ann.page
    .getByRole('button', { name: 'grinning face', exact: true })
    .click();
  await ann.page.keyboard.press('Escape');
  await expect(box(ann.page)).toHaveValue('😀');
  await ann.page.getByRole('button', { name: 'Send' }).click();

  const open = bob.page.getByRole('button', { name: /^Picture from ann/ });
  await expect(open.locator('img')).toHaveJSProperty('naturalWidth', 1600);
  await expect(messagesIn(bob.page).getByText('😀')).toBeVisible();
  await open.click();
  await expect(bob.page.getByRole('dialog', { name: 'Picture' })).toBeVisible();
  await bob.page.keyboard.press('Escape');
  await expect(bob.page.getByRole('dialog')).toHaveCount(0);

  await ann.page.getByLabel('Picture', { exact: true }).setInputFiles({
    name: 'virus.png',
    mimeType: 'image/png',
    buffer: Buffer.from('nope'),
  });
  await expect(ann.page.getByRole('alert')).toContainText('not a picture');
});

test('long history loads while scrolling and new messages do not pull you down', async ({
  page,
}) => {
  const { room, send } = await fillRoom(70);
  await openAs(page, await member(room), `/chat/${room}`);
  const messages = messagesIn(page);
  const exactly = (text: string) => messages.getByText(text, { exact: true });
  await expect(exactly('Message 70')).toBeInViewport();
  const old = exactly('Message 21');
  await expect(old).toBeAttached();
  await expect(exactly('Message 1')).toHaveCount(0);

  // Reaching the top loads the older ones.
  await old.scrollIntoViewIfNeeded();
  await expect(exactly('Message 1')).toBeAttached();
  // The message being read stays where it was.
  await expect(old).toBeInViewport();

  await send('Fresh news');
  const jump = page.getByRole('button', { name: '1 new message' });
  await expect(jump).toBeVisible();
  await jump.click();
  await expect(exactly('Fresh news')).toBeInViewport();
  await expect(jump).toBeHidden();
});

test('search and pins lead to an old message and back', async ({ page }) => {
  test.slow();
  const { room, owner, send } = await fillRoom(0);
  const needle = await send('The needle (100%)');
  await owner.api('PUT', `/chat/messages/${needle._id}/pin`, { pinned: true });
  const others = await Promise.all(
    Array.from({ length: 14 }, () => account('hay')),
  );
  for (const other of others) await other.api('POST', `/rooms/${room}/join`);
  for (let i = 0; i < 112; i++) {
    await others[i % 14]!.api('POST', '/chat/send', {
      room,
      // The full stop keeps it apart from the time that follows it on the page.
      content: `Hay ${i}.`,
    });
  }
  const history: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.port === '3210' && url.pathname === `/chat/${room}`) {
      history.push(url.search);
    }
  });
  await openAs(page, await member(room), `/chat/${room}`);
  const messages = messagesIn(page);
  await expect(messages.getByText('Hay 111.')).toBeInViewport();
  expect(history).toEqual(['']);

  await page.getByRole('button', { name: 'Search messages' }).click();
  const search = page.getByRole('searchbox', { name: `Search in ${room}` });
  await search.fill('nothing like this');
  await expect(page.getByText('No messages with that text')).toBeVisible();
  // Characters that mean something in a search pattern are plain text here.
  // A slow computer, where a page drawn in the wrong place for a moment matters.
  const slow = await page.context().newCDPSession(page);
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await search.fill('(100%)');
  await page
    .getByRole('list', { name: 'Messages found' })
    .getByRole('button')
    .click();
  await expect(messages.getByText('The needle')).toBeInViewport();
  // Only the part around it was loaded.
  expect(history).toEqual(['', `?around=${needle._id}`]);
  await expect(messages).not.toContainText('Hay 111.');

  // A message sent meanwhile leaves no gap: it shows after going back down.
  await send('Newest of all');
  await page.getByRole('button', { name: '1 new message' }).click();
  await expect(messages.getByText('Newest of all')).toBeInViewport();
  await expect(messages.getByText('Hay 111.')).toBeAttached();

  await page.getByRole('button', { name: 'Chat menu' }).click();
  await page.getByRole('button', { name: 'Pinned messages' }).click();
  await page
    .getByRole('list', { name: 'Pinned messages' })
    .getByRole('button', { name: /needle/ })
    .click();
  await expect(messages.getByText('The needle')).toBeInViewport();
});

test('unread messages are counted in the list and the tab title', async ({
  page,
}) => {
  const [one, two] = await Promise.all([fillRoom(1), fillRoom(0)]);
  await openAs(page, await member(one.room), `/chat/${one.room}`);
  await expect(messagesIn(page).getByText('Message 1')).toBeVisible();
  await enter(page, two.room);
  const link = roomLink(page, one.room);
  await expect(link).toBeVisible();
  await expect(link).not.toContainText('unread');

  await one.send('a');
  await one.send('b');
  await expect(link).toContainText('2 unread');
  await expect(page).toHaveTitle(`(2) ${two.room} · Realtime Chat`);
  await page.reload();
  await expect(link).toContainText('2 unread');
  await link.click();
  await expect(
    messagesIn(page).getByText('New', { exact: true }),
  ).toBeVisible();
  await expect(link).not.toContainText('unread');
  await page.reload();
  await expect(link).toBeVisible();
  await expect(link).not.toContainText('unread');
});

test('nothing is lost, doubled or mixed up when the connection drops', async ({
  page,
  context,
}) => {
  const { room, send, owner } = await fillRoom(1);
  await openAs(page, await member(room), `/chat/${room}`);
  const messages = messagesIn(page);
  await expect(messages.getByText('Message 1')).toBeVisible();
  const wrong = await send('Wrong tim');

  await context.setOffline(true);
  await expect(page.getByText('Connecting…')).toBeVisible();
  await send('While you were away');
  // Also what was changed in the meantime must be right afterwards.
  await owner.api('PATCH', `/chat/messages/${wrong._id}`, {
    content: 'Right time',
  });
  await say(page, 'Offline one');
  await say(page, 'Offline two');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Not sent' }),
  ).toHaveCount(2);

  await context.setOffline(false);
  await expect(messages.getByText('While you were away')).toBeVisible();
  await expect(messages.getByText('Right time')).toBeVisible();
  // They go out by themselves, in order.
  await expect(messages.getByText('Sent', { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  // The server saved this one, but its answer got lost.
  await page.route(
    '**/chat/send',
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await say(page, 'Only once');
  await expect(messages.getByText('Only once')).toHaveCount(1);
  await page.reload();
  await live(page);
  await expect(messages.getByText('Only once')).toHaveCount(1);
  await expect(messages.getByText(/^(Offline|Only)/)).toHaveText([
    'Offline one',
    'Offline two',
    'Only once',
  ]);
});

test('messages written quickly keep their order', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await live(page);
  // The first is slow on its way.
  await page.route(
    '**/chat/send',
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.continue();
    },
    { times: 1 },
  );
  const texts = ['q1', 'q2', 'q3', 'q4'];
  for (const text of texts) await say(page, text);
  await expect(
    messagesIn(page).getByText('Sent', { exact: true }),
  ).toBeVisible();
  await expect(messagesIn(page).getByText(/^q\d$/)).toHaveText(texts);
  await expect(page.getByText('Sending…')).toHaveCount(0);
  await page.reload();
  await expect(messagesIn(page).getByText(/^q\d$/)).toHaveText(texts);
});

test('a half-written message waits when you change rooms', async ({ page }) => {
  const ann = await account('ann');
  const [one, two] = [await makeRoom(ann), await makeRoom(ann)];
  await openAs(page, ann);
  await roomLink(page, one).click();
  await box(page).fill('Not finished');
  await roomLink(page, two).click();
  await expect(box(page)).toHaveValue('');
  await roomLink(page, one).click();
  await expect(box(page)).toHaveValue('Not finished');
});

test('leaving with an unsent message asks first', async ({ page, context }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await live(page);
  await context.setOffline(true);
  await say(page, 'Still here');
  await expect(page.getByRole('alert')).toContainText('Not sent');
  const asked = page.waitForEvent('dialog');
  void page.close({ runBeforeUnload: true });
  const dialog = await asked;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(messagesIn(page).getByText('Still here')).toHaveCount(0);
});

test('moving between pages keeps the one live connection', async ({ page }) => {
  let sockets = 0;
  page.on('websocket', () => sockets++);
  const ann = await account('ann');
  const [one, two] = [await makeRoom(ann), await makeRoom(ann)];
  await openAs(page, ann);
  await roomLink(page, one).click();
  await live(page);
  await roomLink(page, two).click();
  await live(page);
  await page.getByRole('link', { name: 'Discover' }).click();
  await expect(page.getByRole('list', { name: 'Public groups' })).toBeVisible();
  await page.getByRole('link', { name: 'Chats' }).click();
  await roomLink(page, one).click();
  await live(page);
  expect(sockets).toBe(1);
});

test('a message that arrives while the list of chats loads is not lost from it', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await ann.api('POST', '/chat/send', { room, content: 'one' });
  await expect(roomLink(bob.page, room)).toContainText('one');
  // The next answer is on its way for so long that it is old when it arrives.
  await bob.page.route(
    '**/rooms',
    async (route) => {
      const response = await route.fetch();
      await ann.api('POST', '/chat/send', { room, content: 'two' });
      await expect(roomLink(bob.page, room)).toContainText('two');
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const again = bob.page.waitForResponse('**/rooms');
  await bob.api('PATCH', `/rooms/${room}/me`, { notify: 'mentions' });
  await again;
  await bob.page.waitForTimeout(500);
  await expect(roomLink(bob.page, room)).toContainText('two');
});
