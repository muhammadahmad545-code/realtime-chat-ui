import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import {
  actionsFor,
  box,
  drawPng,
  enter,
  live,
  makeRoom,
  messagesIn,
  messageWith,
  PASSWORD,
  person,
  roomLink,
  say,
} from './helpers';

const press = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
async function add(page: Page, what: string) {
  await press(page, 'Add a document, pictures, a poll and more').click();
  await press(page, what).click();
}
type Person = Awaited<ReturnType<typeof person>>;
async function conversation(one: Person, two: Person) {
  const { name } = await one.api<{ name: string }>('POST', '/direct', {
    username: two.username,
  });
  return name;
}
const open = async (page: Page, room: string) => {
  await page.goto(`/chat/${room}`);
  await expect(box(page)).toBeVisible();
};
const field = (page: Page, row: number, column: number) =>
  messagesIn(page).getByRole('button', {
    name: new RegExp(`^Row ${row}, column ${column}:`),
  });

test('tic-tac-toe in a group, between two of three people', async ({
  browser,
}) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
    person(browser, 'cat'),
  ]);
  const room = await makeRoom(ann, [bob, cat]);
  await Promise.all([ann, bob, cat].map(({ page }) => enter(page, room)));
  await box(ann.page).fill('Not sent yet');
  await add(ann.page, 'Game');
  await ann.page.getByRole('button', { name: /^Tic-tac-toe/ }).click();
  await expect(box(ann.page)).toHaveValue('Not sent yet');

  // Whoever asked waits for someone else.
  await expect(messageWith(ann.page, 'Tic-tac-toe')).toContainText(
    'Waiting for someone to play with you',
  );
  await expect(field(ann.page, 2, 2)).toBeDisabled();
  await field(bob.page, 2, 2).click();
  await expect(messageWith(ann.page, 'Tic-tac-toe')).toContainText('Your turn');
  // It is their game now.
  await expect(field(cat.page, 1, 1)).toBeDisabled();
  await expect(field(bob.page, 1, 1)).toBeDisabled();
  for (const [who, row, column] of [
    [ann, 1, 1],
    [bob, 2, 1],
    [ann, 1, 2],
    [bob, 3, 3],
    [ann, 1, 3],
  ] as const) {
    await field(who.page, row, column).click();
  }
  await expect(messageWith(ann.page, 'Tic-tac-toe')).toContainText('You won!');
  for (const { page } of [bob, cat]) {
    await expect(messageWith(page, 'Tic-tac-toe')).toContainText(
      `${ann.username} won`,
    );
  }
  await press(cat.page, 'Play again').click();
  await expect(messageWith(cat.page, 'Tic-tac-toe')).toContainText(
    'Waiting for someone to play with you',
  );
  await press(cat.page, 'Cancel game').click();
  await expect(messageWith(bob.page, 'Tic-tac-toe')).toContainText(
    'This game was stopped',
  );
  const menu = await actionsFor(cat.page, 'Tic-tac-toe');
  await expect(menu.getByRole('button', { name: 'Reply' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Forward' })).toHaveCount(0);
});

test('four in a row in a conversation, and a move while you are elsewhere', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await conversation(ann, bob);
  await Promise.all([open(ann.page, room), open(bob.page, room)]);
  await add(ann.page, 'Game');
  await ann.page.getByRole('button', { name: /^Four in a row/ }).click();
  await expect(messageWith(ann.page, 'Four in a row')).toContainText(
    `${bob.username} plays first`,
  );
  await ann.page.getByRole('link', { name: 'Settings' }).click();
  const column = (page: Page, n: number) =>
    messagesIn(page).getByRole('button', { name: new RegExp(`^Column ${n}:`) });
  await column(bob.page, 4).click();
  await expect(column(bob.page, 4)).toHaveAccessibleName('Column 4: you');
  await expect(ann.page.getByRole('status')).toContainText(
    'four in a row: It is your turn',
  );
  await press(ann.page, 'Open').click();
  await column(ann.page, 4).click();
  await expect(column(bob.page, 4)).toHaveAccessibleName(
    `Column 4: you, ${ann.username}`,
  );
  await press(bob.page, 'Give up').click();
  await bob.page
    .getByRole('dialog', { name: 'Give up?' })
    .getByRole('button', { name: 'Give up' })
    .click();
  await expect(messageWith(ann.page, 'Four in a row')).toContainText(
    'You won. The other player gave up',
  );
});

