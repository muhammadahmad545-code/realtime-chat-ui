import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  enter,
  live,
  makeRoom,
  messagesIn,
  openAs,
  openPanel,
  PASSWORD,
  person,
  roomLink,
  say,
} from './helpers';

const status = (page: Page) => page.getByRole('status').last();
const confirm = (page: Page, action: string) =>
  page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: action, exact: true })
    .click();

test('write to someone from a room, without a room', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await enter(ann.page, room);
  await bob.page.getByRole('link', { name: 'Discover' }).click();
  await openPanel(ann.page, /^Members, /);
  await ann.page
    .getByRole('complementary', { name: 'Group info' })
    .getByRole('button', { name: new RegExp(bob.username) })
    .click();
  await ann.page.getByRole('button', { name: 'Message', exact: true }).click();
  await expect(ann.page).toHaveURL(/\/chat\/dm\./);
  await expect(
    ann.page.getByRole('heading', { name: bob.username }).first(),
  ).toBeVisible();
  await expect(ann.page.getByText('Only you two can see')).toBeVisible();
  // Nothing shows for Bob before there is a message.
  await expect(
    bob.page.getByRole('link', { name: /^Chats/ }),
  ).not.toContainText('new');
  await say(ann.page, 'Hi Bob, just for you');
  await expect(roomLink(ann.page, bob.username)).toContainText(
    'You: Hi Bob, just for you',
  );

  // It arrives while he looks at another page, without reloading.
  const chats = bob.page.getByRole('link', { name: /^Chats/ });
  await expect(chats).toContainText('1 new');
  await chats.click();
  const link = roomLink(bob.page, ann.username);
  await expect(link).toContainText('Hi Bob, just for you');
  await expect(link).toContainText('1 unread');
  await link.click();
  await expect(messagesIn(bob.page).getByText('Hi Bob')).toBeVisible();
  await expect(messagesIn(ann.page).getByText('Seen')).toBeVisible();
  // The green dot belongs on the picture.
  await openPanel(ann.page, /^Contact info: /);
  const details = ann.page.getByRole('region', { name: 'About' });
  const [picture, dot] = await Promise.all([
    details.getByText('B', { exact: true }).boundingBox(),
    details.locator('.bg-online').boundingBox(),
  ]);
  expect(dot!.x).toBeLessThan(picture!.x + picture!.width);
  await box(bob.page).pressSequentially('Hello');
  await expect(ann.page.getByText(`${bob.username} is typing`)).toBeVisible();
  await bob.page.keyboard.press('Enter');
  await expect(messagesIn(ann.page).getByText('Hello')).toBeVisible();

  const menu = await actionsFor(bob.page, 'Hi Bob');
  await expect(menu.getByRole('button', { name: 'Report' })).toHaveCount(0);
  await menu.getByRole('button', { name: 'Pin', exact: true }).click();
  await expect(messagesIn(ann.page).getByText('Pinned')).toBeVisible();

  // A changed name shows at once in the list and at the top.
  await bob.api('PATCH', '/users/me', { name: 'Bobby Tables' });
  await expect(
    ann.page.getByRole('heading', { name: 'Bobby Tables' }).first(),
  ).toBeVisible();
  await expect(roomLink(ann.page, 'Bobby Tables')).toBeVisible();
});

test('find someone by name, archive the conversation, get it back', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    account('bob'),
  ]);
  await ann.page.getByRole('button', { name: 'New chat' }).first().click();
  await ann.page.getByRole('searchbox').last().fill(bob.username);
  await ann.page
    .getByRole('button', { name: `Message ${bob.username}` })
    .click();
  await expect(ann.page.getByRole('dialog')).toHaveCount(0);
  await say(ann.page, 'Are you there?');
  await expect(roomLink(ann.page, bob.username)).toBeVisible();

  await openPanel(ann.page, /^Contact info: /);
  await ann.page.getByText('Archive', { exact: true }).click();
  await expect(roomLink(ann.page, bob.username)).toHaveCount(0);
  const { name } = await bob.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  await bob.api('POST', '/chat/send', { room: name, content: 'Now I am' });
  await ann.page.getByRole('button', { name: /^Archived/ }).click();
  await expect(roomLink(ann.page, bob.username)).toContainText('Now I am');
  // The click on the list closed the info.
  await openPanel(ann.page, /^Contact info: /);
  await ann.page.getByText('Archive', { exact: true }).click();
  await expect(ann.page.getByRole('button', { name: /^Archived/ })).toHaveCount(
    0,
  );
  await expect(roomLink(ann.page, bob.username)).toBeVisible();
});

test('block someone, and allow them again', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.api('POST', '/chat/send', { room: name, content: 'Buy my coins' });
  await Promise.all(
    [ann, bob].map(async ({ page }) => {
      await page.goto(`/chat/${name}`);
      await expect(messagesIn(page).getByText('Buy my coins')).toBeVisible();
    }),
  );
  await openPanel(bob.page, /^Contact info: /);
  await bob.page.getByRole('button', { name: `Block ${ann.username}` }).click();
  await confirm(bob.page, 'Block');
  await expect(bob.page.getByText(`You blocked ${ann.username}`)).toBeVisible();
  await expect(box(bob.page)).toHaveCount(0);
  await say(ann.page, 'More coins');
  await expect(ann.page.getByRole('alert')).toContainText(
    'does not accept messages from you',
  );

  await bob.page.getByRole('link', { name: 'Settings', exact: true }).click();
  await bob.page.getByRole('link', { name: /^Blocked people/ }).click();
  await bob.page
    .getByRole('button', { name: `Unblock ${ann.username}` })
    .click();
  await expect(status(bob.page)).toContainText('can write to you again');
  await ann.page.getByRole('button', { name: 'Try again' }).click();
  await expect(messagesIn(ann.page).getByRole('alert')).toHaveCount(0);
  await expect(bob.page.getByRole('link', { name: /^Chats/ })).toContainText(
    '1 new',
  );
});

