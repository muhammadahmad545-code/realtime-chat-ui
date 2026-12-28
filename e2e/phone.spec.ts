import { expect, test } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  fillRoom,
  makeRoom,
  messagesIn,
  noSidewaysScroll,
  openAs,
  roomLink,
} from './helpers';

test('rooms and chat take turns on a phone', async ({ page }) => {
  const { room } = await fillRoom(30);
  const ann = await account('ann');
  await ann.api('POST', `/rooms/${room}/join`);
  await openAs(page, ann);
  await noSidewaysScroll(page);
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toBeInViewport();

  await roomLink(page, room).tap();
  await expect(roomLink(page, room)).toBeHidden();
  await expect(nav).toBeHidden();
  const messages = messagesIn(page);
  await expect(messages.getByText('Message 30')).toBeInViewport();

  const emojiSearch = page.getByLabel('Type to search for an emoji');

  // Enter makes a new line here; the button sends.
  await box(page).fill('First line');
  await box(page).press('Enter');
  await box(page).pressSequentially(`https://example.com/${'long'.repeat(40)}`);
  await page.getByRole('button', { name: 'Send' }).tap();
  await expect(messages.getByText('First line')).toBeInViewport();
  await noSidewaysScroll(page);

  await page.getByRole('button', { name: 'Emoji and stickers' }).tap();
  await expect(emojiSearch).toBeInViewport();
  await noSidewaysScroll(page);
  await page.keyboard.press('Escape');

  // The menu of a message comes from the bottom.
  await messages
    .getByRole('button', { name: 'Actions for this message from you' })
    .tap();
  const menu = page.getByRole('dialog', { name: 'Message actions' });
  await expect(menu).toBeInViewport({ ratio: 1 });
  await menu.getByRole('button', { name: 'More emoji' }).tap();
  await expect(emojiSearch).toBeInViewport();
  await noSidewaysScroll(page);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Members, 1 online' }).tap();
  const panel = page.getByRole('complementary', { name: 'Group info' });
  await expect(panel).toContainText('(you)');
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: 'Close info' }).tap();
  await expect(panel).toHaveCount(0);
  await page.getByRole('link', { name: 'Back', exact: true }).tap();
  await expect(roomLink(page, room)).toBeVisible();
});

test('the back button of the phone closes what covers the chat', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann);
  await roomLink(page, room).tap();
  await page.getByRole('button', { name: 'Members, 1 online' }).tap();
  const panel = page.getByRole('complementary', { name: 'Group info' });
  await panel.getByRole('button', { name: 'Back to group info' }).tap();
  await panel.getByRole('button', { name: /^Group settings/ }).tap();
  await expect(panel.getByLabel('Name', { exact: true })).toBeVisible();
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await expect(box(page)).toBeVisible();
  await page.goBack();
  await expect(roomLink(page, room)).toBeVisible();
});

test('direct messages on a phone', async ({ page }) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  await openAs(page, ann);
  await page.getByRole('button', { name: 'New chat' }).first().tap();
  await page.getByRole('searchbox').fill(bob.username);
  await page.getByRole('button', { name: `Message ${bob.username}` }).tap();
  await box(page).fill('Hello from my phone');
  await page.getByRole('button', { name: 'Send' }).tap();
  await expect(
    messagesIn(page).getByText('Hello from my phone'),
  ).toBeInViewport();
  await noSidewaysScroll(page);
  await page.getByRole('link', { name: 'Back', exact: true }).tap();
  await expect(roomLink(page, bob.username)).toContainText('Hello from my');
});

test('the arrow goes back, so the phone does not lead into the room again', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, '/discover');
  await page.getByRole('link', { name: 'Chats', exact: true }).tap();
  await roomLink(page, room).tap();
  await page.getByRole('link', { name: 'Back', exact: true }).tap();
  await expect(roomLink(page, room)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/discover');

  // A room that is not there has a way out too.
  await page.goto('/chat/not-a-room-at-all');
  await page.getByRole('link', { name: 'Your chats' }).tap();
  await expect(roomLink(page, room)).toBeVisible();
});

test('voice, polls and saving on a phone', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  // The microphone itself is tested on the desktop; here it stays off.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
  });
  await openAs(page, ann);
  await roomLink(page, room).tap();
  await page.getByRole('button', { name: 'Record a voice message' }).tap();
  await expect(page.getByText('Starting the microphone…')).toBeInViewport();
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: 'Delete recording' }).tap();

  await page
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
    .tap();
  await page.getByRole('button', { name: 'Poll', exact: true }).tap();
  await page.getByLabel('Question').fill('Tea?');
  await page.getByLabel('Answer 1').fill('Yes');
  await page.getByLabel('Answer 2').fill('No');
  await page.getByLabel('Allow more than one answer').check();
  await page.getByRole('button', { name: 'Send poll' }).tap();
  const yes = messagesIn(page).getByRole('button', { name: /^Yes/ });
  await yes.tap();
  await messagesIn(page).getByRole('button', { name: /^No / }).tap();
  await expect(yes).toHaveAccessibleName('Yes 1 vote');
  await expect(yes).toHaveAttribute('aria-pressed', 'true');

  const menu = await actionsFor(page, 'Tea?');
  await expect(menu).toBeInViewport({ ratio: 1 });
  await menu.getByRole('button', { name: 'Star', exact: true }).tap();
  await page.getByRole('link', { name: 'Back', exact: true }).tap();
  // There are five places at the bottom; this one is in the menu above the chats.
  await page.getByRole('button', { name: 'Menu', exact: true }).tap();
  await page.getByRole('button', { name: 'Starred messages' }).tap();
  await expect(
    page.getByRole('list', { name: 'Starred messages' }),
  ).toContainText('Poll: Tea?');
  await noSidewaysScroll(page);
});

