import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  drawPng,
  enter,
  fillRoom,
  makeRoom,
  messagesIn,
  messageWith,
  noSidewaysScroll,
  openAs,
  openPanel,
  person,
  say,
} from './helpers';

/** What was found by using everything as two real people before going online. */

const PHONE = { width: 320, height: 640 };
const press = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('an answer is sent when the other message was deleted meanwhile', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  const send = (content: string) =>
    ann.api<{ _id: string }>('POST', '/chat/send', { room, content });
  const { _id } = await send('Meet at 5');
  await enter(bob.page, room);
  const reply = async (text: string) =>
    (await actionsFor(bob.page, text))
      .getByRole('button', { name: 'Reply' })
      .click();
  await reply('Meet at 5');
  const quote = press(bob.page, 'Do not reply');
  await expect(quote).toBeVisible();
  await box(bob.page).fill('I will be there');
  // What you answer is always shown as it is now.
  await ann.api('PATCH', `/chat/messages/${_id}`, { content: 'Meet at 9' });
  await expect(quote.locator('..').getByText('Meet at 9')).toBeVisible();
  await ann.api('DELETE', `/chat/messages/${_id}`);
  await expect(quote).toHaveCount(0);
  await expect(box(bob.page)).toHaveValue('I will be there');
  await press(bob.page, 'Send').click();
  await expect(messageWith(bob.page, 'I will be there')).toContainText('Sent');

  // Deleted while there was no connection.
  const second = await send('Bring cake');
  await reply('Bring cake');
  await bob.context.setOffline(true);
  await say(bob.page, 'With candles');
  await ann.api('DELETE', `/chat/messages/${second._id}`);
  await bob.context.setOffline(false);
  await expect(messageWith(bob.page, 'With candles')).toContainText('Sent');
  await expect(bob.page.getByRole('alert')).toHaveCount(0);
});

test('a message that waited is not lost while you read old ones', async ({
  page,
  context,
}) => {
  const { room } = await fillRoom(70);
  const ann = await account('ann');
  await ann.api('POST', `/rooms/${room}/join`);
  await openAs(page, ann, `/chat/${room}`);
  await expect(messagesIn(page).getByText('Message 70')).toBeVisible();
  await press(page, 'Chat menu').click();
  await press(page, 'Go to a day').click();
  await press(page, 'The beginning').click();
  await expect(
    messagesIn(page).getByText('Message 1', { exact: true }),
  ).toBeInViewport();
  await context.setOffline(true);
  await say(page, 'Written on the way');
  await context.setOffline(false);
  await expect(
    page.getByText('Your message was sent. It is at the end of the chat.'),
  ).toBeVisible();
});

test('a new name and a deleted account show everywhere at once', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  const { _id } = await bob.api<{ _id: string }>('POST', '/chat/send', {
    room,
    content: 'Lunch',
    billAmount: 1000,
    billCurrency: 'PKR',
    billPeople: [ann.username, bob.username],
  });
  await ann.api('POST', '/chat/send', { room, content: 'Yes', replyTo: _id });
  await enter(ann.page, room);
  const bill = messageWith(ann.page, 'Yes').or(messagesIn(ann.page)).first();
  await expect(bill).toContainText(`${bob.username} paid the bill`);
  await bob.api('PATCH', '/users/me', { name: 'Robert' });
  await expect(messagesIn(ann.page)).toContainText('Robert paid the bill');
  await expect(messagesIn(ann.page)).not.toContainText(bob.username);
  await bob.api('POST', '/users/me/delete', { password: 'correct horse' });
  await expect(messagesIn(ann.page)).toContainText('Deleted account');
  await expect(messagesIn(ann.page)).not.toContainText('Robert');
  await expect(messagesIn(ann.page)).toContainText(
    'Whoever paid the bill has deleted their account',
  );
});

test('a one-time picture stays seen after loading the page again', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await Promise.all([ann, bob].map(({ page }) => page.goto(`/chat/${name}`)));
  await ann.page
    .locator('input[type=file][accept^="image"]')
    .first()
    .setInputFiles({
      name: 'a.png',
      mimeType: 'image/png',
      buffer: await drawPng(ann.page, 60, 40),
    });
  await ann.page.getByText('One-time picture').click();
  await press(ann.page, 'Send').click();
  await bob.page.getByRole('button', { name: /^One-time picture/ }).click();
  await expect(
    bob.page.getByRole('dialog', { name: /^Picture from/ }).getByRole('img'),
  ).toBeVisible();
  await bob.page.keyboard.press('Escape');
  await bob.page.reload();
  await expect(messagesIn(bob.page)).toContainText('You have seen it');
});