test('the messages stay when the other person deletes their account', async ({
  page,
}) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const { name } = await bob.api<{ name: string }>('POST', '/direct', {
    username: ann.username,
  });
  await bob.api('POST', '/chat/send', { room: name, content: 'Goodbye' });
  await openAs(page, ann, `/chat/${name}`);
  await expect(box(page)).toBeVisible();
  await bob.api('POST', '/users/me/delete', { password: PASSWORD });
  await expect(
    page.getByText('This person deleted their account'),
  ).toBeVisible();
  await expect(messagesIn(page).getByText('Goodbye')).toBeVisible();
  await expect(roomLink(page, 'Deleted account')).toBeVisible();
  await expect(box(page)).toHaveCount(0);
});

test('a new public room shows for someone already looking at Discover', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann', '/discover'),
    person(browser, 'bob', '/discover'),
  ]);
  const list = bob.page.getByRole('list', { name: 'Public groups' });
  await expect(list).toHaveAttribute('aria-busy', 'false');
  const room = await makeRoom(ann);
  const row = list.getByRole('listitem').filter({ hasText: room });
  await expect(row).toContainText('1 member');
  const cat = await account('cat');
  await cat.api('POST', `/rooms/${room}/join`);
  await expect(row).toContainText('2 members');
  await ann.api('PATCH', `/rooms/${room}`, { description: 'All about bats' });
  await expect(row).toContainText('All about bats');
  await ann.api('DELETE', `/rooms/${room}`);
  await expect(row).toHaveCount(0);

  // Also after the connection was lost for a while.
  await bob.context.setOffline(true);
  const later = await makeRoom(ann);
  await bob.page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(list).toBeVisible();
  await bob.context.setOffline(false);
  await expect(list).toContainText(later, { timeout: 20_000 });
});

test('from the people of a room to your profile and back', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await openAs(page, ann, `/chat/${room}`);
  await live(page);
  const panel = page.getByRole('complementary', { name: 'Group info' });
  await openPanel(page, /^Members, /);
  await panel.getByRole('button', { name: /\(you\)/ }).click();
  await page.getByRole('link', { name: 'Edit your profile' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Ann of Cleves');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(status(page)).toContainText('Profile saved');
  await page.getByRole('button', { name: `Back to ${room}` }).click();
  await expect(page).toHaveURL(`/chat/${room}`);
  await expect(panel).toContainText('Ann of Cleves');
  // The same from the menu.
  await page.getByRole('button', { name: 'Close info' }).click();
  await expect(panel).toHaveCount(0);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Settings', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: `Back to ${room}` }).click();
  await expect(page).toHaveURL(`/chat/${room}`);
});

test('a report about the only owner is in Activity, and leads to it', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await ann.api('POST', '/chat/send', { room, content: 'Something rude' });
  await enter(bob.page, room);
  const menu = await actionsFor(bob.page, 'Something rude');
  await menu.getByRole('button', { name: 'Report' }).click();
  // Said before it is sent.
  await expect(bob.page.getByRole('dialog')).toContainText(
    `Only ${ann.username} runs ${room}`,
  );
  await bob.page.getByRole('button', { name: 'Send report' }).click();

  const activity = ann.page.getByRole('link', { name: /Activity/ });
  await expect(activity).toContainText('1 new');
  await activity.click();
  const notice = ann.page
    .getByRole('list', { name: 'Notifications' })
    .getByRole('listitem');
  await expect(notice).toContainText('reported a message');
  await expect(notice).toContainText('Something rude');
  await notice.getByRole('link').click();
  const reports = ann.page.getByRole('region', { name: 'Reports' });
  await expect(reports).toBeInViewport();
  await reports.getByRole('button', { name: 'Close report' }).click();
  await expect(reports).toHaveCount(0);
});

test('a poll between two people', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.api('POST', '/chat/send', { room: name, content: 'Hi' });
  await Promise.all(
    [ann, bob].map(async ({ page }) => {
      await page.goto(`/chat/${name}`);
      await expect(messagesIn(page).getByText('Hi')).toBeVisible();
    }),
  );
  await ann.page
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
    .click();
  await ann.page.getByRole('button', { name: 'Poll', exact: true }).click();
  const dialog = ann.page.getByRole('dialog', { name: 'New poll' });
  await expect(dialog).toContainText(
    `You and ${bob.username} can both see who voted for what.`,
  );
  await expect(dialog).not.toContainText('Everyone');
  await dialog.getByLabel('Question').fill('Tea or coffee?');
  await dialog.getByLabel('Answer 1').fill('Tea');
  await dialog.getByLabel('Answer 2').fill('Coffee');
  await dialog.getByRole('button', { name: 'Send poll' }).click();
  await messagesIn(bob.page).getByRole('button', { name: /^Tea/ }).click();
  await expect(
    messagesIn(ann.page).getByRole('button', { name: 'Tea 1 vote' }),
  ).toBeVisible();
  await messagesIn(ann.page).getByText('One person voted').click();
  await expect(ann.page.getByRole('dialog', { name: 'Votes' })).toContainText(
    bob.username,
  );
  await ann.page.keyboard.press('Escape');
  const menu = await actionsFor(ann.page, 'Tea or coffee?');
  await menu.getByRole('button', { name: 'End poll' }).click();
  await confirm(ann.page, 'End poll');
  await expect(
    messagesIn(bob.page).getByText('This poll has ended'),
  ).toBeVisible();
});
