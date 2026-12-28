import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  enter,
  makeRoom,
  messagesIn,
  openAs,
  openPanel,
  person,
  roomLink,
  say,
} from './helpers';

const choose = (page: Page, title: string, button: string) =>
  page
    .getByRole('dialog', { name: title })
    .getByRole('button', { name: button, exact: true })
    .click();
async function listMenu(page: Page, name: string, choice: string) {
  await roomLink(page, name).hover();
  await page.getByRole('button', { name: `Actions for ${name}` }).click();
  await page.getByRole('button', { name: choice, exact: true }).click();
}
const archive = (page: Page) => page.getByRole('button', { name: /^Archived/ });

test('a new chat starts with the people you know, or by username', async ({
  page,
}) => {
  const [ann, bob, cat] = await Promise.all([
    account('ann'),
    account('bob'),
    account('cat'),
  ]);
  await makeRoom(ann, [bob]);
  await openAs(page, ann);
  const open = page.getByRole('button', { name: 'New chat' }).first();
  const dialog = page.getByRole('dialog', { name: 'New chat' });
  await open.click();
  const known = dialog.getByRole('list', { name: 'People you know' });
  await expect(known.getByRole('listitem')).toHaveCount(2);
  await expect(known).toContainText(bob.username);
  // Groups have their own places.
  await expect(dialog.getByText(/group/i)).toHaveCount(0);

  // Someone you do not know yet.
  await dialog.getByRole('searchbox').fill(cat.username);
  await expect(known).toHaveCount(0);
  await expect(
    dialog.getByRole('button', { name: `Message ${cat.username}` }),
  ).toBeVisible();
  await dialog.getByRole('searchbox').fill('nobody-has-this-name');
  await dialog.getByRole('link', { name: 'Invite a friend' }).click();
  await expect(page).toHaveURL('/settings/invite');

  await page.goto('/');
  await open.click();
  await known.getByRole('button', { name: `Message ${bob.username}` }).click();
  await expect(box(page)).toHaveAccessibleName(`Message ${bob.username}`);
});

test('notes to yourself are a chat only you can see', async ({ browser }) => {
  const { page, ...ann } = await person(browser, 'ann');
  await page.getByRole('button', { name: 'New chat' }).first().click();
  await page.getByRole('button', { name: 'Write notes to yourself' }).click();
  await expect(page.getByText('Only you can see this')).toBeVisible();
  await say(page, 'Buy milk');
  await expect(messagesIn(page).getByText('Buy milk')).toBeVisible();
  const title = `${ann.username} (you)`;
  const link = page
    .getByRole('region', { name: 'Your chats' })
    .getByRole('link', { name: /\(you\)/ });
  await expect(link).toContainText('Buy milk');
  await expect(link).not.toContainText('unread');
  await ann.api('PATCH', '/users/me', { name: 'Ann Lee' });
  await expect(link).toContainText('Ann Lee (you)');
  await ann.api('PATCH', '/users/me', { name: ann.username });
  await expect(link).toContainText(title);

  // Nothing here is about somebody else.
  await openPanel(page, /^Contact info: /);
  await expect(page.getByRole('switch', { name: 'Archive' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Block/ })).toHaveCount(0);

  const menu = await actionsFor(page, 'Buy milk');
  await menu.getByRole('button', { name: 'Delete' }).click();
  await expect(
    page.getByRole('button', { name: 'Delete for everyone' }),
  ).toHaveCount(0);
  await choose(page, 'Delete this message?', 'Delete');
  await expect(messagesIn(page).getByText('Buy milk')).toHaveCount(0);
});

test('a message is deleted for one person only', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const group = await makeRoom(ann, [bob]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  for (const room of [group, name]) {
    for (const content of ['First words', 'Last words']) {
      await ann.api('POST', '/chat/send', { room, content });
    }
    await Promise.all([
      ann.page.goto(`/chat/${room}`),
      bob.page.goto(`/chat/${room}`),
    ]);
    const [annSees, bobSees] = [messagesIn(ann.page), messagesIn(bob.page)];
    await expect(annSees.getByText('Last words')).toBeVisible();

    // Bob did not write it, so only for himself.
    let menu = await actionsFor(bob.page, 'Last words');
    await menu.getByRole('button', { name: 'Delete' }).click();
    await expect(
      bob.page.getByRole('button', { name: 'Delete for everyone' }),
    ).toHaveCount(0);
    await choose(bob.page, 'Delete this message?', 'Delete for me');
    await expect(bobSees.getByText('Last words')).toHaveCount(0);
    await expect(
      roomLink(bob.page, room === group ? group : ann.username),
    ).toContainText('First words');
    await bob.page.reload();
    await expect(bobSees.getByText('First words')).toBeVisible();
    await expect(bobSees.getByText('Last words')).toHaveCount(0);
    await expect(annSees.getByText('Last words')).toBeVisible();

    // Ann wrote it, and can choose.
    menu = await actionsFor(ann.page, 'First words');
    await menu.getByRole('button', { name: 'Delete' }).click();
    await choose(ann.page, 'Delete this message?', 'Delete for everyone');
    await expect(bobSees.getByText('Message deleted')).toBeVisible();
  }
});

