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
  person,
  roomLink,
  say,
} from './helpers';

/** Two people with the same room open. */
async function two(browser: Browser) {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  return { ann, bob, room };
}
const panelOf = (page: Page) =>
  page.getByRole('complementary', { name: /info$/ });
const search = (page: Page) =>
  page.getByRole('searchbox', { name: 'Search chats and messages' });
const sendLater = async (page: Page) => {
  await page
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
    .click();
  await page.getByRole('button', { name: 'Send later' }).click();
  return page.getByRole('dialog', { name: /later$/ });
};

test('a message is sent later, in a room', async ({ browser }) => {
  const { ann, bob, room } = await two(browser);
  await box(ann.page).fill('See you tomorrow');
  const dialog = await sendLater(ann.page);
  await expect(dialog.getByLabel('Message')).toHaveValue('See you tomorrow');
  const time = dialog.getByLabel('Date and time');
  const save = dialog.getByRole('button', { name: 'Send later' });
  await dialog.getByRole('button', { name: 'Tomorrow morning' }).click();
  await expect(time).toHaveValue(/T09:00$/);
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(box(ann.page)).toHaveValue('');
  const waiting = ann.page.getByRole('button', {
    name: /^One message goes out tomorrow, 9:00/,
  });
  await expect(waiting).toBeVisible();

  // Only the writer knows about it, on all their pages.
  await expect(bob.page.getByText(/goes out/)).toHaveCount(0);
  const second = await ann.context.newPage();
  await second.goto('/starred');
  const list = second.getByRole('list', { name: 'Messages for later' });
  await expect(list).toContainText('See you tomorrow');

  await waiting.click();
  await ann.page.getByRole('button', { name: 'Change' }).click();
  const change = ann.page.getByRole('dialog', { name: /later$/ }).last();
  await change.getByLabel('Message').fill('See you on Monday');
  await change.getByRole('button', { name: 'Save' }).click();
  await expect(list).toContainText('See you on Monday');
  await list.getByRole('button', { name: 'Send now' }).click();
  await expect(
    messagesIn(bob.page).getByText('See you on Monday'),
  ).toBeVisible();
  await expect(list).toHaveCount(0);
  await expect(waiting).toHaveCount(0);

  // At its own time, without anyone doing anything.
  await ann.api('POST', '/later', {
    room,
    content: 'By itself',
    sendAt: new Date(Date.now() + 1500).toISOString(),
  });
  await expect(messagesIn(bob.page).getByText('By itself')).toBeVisible();
  await expect(messagesIn(ann.page).getByText('By itself')).toBeVisible();
});