test('holding a finger on a chat opens its actions', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann);
  const link = roomLink(page, room);
  const box = (await link.boundingBox())!;
  const at = { x: box.x + 60, y: box.y + box.height / 2 };
  const touch = await page.context().newCDPSession(page);
  const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = at.y) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: at.x, y }],
    });
  const remove = page.getByRole('button', { name: 'Delete chat for me' });

  // Scrolling is not holding.
  await finger('touchStart');
  await finger('touchMove', at.y + 40);
  await page.waitForTimeout(700);
  await finger('touchEnd');
  await expect(remove).toHaveCount(0);

  await finger('touchStart');
  await expect(remove).toBeInViewport();
  await finger('touchEnd');
  // Letting go neither opens the chat nor closes the menu.
  await page.waitForTimeout(400);
  await expect(page).toHaveURL('/');
  await expect(remove).toBeInViewport();
  await remove.tap();
  await page.getByRole('button', { name: 'Delete for me' }).tap();
  await expect(link).toHaveCount(0);

  await page.getByLabel('Search chats and messages').fill(room);
  await link.tap();
  await expect(page).toHaveURL(`/chat/${room}`);
});

test('a message is pulled to answer it, and held for its menu', async ({
  page,
  context,
}) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob]);
  await bob.api('POST', '/chat/send', { room, content: 'Pull me' });
  await openAs(page, ann);
  await roomLink(page, room).tap();
  await expect(messagesIn(page).getByText('Pull me')).toBeVisible();
  const at = (await messagesIn(page).getByText('Pull me').boundingBox())!;
  const x = at.x + 10;
  const y = at.y + at.height / 2;
  const finger = await context.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', to = x) =>
    finger.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: to, y }],
    });
  const pull = async (far: number) => {
    await touch('touchStart');
    for (let step = 1; step <= 8; step++) {
      await touch('touchMove', x + (far * step) / 8);
      await page.waitForTimeout(16);
    }
    // After a flick, a browser takes the next tap only as stopping the movement.
    await page.waitForTimeout(150);
    await touch('touchMove', x + far);
    await touch('touchEnd');
  };
  const answering = page.getByRole('button', { name: 'Do not reply' });

  // A little is not enough.
  await pull(30);
  await expect(answering).toHaveCount(0);
  await pull(110);
  await expect(answering).toBeVisible();
  await noSidewaysScroll(page);
  const after = (await messagesIn(page).getByText('Pull me').boundingBox())!;
  expect(after.x).toBe(at.x);
  await answering.tap();
  await expect(answering).toHaveCount(0);
  // The message moves down again.
  await expect
    .poll(
      async () =>
        (await messagesIn(page).getByText('Pull me').boundingBox())!.y,
    )
    .toBe(at.y);
  await touch('touchStart');
  const menu = page.getByRole('dialog', { name: 'Message actions' });
  await expect(menu).toBeVisible();
  await touch('touchEnd');
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Reply' }).tap();
  await expect(answering).toBeVisible();
});

test('a pull that takes long opens the menu or answers, never both', async ({
  page,
  context,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await ann.api('POST', '/chat/send', { room, content: 'Pull me' });
  await openAs(page, ann);
  await roomLink(page, room).tap();
  const text = messagesIn(page).getByText('Pull me');
  await expect(text).toBeVisible();
  const at = (await text.boundingBox())!;
  const finger = await context.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', far = 0) =>
    finger.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd' ? [] : [{ x: at.x + 10 - far, y: at.y + 10 }],
    });
  const menu = page.getByRole('dialog', { name: 'Message actions' });
  await touch('touchStart', 200);
  await expect(menu).toBeVisible();
  for (const far of [150, 100, 50, 0]) await touch('touchMove', far);
  await touch('touchEnd');
  await expect(menu).toBeVisible();
  await expect(page.getByRole('button', { name: 'Do not reply' })).toHaveCount(
    0,
  );
});

test('Enter sends on a phone too, for those who want that', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, '/settings/chats');
  const enter = page.getByRole('switch', { name: 'Send with the Enter key' });
  await expect(enter).not.toBeChecked();
  await page.getByText('Send with the Enter key').tap();
  await expect(enter).toBeChecked();
  await page.goto(`/chat/${room}`);
  await box(page).fill('With one key');
  await box(page).press('Enter');
  await expect(messagesIn(page).getByText('With one key')).toBeVisible();
  await expect(box(page)).toHaveValue('');
});