test('a bill is divided, and paid back', async ({ browser }) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
    person(browser, 'cat'),
  ]);
  const room = await makeRoom(ann, [bob, cat]);
  await Promise.all([ann, bob].map(({ page }) => enter(page, room)));
  await cat.page.goto('/bills');
  await expect(cat.page.getByText('No unpaid bills')).toBeVisible();

  await add(ann.page, 'Split a bill');
  const form = ann.page.getByRole('dialog', { name: 'Split a bill' });
  await press(ann.page, 'Send bill').click();
  await expect(form.getByRole('alert')).toContainText('what the bill is for');
  await form.getByLabel('What is the bill for?').fill('Dinner');
  await form.getByLabel('Total amount').fill('much');
  await press(ann.page, 'Send bill').click();
  await expect(form.getByRole('alert')).toContainText('total amount');
  await form.getByLabel('Total amount').fill('1,000');
  await form.getByLabel('Currency').selectOption('PKR');
  // The part of whoever paid has the leftover hundredth.
  await expect(form).toContainText('333.33 each');
  await expect(form.getByRole('alert')).toHaveCount(0);
  await press(ann.page, 'Send bill').click();

  const hers = messageWith(ann.page, 'Dinner');
  const his = messageWith(bob.page, 'Dinner');
  await expect(hers).toContainText(/You will get PKR\s666\.66 back/);
  await expect(his).toContainText(/You have to give .* PKR\s333\.33/);
  // Only your own part, unless you paid the bill.
  await expect(
    his.getByRole('checkbox', { name: new RegExp(`^${cat.username}`) }),
  ).toBeDisabled();
  await his.getByRole('checkbox', { name: /^You paid/ }).click();
  await expect(
    hers.getByRole('checkbox', { name: new RegExp(`^${bob.username}`) }),
  ).toBeChecked();
  await expect(hers).toContainText(/You will get PKR\s333\.33 back/);

  // It came up by itself on the page with all bills.
  const owed = cat.page.getByRole('region', { name: 'You have to pay' });
  await expect(owed).toContainText('Dinner');
  await owed.getByRole('button', { name: /^I paid/ }).click();
  await expect(cat.page.getByText('No unpaid bills')).toBeVisible();
  await expect(hers).toContainText('Everyone has paid');
  // And Ann can say that it was not so.
  await ann.page.goto('/bills');
  await expect(ann.page.getByText('No unpaid bills')).toBeVisible();
  await ann.page.goBack();
  await hers
    .getByRole('checkbox', { name: new RegExp(`^${cat.username}`) })
    .click();
  await expect(owed).toContainText('Dinner');
});

test('a bill that someone else paid, and one that nobody paid yet', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await conversation(ann, bob);
  await Promise.all([open(ann.page, room), open(bob.page, room)]);
  const make = async (what: string, payer: string) => {
    await add(ann.page, 'Split a bill');
    await ann.page.getByLabel('What is the bill for?').fill(what);
    await ann.page.getByLabel('Total amount').fill('500');
    await ann.page.getByLabel('Currency').selectOption('PKR');
    await ann.page
      .getByLabel('Who paid the bill?')
      .selectOption({ label: payer });
  };
  await make('Taxi', `${bob.username} paid`);
  await expect(ann.page.getByRole('dialog')).toContainText(
    new RegExp(`You have to give ${bob.username} PKR\\s250`),
  );
  await press(ann.page, 'Send bill').click();
  const hers = messageWith(ann.page, 'Taxi');
  await expect(messageWith(bob.page, 'Taxi')).toContainText(
    /You will get PKR\s250 back/,
  );
  await hers.getByRole('checkbox', { name: /^You paid/ }).click();
  await expect(messageWith(bob.page, 'Taxi')).toContainText(
    'Everyone has paid',
  );

  await make('Rent', 'Nobody has paid yet');
  await expect(ann.page.getByRole('dialog')).toContainText(
    /Each person has to pay PKR\s250/,
  );
  await press(ann.page, 'Send bill').click();
  const his = messageWith(bob.page, 'Rent');
  await expect(his).toContainText('Nobody has paid yet');
  await expect(his.getByRole('checkbox', { checked: false })).toHaveCount(2);
  await his.getByRole('checkbox', { name: /^You paid/ }).click();
  await expect(messageWith(ann.page, 'Rent')).toContainText(
    /You have to pay PKR\s250/,
  );
});