test('bills are easy to read on a small phone', async ({ browser }) => {
  const ann = await account('ann');
  const bob = await person(browser, 'bob', '/', { viewport: PHONE });
  const room = await makeRoom(ann, [bob]);
  await ann.api('POST', '/chat/send', {
    room,
    content: 'Hotel in Islamabad for the weekend',
    billAmount: 12_500_050,
    billCurrency: 'PKR',
    billPeople: [ann.username, bob.username],
  });
  const lines = (text: string | RegExp) =>
    bob.page
      .getByText(text)
      .first()
      .evaluate(
        (element) =>
          element.getBoundingClientRect().height /
          parseFloat(getComputedStyle(element).lineHeight),
      );
  await bob.page.goto('/bills');
  await expect(bob.page.getByText(/^Hotel in/)).toBeVisible();
  expect(await lines(/^Hotel in/)).toBeLessThan(2.5);
  await noSidewaysScroll(bob.page);
  await bob.page.goto(`/chat/${room}`);
  await expect(bob.page.getByText(/125,000\.50/).first()).toBeVisible();
  expect(await lines(/125,000\.50/)).toBeLessThan(1.5);
});

test('pages that a link leads to are readable on a phone', async ({
  browser,
}) => {
  const bob = await account('bob');
  const { page } = await person(browser, 'ann', '/', { viewport: PHONE });
  for (const path of [`/u/${bob.username}`, '/invite/none', '/chat/none']) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await noSidewaysScroll(page);
    const { violations } = await new AxeBuilder({ page })
      .withRules(['color-contrast'])
      .analyze();
    expect(violations.map((v) => v.nodes.map((n) => n.failureSummary))).toEqual(
      [],
    );
  }
});

test('a group needs a name, and counts who comes in', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    account('bob'),
  ]);
  const room = await makeRoom(ann);
  await enter(ann.page, room);
  await openPanel(ann.page, /^Group info/);
  await expect(ann.page.getByText('Public group, 1 member')).toBeVisible();
  await bob.api('POST', `/rooms/${room}/join`);
  await expect(ann.page.getByText('Public group, 2 members')).toBeVisible();

  await ann.page.goto('/discover');
  await press(ann.page, 'New group').first().click();
  const dialog = ann.page.getByRole('dialog');
  await press(ann.page, 'Create group').click();
  await expect(dialog.getByRole('alert')).toHaveText('Give the group a name.');
  await expect(dialog.getByLabel('Name', { exact: true })).toBeFocused();
  await dialog.getByLabel('Name', { exact: true }).fill('Lunch');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});

test('someone who is muted can still give up a game', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  const { _id } = await ann.api<{ _id: string }>('POST', '/chat/send', {
    room,
    content: '',
    game: 'three',
  });
  await bob.api('POST', `/games/${_id}/moves`, { place: 0, turn: 0 });
  await ann.api('PATCH', `/rooms/${room}/members/${bob.username}`, {
    muteMinutes: 60,
  });
  await enter(bob.page, room);
  await press(bob.page, 'Give up').click();
  await bob.page
    .getByRole('dialog', { name: 'Give up?' })
    .getByRole('button', { name: 'Give up' })
    .click();
  await expect(messagesIn(bob.page)).toContainText('You gave up');
});

test('says so when not all files that were dropped fit', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await expect(box(page)).toBeVisible();
  const png = [...(await drawPng(page, 40, 40))];
  await page.evaluate((png) => {
    const files = new DataTransfer();
    for (let i = 0; i < 8; i++) {
      files.items.add(
        new File([new Uint8Array(png)], `${i}.png`, { type: 'image/png' }),
      );
      if (i < 5) files.items.add(new File(['text'], `${i}.txt`));
    }
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: files }));
  }, png);
  await expect(page.getByRole('alert')).toContainText(
    'You can send up to 10 files at once.',
  );
  await expect(page.getByAltText('Picture to send')).toHaveCount(5);
});

test('a privacy choice does not jump back while it is saved', async ({
  page,
}) => {
  await openAs(page, await account('ann'), '/settings/privacy');
  const choice = page.getByRole('switch', { name: 'Show when you are online' });
  await expect(choice).toBeChecked();
  await page.evaluate(() => {
    const all = window as unknown as { seen: boolean[] };
    all.seen = [];
    const one = document.querySelector<HTMLInputElement>('[role=switch]')!;
    const look = () => {
      if (!one.checked || all.seen.length) all.seen.push(one.checked);
      requestAnimationFrame(look);
    };
    look();
  });
  await choice.click({ force: true });
  await expect(choice).not.toBeChecked();
  await page.waitForTimeout(600);
  const seen = await page.evaluate(
    () => (window as unknown as { seen: boolean[] }).seen,
  );
  expect(seen.length).toBeGreaterThan(10);
  expect(seen).not.toContain(true);
});