test('a message for later that cannot be sent says why', async ({
  browser,
}) => {
  const { ann, bob } = await two(browser);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.page.goto(`/chat/${name}`);
  await box(ann.page).fill('Are you there?');
  const dialog = await sendLater(ann.page);
  await expect(dialog).toHaveAccessibleName(`Send to ${bob.username} later`);
  // A time that is over is not taken.
  await dialog.getByLabel('Date and time').fill('2020-01-01T10:00');
  await dialog.getByRole('button', { name: 'Send later' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('button', { name: 'In one hour' }).click();
  await dialog.getByRole('button', { name: 'Send later' }).click();
  await expect(dialog).toHaveCount(0);

  await bob.api('PUT', `/users/me/blocked/${ann.username}`);
  const [item] = await ann.api<{ _id: string }[]>('GET', '/later');
  await ann.api('PATCH', `/later/${item!._id}`, {
    sendAt: new Date(Date.now() + 1000).toISOString(),
  });
  const failed = ann.page.getByRole('button', {
    name: 'A message for later was not sent',
  });
  await expect(failed).toBeVisible();
  await failed.click();
  await expect(ann.page.getByText(/^Not sent\./)).toBeVisible();
  await ann.page.getByRole('button', { name: 'Delete' }).click();
  await ann.page
    .getByRole('dialog', { name: 'Delete this message?' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(failed).toHaveCount(0);
});

test('one search finds messages in all chats', async ({ browser }) => {
  const { ann, bob, room } = await two(browser);
  const { name } = await bob.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  await say(bob.page, 'The umbrella is in the car');
  await bob.api('POST', '/chat/send', {
    room: name,
    content: 'Your umbrella, not mine',
  });
  await ann.page.goto('/discover');
  await expect(
    ann.page.getByRole('heading', { name: 'Discover' }),
  ).toBeVisible();
  await ann.page.keyboard.press('ControlOrMeta+k');
  await expect(search(ann.page)).toBeFocused();
  await ann.page.keyboard.type('umbrella');
  const found = ann.page.getByRole('region', { name: 'Messages found' });
  await expect(found.getByRole('listitem')).toHaveCount(2);
  await expect(found.getByRole('listitem').first()).toContainText(bob.username);
  await found.getByRole('link', { name: new RegExp(room) }).click();
  await expect(
    messagesIn(ann.page).getByText('The umbrella is in the car'),
  ).toBeInViewport();
  // The other result is still there.
  await found.getByRole('link', { name: /not mine/ }).click();
  await expect(messagesIn(ann.page).getByText('not mine')).toBeInViewport();
  await search(ann.page).fill('nothing like this');
  await expect(found.getByText('No messages with that text')).toBeVisible();
});

test('shared pictures and links are in one place', async ({ browser }) => {
  const { ann, bob, room } = await two(browser);
  await openPanel(ann.page, /^Group info: /);
  const panel = panelOf(ann.page);
  await panel.getByRole('button', { name: /^Media, links/ }).click();
  await expect(panel.getByText('No pictures have been sent')).toBeVisible();

  // It fills by itself while it is open.
  await bob.page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'a.png',
      mimeType: 'image/png',
      buffer: await drawPng(bob.page, 300, 200),
    });
  await bob.page.getByRole('button', { name: 'Send' }).click();
  const picture = panel.getByRole('button', { name: /^Picture from bob/ });
  await expect(picture).toBeVisible();
  await say(bob.page, 'Read https://example.com/news and tell me');
  await panel.getByRole('button', { name: 'Links' }).click();
  await expect(
    panel.getByRole('link', { name: 'example.com/news' }),
  ).toHaveAttribute('href', 'https://example.com/news');

  await panel.getByRole('button', { name: 'Media', exact: true }).click();
  await picture.click();
  await ann.page.getByRole('button', { name: 'Show in the chat' }).click();
  await expect(ann.page.getByRole('dialog')).toHaveCount(0);
  await expect(
    messagesIn(ann.page).getByRole('button', { name: /^Picture from/ }),
  ).toBeInViewport();

  // In a conversation it only has what is from there.
  const { name } = await bob.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  await bob.api('POST', '/chat/send', { room: name, content: 'Hi' });
  await ann.page.goto(`/chat/${name}`);
  await openPanel(ann.page, /^Contact info: /);
  await panel.getByRole('button', { name: /^Media, links/ }).click();
  await expect(panel.getByText('No pictures have been sent')).toBeVisible();
  expect(room).toBeTruthy();
});

test('a chat is marked as unread and read again', async ({ browser }) => {
  const { ann, bob, room } = await two(browser);
  await say(ann.page, 'Think about it');
  await expect(messagesIn(ann.page).getByText('Seen')).toBeVisible();
  const { page } = bob;
  const link = roomLink(page, room);
  const open = async () => {
    await link.hover();
    await page.getByRole('button', { name: `Actions for ${room}` }).click();
  };
  await open();
  await page.getByRole('button', { name: 'Mark as unread' }).click();
  // The open chat closes; else it would count as read again at once.
  await expect(page).toHaveURL('/');
  await expect(link).toContainText('Marked as unread');
  const chats = page.getByRole('link', { name: /^Chats/ });
  await expect(chats).toContainText('1 new');
  await page.reload();
  await expect(link).toContainText('Marked as unread');
  await open();
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await expect(link).not.toContainText('Marked as unread');
  await expect(chats).not.toContainText('new');

  // New messages are read without opening them, and opening clears the mark.
  await say(ann.page, 'And?');
  await expect(link).toContainText('1 unread');
  await open();
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await expect(link).not.toContainText('1 unread');
  await link.click();
  await openPanel(page, `Group info: ${room}`);
  await panelOf(page).getByRole('button', { name: 'Mark as unread' }).click();
  await expect(link).toContainText('Marked as unread');
  await link.click();
  await expect(link).not.toContainText('Marked as unread');
});

test('messages disappear, in a room and between two people', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.api('POST', '/chat/send', { room: name, content: 'This stays' });
  // A day is too long for a test: it hears from the "server" that the time is over.
  let tell: (text: string) => void = () => {};
  await bob.page.routeWebSocket(/socket\.io/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => server.send(message));
    server.onMessage((message) => ws.send(message));
    tell = (text) => ws.send(text);
  });
  await bob.page.goto(`/chat/${name}`);
  await ann.page.goto(`/chat/${name}`);
  await openPanel(bob.page, /^Contact info: /);
  await panelOf(bob.page)
    .getByLabel('New messages disappear')
    .selectOption('After 7 days');
  // Going through the list with the arrow keys must not change it yet.
  await bob.page
    .getByRole('button', { name: 'Let them disappear after 7 days' })
    .click();
  const line = 'New messages disappear after 7 days';
  await expect(ann.page.getByText(line)).toBeVisible();
  await say(ann.page, 'Only for a week');
  const message = messagesIn(bob.page)
    .getByRole('listitem')
    .filter({ hasText: 'Only for a week' });
  await expect(message).toContainText('Disappears ');
  await (
    await actionsFor(bob.page, 'Only for a week')
  )
    .getByRole('button', { name: 'Reply' })
    .click();
  await say(bob.page, 'An answer');
  const quote = messagesIn(bob.page)
    .getByRole('listitem')
    .filter({ hasText: 'An answer' });
  await expect(quote).toContainText('Only for a week');
  await expect(quote).toContainText('Seen');

  const { messages } = await bob.api<{ messages: { _id: string }[] }>(
    'GET',
    `/chat/${name}`,
  );
  const ids = [messages[1]!._id];
  tell(`42${JSON.stringify(['messages:gone', { room: name, ids }])}`);
  await expect(messagesIn(bob.page).getByText('Only for a week')).toHaveCount(
    0,
  );
  await expect(quote).toBeVisible();
  await expect(messagesIn(bob.page).getByText('This stays')).toBeVisible();

  // In a room only the people who run it choose.
  const room = await makeRoom(ann, [bob]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  await openPanel(bob.page, `Group info: ${room}`);
  await expect(
    panelOf(bob.page).getByRole('button', { name: 'Mark as unread' }),
  ).toBeVisible();
  await expect(bob.page.getByLabel('New messages disappear')).toHaveCount(0);
  await openPanel(ann.page, `Group info: ${room}`);
  const choice = ann.page.getByLabel('New messages disappear');
  await choice.selectOption('After one day');
  await ann.page
    .getByRole('button', { name: 'Let them disappear after one day' })
    .click();
  await expect(bob.page.getByText('disappear after one day')).toBeVisible();
  await choice.selectOption('Never');
  await ann.page.getByRole('button', { name: 'Keep them' }).click();
  await expect(bob.page.getByText('disappear after')).toHaveCount(0);
});

