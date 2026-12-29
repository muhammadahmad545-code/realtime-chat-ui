import { expect, test, type Page } from '@playwright/test';
import {
  account,
  actionsFor,
  box,
  makeRoom,
  messagesIn,
  messageWith,
  noSidewaysScroll,
  openAs,
  person,
  press,
  say,
  two,
} from './helpers';

/** Things that go wrong when people are quick, change their mind or like long names. */

const changing = (page: Page) => page.getByLabel('Edit your message');

const LONG = 'Congratulationseverybodywelcometothebestgroupever';

test('one long group name does not push others off a phone', async ({
  browser,
}) => {
  const ann = await account('ann');
  const { name } = await ann.api<{ name: string }>('POST', '/rooms', {
    title: LONG,
    visibility: 'public',
  });
  await ann.api('POST', '/chat/send', {
    room: name,
    content: 'Picnic',
    eventAt: new Date(Date.now() + 3_600_000).toISOString(),
  });
  const viewport = { width: 320, height: 640 };
  const bob = await person(browser, 'bob', '/discover', { viewport });
  const joins = bob.page
    .getByRole('list', { name: 'Public groups' })
    .getByRole('button', { name: /^Join/ });
  await expect(joins.first()).toBeVisible();
  const edges = await joins.evaluateAll((all) =>
    all.map((one) => one.getBoundingClientRect().right),
  );
  expect(Math.max(...edges)).toBeLessThanOrEqual(320);

  await openAs(bob.page, ann, '/activity');
  const link = bob.page.getByRole('link', { name: LONG }).first();
  await expect(link).toBeVisible();
  const end = await link.evaluate((one) => {
    const range = document.createRange();
    range.selectNodeContents(one);
    return range.getBoundingClientRect().right;
  });
  expect(end).toBeLessThanOrEqual(320);
  await noSidewaysScroll(bob.page);
});

test('pressing Send twice does not start a recording', async ({ page }) => {
  const ann = await account('ann');
  await openAs(page, ann, `/chat/${await makeRoom(ann)}`);
  await box(page).fill('Once');
  await press(page, 'Send').dblclick();
  await expect(messagesIn(page).getByText('Once', { exact: true })).toHaveCount(
    1,
  );
  await expect(box(page)).toBeVisible();
  await expect(press(page, 'Record a voice message')).toBeVisible();

  await (await actionsFor(page, 'Once')).getByText('Edit').click();
  await changing(page).fill('Twice');
  await press(page, 'Save').dblclick();
  await expect(messageWith(page, 'Twice')).toBeVisible();
  await page.waitForTimeout(700);
  await expect(press(page, 'Record a voice message')).toBeVisible();
});

test('a change you gave up does not bring back an old text', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  const { _id } = await ann.api<{ _id: string }>('POST', '/chat/send', {
    room,
    content: 'At five',
  });
  await openAs(page, ann, `/chat/${room}`);
  const edit = async (text: string) =>
    (await actionsFor(page, text)).getByText('Edit').click();
  await edit('At five');
  await changing(page).fill('At six maybe');
  await page.keyboard.press('Escape');
  await edit('At five');
  await expect(changing(page)).toHaveValue('At six maybe');
  await page.keyboard.press('Escape');
  // On another device.
  await ann.api('PATCH', `/chat/messages/${_id}`, { content: 'At seven' });
  await expect(messageWith(page, 'At seven')).toBeVisible();
  await edit('At seven');
  await expect(changing(page)).toHaveValue('At seven');
  await changing(page).fill('');
  await page.keyboard.press('Escape');
  await edit('At seven');
  await expect(changing(page)).toHaveValue('At seven');
});

test('an answer to a status says when it is not sent yet', async ({
  browser,
}) => {
  const { ann, bob } = await two(browser);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.api('POST', '/chat/send', { room: name, content: 'Hello' });
  await ann.api('POST', '/statuses', { text: 'At the sea' });
  await bob.page.goto('/status');
  await press(bob.page, `Status of ${ann.username}, new`).click();
  await press(bob.page, 'Stop here').click();
  await bob.context.setOffline(true);
  // The page needs a moment to notice.
  await bob.page.waitForTimeout(500);
  await press(bob.page, 'Answer with 👏').click();
  await expect(
    bob.page.getByText(/Your answer goes to .* when you are back online/),
  ).toBeVisible();
  await bob.context.setOffline(false);
  await expect
    .poll(async () => JSON.stringify(await ann.api('GET', `/chat/${name}`)), {
      timeout: 20_000,
    })
    .toContain('👏');
});

test('people who left keep their name, and a deleted poll closes', async ({
  browser,
}) => {
  const { ann, bob, room } = await two(browser);
  await bob.api('PATCH', '/users/me', { name: 'Bob Marsh' });
  await say(bob.page, 'I am here');
  const poll = await ann.api<{ _id: string }>('POST', '/chat/send', {
    room,
    content: 'Pizza?',
    pollOptions: ['Yes', 'No'],
  });
  await bob.page.getByRole('button', { name: /^Yes/ }).click();
  await messagesIn(ann.page).getByText('One person voted').click();
  const votes = ann.page.getByRole('dialog', { name: 'Votes' });
  await expect(votes.getByText('Bob Marsh')).toBeVisible();
  await bob.api('POST', `/rooms/${room}/leave`);
  await expect(votes.getByText('Bob Marsh')).toBeVisible();
  await expect(votes.getByText(bob.username)).toHaveCount(0);
  await ann.api('DELETE', `/chat/messages/${poll._id}`);
  await expect(votes).toHaveCount(0);
});

test('large amounts leave room for the names', async ({ browser }) => {
  const viewport = { width: 320, height: 640 };
  const ann = await person(browser, 'ann', '/', { viewport });
  const bob = await account('bob');
  await bob.api('PATCH', '/users/me', { name: 'Bob Marshall' });
  const room = await makeRoom(ann, [bob]);
  await ann.api('POST', '/chat/send', {
    room,
    content: 'Wedding',
    billAmount: 125_000_050,
    billCurrency: 'PKR',
    billPeople: [ann.username, bob.username],
  });
  await ann.page.goto(`/chat/${room}`);
  const name = messagesIn(ann.page).getByText('Bob Marshall');
  await expect(name).toBeVisible();
  expect(await name.evaluate((n) => n.scrollWidth - n.clientWidth)).toBe(0);

  // They hear about it as a bill, not as if someone had written their name.
  await openAs(ann.page, bob, '/activity');
  await expect(
    ann.page.getByRole('list', { name: 'Notifications' }),
  ).toContainText('shared a bill with you in');
});

test('Escape in the emoji gives the focus back', async ({ page }) => {
  const ann = await account('ann');
  await openAs(page, ann, `/chat/${await makeRoom(ann)}`);
  const button = press(page, 'Emoji and stickers');
  await button.click();
  await press(page, 'stickers').click();
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
});