test('a one-time picture', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await conversation(ann, bob);
  const group = await makeRoom(ann, [bob]);
  const buffer = await drawPng(ann.page, 60, 40);
  const attach = () =>
    ann.page
      .locator('input[type=file][accept^="image"]')
      .first()
      .setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer });
  // Not in a group, where one person would take it away from the others.
  await enter(ann.page, group);
  await attach();
  await expect(ann.page.getByAltText('Picture to send')).toBeVisible();
  await expect(ann.page.getByText('One-time picture')).toHaveCount(0);

  await Promise.all([open(ann.page, room), open(bob.page, room)]);
  await attach();
  await ann.page.getByText('One-time picture').click();
  await box(ann.page).fill('Just for you');
  await press(ann.page, 'Send').click();
  const hers = messageWith(ann.page, 'Just for you');
  await expect(hers).toContainText('has not opened it yet');
  await expect(hers.getByRole('img', { name: /^Picture/ })).toHaveCount(0);

  await bob.page.getByRole('button', { name: /^One-time picture/ }).click();
  const viewer = bob.page.getByRole('dialog', { name: /^Picture from/ });
  const picture = viewer.getByRole('img');
  await expect(picture).toBeVisible();
  expect(
    await picture.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBe(60);
  // A screenshot shows who took it.
  await expect(viewer.locator('svg pattern text').first()).toHaveText(
    `@${bob.username}`,
  );
  await expect(hers).toContainText('has seen it');
  // Still there while he looks at it, though the message has changed.
  await expect(picture).toBeVisible();
  await bob.page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(messageWith(bob.page, 'Just for you')).toContainText(
    'You have seen it',
  );
  await expect(
    bob.page.getByRole('button', { name: /^One-time picture/ }),
  ).toHaveCount(0);
});

test('a picture that did not arrive can be opened again', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await conversation(ann, bob);
  await Promise.all([open(ann.page, room), open(bob.page, room)]);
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
  const card = bob.page.getByRole('button', {
    name: /^One-time picture/,
  });
  // The server hears about it, but its answer gets lost.
  await bob.page.route('**/open', async (route) => {
    await route.fetch();
    await route.abort();
  });
  await card.click();
  const viewer = bob.page.getByRole('dialog', { name: /^Picture from/ });
  await expect(viewer.getByRole('alert')).toContainText('Cannot reach');
  await expect(messagesIn(ann.page)).toContainText('has seen it');
  await bob.page.keyboard.press('Escape');
  await bob.page.unroute('**/open');
  await card.click();
  await expect(viewer.getByRole('img')).toBeVisible();
  await bob.page.keyboard.press('Escape');
  await expect(messagesIn(bob.page)).toContainText('You have seen it');
  await expect(card).toHaveCount(0);
});

test('when someone was here last, and hiding that', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await conversation(ann, bob);
  const group = await makeRoom(ann, [bob]);
  await open(ann.page, room);
  await say(ann.page, 'Hello');
  const header = ann.page.getByRole('button', { name: /^Contact info/ });
  await expect(header).toContainText('Online');
  await bob.page.goto('about:blank');
  await expect(header).toContainText('Last seen just now');

  await bob.page.goto('/settings/privacy');
  await expect(header).toContainText('Online');
  await bob.page.getByText('Show when you are online').click();
  await expect(header).not.toContainText(/Online|Last seen/);
  await bob.page.getByText('Show what you have read').click();
  await expect(
    bob.page.getByRole('switch', { name: 'Show what you have read' }),
  ).not.toBeChecked();
  await bob.page.reload();
  for (const name of ['Show when you are online', 'Show what you have read']) {
    await expect(bob.page.getByRole('switch', { name })).not.toBeChecked();
  }
  // He does not see it of her either, and she does not see that he read it.
  await open(bob.page, room);
  await expect(messageWith(bob.page, 'Hello')).toBeVisible();
  await expect(
    bob.page.getByRole('button', { name: /^Contact info/ }),
  ).not.toContainText(/Online|Last seen/);
  await expect(messageWith(ann.page, 'Hello')).toContainText('Sent');
  await say(bob.page, 'Hello back');
  await expect(messageWith(ann.page, 'Hello back')).toBeVisible();
  await expect(messageWith(ann.page, 'Hello')).not.toContainText('Seen');
  await bob.page.goto(`/chat/${group}`);
  await expect(
    bob.page.getByRole('button', { name: 'Members', exact: true }),
  ).toBeVisible();
  await enter(ann.page, group);
  await expect(
    ann.page.getByRole('button', { name: 'Members, 1 online' }),
  ).toBeVisible();
});