test('@everyone calls the whole room', async ({ browser }) => {
  const { ann, bob, room } = await two(browser);
  await bob.page.goto('/discover');
  await box(ann.page).pressSequentially('@eve');
  await ann.page.getByRole('option', { name: /Everyone in the group/ }).click();
  await ann.page.keyboard.type('we start now');
  await ann.page.keyboard.press('Enter');
  const inbox = bob.page.getByRole('link', { name: /^Inbox/ });
  await expect(inbox).toContainText('1 new');
  await inbox.click();
  await expect(
    bob.page.getByRole('list', { name: 'Notifications' }),
  ).toContainText('mentioned you in');

  // Others can write the word, but it calls nobody.
  await enter(bob.page, room);
  await box(bob.page).pressSequentially('@eve');
  await expect(bob.page.getByRole('option')).toHaveCount(0);
  await box(bob.page).pressSequentially('ryone hello');
  await bob.page.keyboard.press('Enter');
  await expect(messagesIn(ann.page).getByText('@everyone hello')).toBeVisible();
  await expect(
    ann.page.getByRole('link', { name: /^Inbox/ }),
  ).not.toContainText('new');
});

test('marks on a phone-sized list of chats are in the details', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await ann.api('POST', '/chat/send', { room, content: 'x' });
  await page.setViewportSize({ width: 390, height: 800 });
  await openAs(page, ann);
  await roomLink(page, room).click();
  await page.getByRole('button', { name: `Group info: ${room}` }).click();
  await panelOf(page).getByRole('button', { name: 'Mark as unread' }).click();
  await expect(page).toHaveURL('/');
  await expect(roomLink(page, room)).toContainText('Marked as unread');
});