test('an archived chat is apart and quiet, and can come back', async ({
  browser,
}) => {
  const [{ page, ...ann }, bob] = await Promise.all([
    person(browser, 'ann'),
    account('bob'),
  ]);
  const [one, two] = [await makeRoom(ann, [bob]), await makeRoom(ann, [bob])];
  await expect(roomLink(page, two)).toBeVisible();
  await expect(archive(page)).toHaveCount(0);
  await listMenu(page, one, 'Archive');
  await expect(roomLink(page, one)).toHaveCount(0);
  await expect(archive(page)).toContainText('1');

  // It stays there with a new message, which is not counted.
  await bob.api('POST', '/chat/send', { room: one, content: 'Psst' });
  await bob.api('POST', '/chat/send', { room: two, content: 'Hello' });
  await expect(roomLink(page, two)).toContainText('Hello');
  await expect(page).toHaveTitle(/^\(1\)/);
  await expect(roomLink(page, one)).toHaveCount(0);
  await page.reload();
  await expect(roomLink(page, two)).toBeVisible();
  await expect(roomLink(page, one)).toHaveCount(0);

  await page.getByLabel('Search chats and messages').fill(one);
  await expect(roomLink(page, one)).toBeVisible();
  await page.getByLabel('Search chats and messages').fill('');

  await archive(page).click();
  await expect(roomLink(page, one)).toContainText('Psst');
  await expect(roomLink(page, two)).toHaveCount(0);
  await page.getByRole('button', { name: 'Archived chats' }).click();
  await expect(roomLink(page, two)).toBeVisible();
  await archive(page).click();
  await listMenu(page, one, 'Take out of the archive');
  // The last one leads back to the others.
  await expect(roomLink(page, one)).toBeVisible();
  await expect(roomLink(page, two)).toBeVisible();
  await expect(archive(page)).toHaveCount(0);
});

test('in some groups only admins write', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  await expect(box(bob.page)).toBeVisible();
  await openPanel(ann.page, /^Group info: /);
  await ann.page.getByRole('button', { name: /^Group settings/ }).click();
  await ann.page.getByText('Only admins can write', { exact: true }).click();
  await ann.page.getByRole('button', { name: 'Save', exact: true }).click();

  // At once, without loading the page again.
  await expect(
    bob.page.getByText('Only admins can write in this group.'),
  ).toBeVisible();
  await expect(box(bob.page)).toHaveCount(0);
  await say(ann.page, 'Big news');
  const menu = await actionsFor(bob.page, 'Big news');
  await expect(menu.getByRole('button', { name: 'Reply' })).toHaveCount(0);
  await menu.getByRole('button', { name: 'React with 👍' }).click();
  await expect(
    messagesIn(ann.page).getByRole('button', { name: /^👍 from/ }),
  ).toBeVisible();

  // An admin may.
  await ann.api('PATCH', `/rooms/${room}/members/${bob.username}`, {
    role: 'admin',
  });
  await expect(box(bob.page)).toBeVisible();
  await say(bob.page, 'Thank you');
  await expect(messagesIn(ann.page).getByText('Thank you')).toBeVisible();
});

test('an event opens Google Calendar, filled in, and its place a map', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  await ann.page
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
    .click();
  await ann.page.getByRole('button', { name: 'Event', exact: true }).click();
  const dialog = ann.page.getByRole('dialog', { name: 'New event' });
  await dialog.getByLabel('What is it?').fill('Dinner & cake');
  await dialog.getByRole('button', { name: 'Tomorrow evening' }).click();
  await dialog.getByLabel('How long does it take?').selectOption('2 hours');
  await dialog.getByLabel('Place or link').fill('12 Mall Road, Lahore');
  await dialog.getByRole('button', { name: 'Send event' }).click();

  const card = messagesIn(bob.page);
  await expect(card.getByRole('time').first()).toHaveText(
    /^Tomorrow7:00.* to 9:00/,
  );
  // Nothing really goes to Google in a test.
  await bob.context.route(/google\.com/, (route) =>
    route.fulfill({ body: 'Google' }),
  );
  const opened = bob.page.waitForEvent('popup');
  await card.getByRole('link', { name: 'Google', exact: true }).click();
  const calendar = new URL((await opened).url());
  expect(calendar.host).toBe('calendar.google.com');
  expect(calendar.searchParams.get('text')).toBe('Dinner & cake');
  expect(calendar.searchParams.get('location')).toBe('12 Mall Road, Lahore');
  expect(calendar.searchParams.get('details')).toContain(`/chat/${room}`);
  const [start, end] = calendar.searchParams
    .get('dates')!
    .split('/')
    .map((text) =>
      Date.parse(
        text.replace(/(....)(..)(..)T(..)(..)(..)Z/, '$1-$2-$3T$4:$5:$6Z'),
      ),
    );
  expect(end! - start!).toBe(2 * 60 * 60_000);
  expect(new Date(start!).getHours()).toBe(19);

  const looked = bob.page.waitForEvent('popup');
  await card
    .getByRole('link', { name: /^Open map: 12 Mall Road, Lahore/ })
    .click();
  const map = new URL((await looked).url());
  expect(map.pathname).toBe('/maps/search/');
  expect(map.searchParams.get('query')).toBe('12 Mall Road, Lahore');
});
