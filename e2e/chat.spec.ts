import { expect, test } from '@playwright/test';
import {
  box,
  drawPng,
  enter,
  fillRoom,
  person,
  say,
  signUp,
  unique,
} from './helpers';

test('two people talk live, with typing, seen and people online', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = unique('room');

  // Ann makes a room by typing its name.
  await ann.page.getByLabel('Find or create a room').fill(room);
  await ann.page.getByRole('button', { name: `Create #${room}` }).click();
  await expect(ann.page.getByText('Nobody has written here yet')).toBeVisible();
  await say(ann.page, 'Hello <b>there</b>');
  const messages = ann.page.getByRole('list', { name: 'Messages' });
  await expect(messages.getByText('Hello <b>there</b>')).toBeVisible();
  await expect(messages.getByText('Sent', { exact: true })).toBeVisible();

  // Bob sees it appear in his list and opens it.
  await bob.page.getByRole('link', { name: new RegExp(room) }).click();
  await expect(bob.page.getByText('Hello <b>there</b>').last()).toBeVisible();
  await expect(messages.getByText(`Seen by ${bob.username}`)).toBeVisible();
  const people = ann.page.getByRole('complementary', { name: 'People online' });
  await expect(people).toContainText('2 online');
  await expect(people).toContainText(bob.username);

  await box(bob.page).pressSequentially('Hi');
  await expect(ann.page.getByText(`${bob.username} is typing`)).toBeVisible();
  await box(bob.page).press('Shift+Enter');
  await box(bob.page).pressSequentially('Ann');
  await box(bob.page).press('Enter');
  await expect(messages.getByText('Hi\nAnn')).toBeVisible();
  await expect(ann.page.getByText(/is typing/)).toBeHidden();

  // Everything is still there after a reload.
  await ann.page.reload();
  await expect(messages.getByRole('listitem')).toHaveCount(3);
  await expect(messages.getByText(`Seen by ${bob.username}`)).toBeVisible();

  await bob.context.close();
  await expect(people).toContainText('1 online');
});

test('pictures can be sent and opened, and emoji added', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = unique('room');
  await enter(ann.page, room);
  await enter(bob.page, room);

  await ann.page.getByLabel('Picture', { exact: true }).setInputFiles({
    name: 'big.png',
    mimeType: 'image/png',
    buffer: await drawPng(ann.page, 3200, 1600),
  });
  await expect(ann.page.getByAltText('Picture to send')).toBeVisible();
  await ann.page.getByRole('button', { name: 'Add an emoji' }).click();
  await ann.page
    .getByRole('button', { name: 'grinning face', exact: true })
    .click();
  await ann.page.keyboard.press('Escape');
  await expect(box(ann.page)).toHaveValue('😀');
  await ann.page.getByRole('button', { name: 'Send' }).click();

  const open = bob.page.getByRole('button', { name: /^Picture from ann/ });
  await expect(open.locator('img')).toHaveJSProperty('naturalWidth', 1600);
  await expect(
    bob.page.getByRole('list', { name: 'Messages' }).getByText('😀'),
  ).toBeVisible();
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
  const room = unique('long');
  const send = await fillRoom(room, 70);
  await signUp(page, unique('ann'));
  await enter(page, room);
  const last = page
    .getByRole('list', { name: 'Messages' })
    .getByText('Message 70', { exact: true });
  await expect(last).toBeInViewport();
  const old = page.getByText('Message 21', { exact: true });
  await expect(old).toBeAttached();
  await expect(page.getByText('Message 1', { exact: true })).toHaveCount(0);

  await old.scrollIntoViewIfNeeded();
  await page
    .getByRole('region', { name: 'Messages' })
    .evaluate((e) => (e.scrollTop = 0));
  await expect(page.getByText('Message 1', { exact: true })).toBeAttached();
  // The message being read stays where it was.
  await expect(old).toBeInViewport();

  await send('Fresh news');
  const jump = page.getByRole('button', { name: '1 new message' });
  await expect(jump).toBeVisible();
  await jump.click();
  await expect(
    page.getByRole('list', { name: 'Messages' }).getByText('Fresh news'),
  ).toBeInViewport();
  await expect(jump).toBeHidden();
});

test('unread messages are counted in the list and the tab title', async ({
  page,
}) => {
  const [one, two] = [unique('one'), unique('two')];
  const send = await fillRoom(one, 1);
  await signUp(page, unique('ann'));
  await enter(page, one);
  await expect(
    page.getByRole('list', { name: 'Messages' }).getByText('Message 1'),
  ).toBeVisible();
  await enter(page, two);
  const link = page.getByRole('link', { name: new RegExp(one) });
  await expect(link).toBeVisible();
  await expect(link).not.toContainText('unread');

  await send('a');
  await send('b');
  await expect(link).toContainText('2 unread');
  await expect(page).toHaveTitle(`(2) #${two} · Realtime Chat`);
  await page.reload();
  await expect(link).toContainText('2 unread');
  await link.click();
  await expect(link).not.toContainText('unread');
  await page.reload();
  await expect(link).toBeVisible();
  await expect(link).not.toContainText('unread');
});

test('nothing is lost or doubled when the connection drops', async ({
  page,
  context,
}) => {
  const room = unique('room');
  const send = await fillRoom(room, 1);
  await signUp(page, unique('ann'));
  await enter(page, room);
  const messages = page.getByRole('list', { name: 'Messages' });
  await expect(messages.getByText('Message 1')).toBeVisible();

  await context.setOffline(true);
  await expect(page.getByText('Connecting…')).toBeVisible();
  await send('While you were away');
  await say(page, 'Sent offline');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Not sent' }),
  ).toBeVisible();

  await context.setOffline(false);
  await expect(messages.getByText('While you were away')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(messages.getByText('Sent', { exact: true })).toBeVisible();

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
  await expect(messages.getByText('Only once')).toHaveCount(1);
  await expect(messages.getByText('Sent offline')).toHaveCount(1);
});

test('a half-written message waits when you change rooms', async ({ page }) => {
  const [one, two] = [unique('one'), unique('two')];
  await fillRoom(one, 1);
  await fillRoom(two, 1);
  await signUp(page, unique('ann'));
  await page.getByRole('link', { name: new RegExp(one) }).click();
  await box(page).fill('Not finished');
  await page.getByRole('link', { name: new RegExp(two) }).click();
  await expect(box(page)).toHaveValue('');
  await page.getByRole('link', { name: new RegExp(one) }).click();
  await expect(box(page)).toHaveValue('Not finished');
});