/** What an authenticator app would show. */
function codeOf(secret: string, ahead = 0) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret]
    .map((letter) => letters.indexOf(letter).toString(2).padStart(5, '0'))
    .join('');
  const key = Buffer.from(
    bits.match(/.{8}/g)!.map((byte) => Number.parseInt(byte, 2)),
  );
  const moment = Buffer.alloc(8);
  moment.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + ahead));
  const hash = createHmac('sha1', key).update(moment).digest();
  const number = hash.readUInt32BE(hash[19]! & 15) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, '0');
}

test('signing in with a second step', async ({ browser }) => {
  const ann = await person(browser, 'ann', '/settings/account', {
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const { page } = ann;
  await press(page, 'Turn on').click();
  const asking = page.getByRole('dialog', { name: 'Turn two-step sign-in on' });
  await asking.getByLabel('Your password').fill(PASSWORD);
  await press(page, 'Continue').click();
  const setup = page.getByRole('dialog', {
    name: 'Connect your authenticator app',
  });
  await expect(setup.getByRole('img', { name: /^QR code/ })).toBeVisible();
  await setup.getByText('Is the app on this device?').click();
  await press(page, 'Copy the key').click();
  await expect(page.getByText('Key copied')).toBeVisible();
  const secret = await page.evaluate(() => navigator.clipboard.readText());
  const code = setup.getByLabel('Enter the 6-digit code from the app');
  await code.fill('000 000');
  await expect(code).toHaveValue('000000');
  await setup.getByRole('button', { name: 'Turn on' }).click();
  await expect(setup.getByRole('alert')).toBeVisible();
  await code.fill(codeOf(secret));
  await setup.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByText('It is on')).toBeVisible();

  const { page: other } = await person(browser, 'bob');
  await other.evaluate(() => localStorage.clear());
  await other.goto('/login');
  await other.getByLabel('Username').fill(ann.username);
  await other.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await press(other, 'Sign in').click();
  const second = other.getByLabel('Code from your app');
  await expect(second).toBeFocused();
  await press(other, 'Sign in').click();
  await expect(other.getByRole('alert')).toContainText('6-digit code');
  await second.fill('111111');
  await press(other, 'Sign in').click();
  await expect(other.getByRole('alert')).toBeVisible();
  await second.fill(codeOf(secret, 1));
  await press(other, 'Sign in').click();
  await expect(other.getByRole('navigation', { name: 'Main' })).toBeAttached();

  await press(page, 'Turn off').click();
  const off = page.getByRole('dialog');
  await off.getByLabel('Your password').fill(PASSWORD);
  await off.getByRole('button', { name: 'Turn off' }).click();
  await expect(press(page, 'Turn on')).toBeVisible();
});

test('a chat is saved as a text file', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await enter(ann.page, room);
  await say(ann.page, 'First thing');
  await bob.api('POST', '/chat/send', {
    room,
    content: 'Lunch?',
    pollOptions: ['Yes', 'No'],
  });
  await expect(messageWith(ann.page, 'Lunch?')).toBeVisible();
  await press(ann.page, 'Chat menu').click();
  const saved = ann.page.waitForEvent('download');
  await press(ann.page, 'Save as a text file').click();
  const file = await saved;
  expect(file.suggestedFilename()).toBe(`${room}.txt`);
  const text = readFileSync(await file.path(), 'utf8');
  expect(text).toContain(`${ann.username}: First thing\r\n`);
  expect(text).toContain(`${bob.username}: Poll: Lunch?\r\n    - Yes: 0\r\n`);
  await live(ann.page);
  await expect(roomLink(ann.page, room)).toBeVisible();
});
