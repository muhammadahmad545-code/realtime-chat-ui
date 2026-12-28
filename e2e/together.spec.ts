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

test('a checklist that everyone in the group works on', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const room = await makeRoom(ann, [bob]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  await box(ann.page).fill('Not sent yet');
  await add(ann.page, 'Checklist');
  await press(ann.page, 'Send checklist').click();
  await expect(ann.page.getByRole('alert')).toContainText('Give it a name');
  await ann.page.getByLabel('Name', { exact: true }).fill('For Saturday');
  await ann.page.getByLabel('Thing 1').fill('Water');
  // Enter goes to the next line.
  await ann.page.keyboard.press('Enter');
  await ann.page.keyboard.type('Two balls');
  await press(ann.page, 'Send checklist').click();
  // What she was writing is still there.
  await expect(box(ann.page)).toHaveValue('Not sent yet');

  const his = messageWith(bob.page, 'For Saturday');
  await expect(his).toContainText('0 of 2 done');
  await his.getByRole('checkbox', { name: 'Water' }).click();
  const hers = messageWith(ann.page, 'For Saturday');
  await expect(hers.getByRole('checkbox', { name: 'Water' })).toBeChecked();
  await expect(hers).toContainText('1 of 2 done');
  await his.getByRole('textbox').fill('Snacks');
  await his.getByRole('textbox').press('Enter');
  await expect(hers.getByRole('checkbox', { name: 'Snacks' })).toBeVisible();
  await expect(his.getByRole('textbox')).toHaveValue('');
  // He may take off what he added, and she started the list.
  await expect(
    his.getByRole('button', { name: 'Take Water off the checklist' }),
  ).toHaveCount(0);
  await hers.getByRole('listitem').filter({ hasText: 'Two balls' }).hover();
  await hers
    .getByRole('button', { name: 'Take Two balls off the checklist' })
    .click();
  await expect(his.getByRole('checkbox')).toHaveCount(2);
  await his.getByRole('checkbox', { name: 'Snacks' }).click();
  await expect(hers).toContainText('All done');
  const menu = await actionsFor(ann.page, 'For Saturday');
  await expect(menu.getByRole('button', { name: 'Reply' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Forward' })).toHaveCount(0);
});

test('where you are, and someone to get to know', async ({ browser }) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann', '/', {
      permissions: ['geolocation'],
      geolocation: { latitude: 31.5204, longitude: 74.3587 },
    }),
    person(browser, 'bob'),
    person(browser, 'cat'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await Promise.all([
    ann.page.goto(`/chat/${name}`),
    makeRoom(ann, [bob, cat]),
  ]);
  await add(ann.page, 'Location');
  await expect(ann.page.getByRole('dialog')).toContainText(
    'does not change when you move',
  );
  await press(ann.page, 'Send my location').click();
  await expect(roomLink(bob.page, ann.username)).toContainText('Location');
  await roomLink(bob.page, ann.username).click();
  const place = messageWith(bob.page, '31.5204° north');
  await expect(
    place.getByRole('link', { name: 'Open in Google Maps' }),
  ).toHaveAttribute(
    'href',
    'https://www.google.com/maps/search/?api=1&query=31.5204%2C74.3587',
  );

  // He does not allow it: nothing is sent, and he is told why.
  await add(bob.page, 'Location');
  await press(bob.page, 'Send my location').click();
  await expect(bob.page.getByRole('alert')).toContainText('does not allow');
  await bob.page.keyboard.press('Escape');

  await add(ann.page, 'Contact');
  await expect(ann.page.getByRole('dialog')).not.toContainText(
    `@${bob.username}`,
  );
  await ann.page.getByRole('searchbox').last().fill(cat.username);
  await press(ann.page, `Send ${cat.username}`).click();
  await messageWith(bob.page, `@${cat.username}`)
    .getByRole('button', { name: 'Message', exact: true })
    .click();
  await expect(
    bob.page.getByRole('heading', { name: cat.username }).first(),
  ).toBeVisible();
  await say(bob.page, 'Hello Cat');
  await expect(roomLink(cat.page, bob.username)).toContainText('Hello Cat');
});

test('lists of your own', async ({ browser }) => {
  const ann = await person(browser, 'ann');
  const { page } = ann;
  const [work, home] = await Promise.all([makeRoom(ann), makeRoom(ann)]);
  await expect(roomLink(page, home)).toBeVisible();
  await press(page, 'Menu').click();
  await press(page, 'New list of chats').click();
  await page.getByLabel('Name', { exact: true }).fill('Office');
  await press(page, 'Make the list').click();
  await expect(page.getByRole('alert')).toContainText('at least one chat');
  await page.getByRole('checkbox', { name: work }).check();
  await press(page, 'Make the list').click();
  const chip = page.getByRole('button', { name: /^Office/ });
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(roomLink(page, work)).toBeVisible();
  await expect(roomLink(page, home)).toHaveCount(0);

  // The other one from the menu of the chat.
  await page.goto(`/chat/${home}`);
  await press(page, 'Chat menu').click();
  await press(page, 'Put on a list').click();
  await page.getByRole('checkbox', { name: 'Office' }).check();
  await page.getByLabel('Name of a new list').fill('Family');
  await press(page, 'Add').click();
  await expect(page.getByRole('checkbox', { name: 'Family' })).toBeChecked();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Family/ }).click();
  await expect(roomLink(page, work)).toHaveCount(0);
  await page.reload();
  await chip.click();
  await expect(roomLink(page, work)).toBeVisible();
  await expect(roomLink(page, home)).toBeVisible();

  await press(page, 'Change the list Office').click();
  await page.getByLabel('Name', { exact: true }).fill('Family');
  await press(page, 'Save').click();
  await expect(page.getByRole('alert')).toContainText('already');
  // Another spelling of the same name is a change too.
  await page.getByLabel('Name', { exact: true }).fill('OFFICE');
  await press(page, 'Save').click();
  await press(page, 'Change the list OFFICE').click();
  await page.getByLabel('Name', { exact: true }).fill('Job');
  await press(page, 'Save').click();
  await expect(page.getByRole('button', { name: /^Job/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(chip).toHaveCount(0);
  // Also with chats that are archived.
  await Promise.all(
    [work, home].map((room) =>
      ann.api('PATCH', `/rooms/${room}/me`, { archived: true }),
    ),
  );
  await page.reload();
  await expect(page.getByRole('button', { name: /Archived/ })).toBeVisible();
  await expect(roomLink(page, home)).toHaveCount(0);
  await page.getByRole('button', { name: /^Job/ }).click();
  await expect(roomLink(page, home)).toBeVisible();
  await Promise.all(
    [work, home].map((room) =>
      ann.api('PATCH', `/rooms/${room}/me`, { archived: false }),
    ),
  );
  await press(page, 'Change the list Job').click();
  await press(page, 'Delete list').click();
  await expect(page.getByRole('button', { name: /^Job/ })).toHaveCount(0);
  await expect(press(page, 'All')).toHaveAttribute('aria-pressed', 'true');
  await expect(roomLink(page, home)).toBeVisible();
});

test('nothing to press after blocking someone', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.api('POST', '/chat/send', {
    room: name,
    content: 'Shopping',
    listItems: ['Milk'],
  });
  await ann.page.goto(`/chat/${name}`);
  const { page } = ann;
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeEnabled();
  await ann.api('PUT', `/users/me/blocked/${bob.username}`);
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeDisabled();
  await expect(page.getByPlaceholder('Add something')).toHaveCount(0);
});

test('a colour and background for one chat', async ({ browser }) => {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob'),
  ]);
  const [room, other] = await Promise.all([
    makeRoom(ann, [bob]),
    makeRoom(ann, [bob]),
  ]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  await say(ann.page, 'Look at this');
  const colour = (page: Page) =>
    messageWith(page, 'Look at this')
      .locator('.bubble-mine, .bubble-theirs')
      .first()
      .evaluate((bubble) =>
        getComputedStyle(bubble).getPropertyValue('--mine').trim(),
      );
  await expect(messagesIn(bob.page).getByText('Look at this')).toBeVisible();
  // Not while the message on its way makes room for the saved one.
  await expect.poll(() => colour(ann.page)).toMatch(/^#/);
  const usual = await colour(ann.page);
  await press(ann.page, 'Chat menu').click();
  await press(ann.page, 'Colour and background').click();
  const choose = (name: string) =>
    ann.page.getByRole('dialog').getByText(name, { exact: true }).click();
  await choose('Rose');
  await choose('Sunrise');
  await ann.page.keyboard.press('Escape');
  await expect.poll(() => colour(ann.page)).not.toBe(usual);
  const chosen = await colour(ann.page);
  await ann.page.reload();
  await live(ann.page);
  await expect.poll(() => colour(ann.page)).toBe(chosen);
  await expect(ann.page.locator('[data-backdrop=sunrise]')).toHaveCount(1);
  // Only here, and only for her.
  expect(await colour(bob.page)).toBe(usual);
  await enter(ann.page, other);
  await expect(ann.page.locator('[data-backdrop=sunrise]')).toHaveCount(0);
});

test('a status for the people you write with', async ({ browser }) => {
  const [ann, bob, cat] = await Promise.all([
    person(browser, 'ann'),
    person(browser, 'bob', '/status'),
    person(browser, 'cat', '/status'),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.api('POST', '/chat/send', { room: name, content: 'Hi Bob' });
  const { page } = ann;
  await page.getByRole('link', { name: 'Status' }).click();
  await press(page, 'New status').click();
  await press(page, 'Share').click();
  await expect(page.getByRole('alert')).toContainText('Write something');
  await page.getByLabel('Text of your status').fill('At the sea');
  await page.getByRole('radio', { name: 'Blue' }).check({ force: true });
  await press(page, 'Share').click();
  await expect(page.getByText('One on show')).toBeVisible();
  await press(page, 'New status').click();
  await page.getByLabel('Picture for your status').setInputFiles({
    name: 'sea.png',
    mimeType: 'image/png',
    buffer: await drawPng(page, 300, 200),
  });
  await expect(page.getByAltText('Your picture')).toBeVisible();
  await press(page, 'Share').click();
  await expect(page.getByText('2 on show')).toBeVisible();

  // It appears for him by itself. Someone she never wrote to sees nothing.
  const hers = bob.page.getByRole('button', {
    name: `Status of ${ann.username}, new`,
  });
  await expect(hers).toBeVisible();
  await expect(bob.page.getByRole('link', { name: /^Status/ })).toContainText(
    '1',
  );
  await expect(
    cat.page.getByText('No statuses from other people'),
  ).toBeVisible();
  await hers.click();
  const viewer = bob.page.getByRole('dialog', { name: /^Status of/ });
  await expect(viewer.getByText('At the sea')).toBeVisible();
  await press(bob.page, 'Stop here').click();
  // What he began to write belongs to this one only.
  const answer = viewer.getByRole('textbox');
  await answer.fill('Is it warm?');
  await press(bob.page, 'Next status').click();
  await expect(answer).toHaveValue('');
  await press(bob.page, 'Previous status').click();
  await expect(answer).toHaveValue('Is it warm?');
  await answer.fill('');
  await answer.blur();
  await press(bob.page, 'Answer with 👏').click();
  await expect(bob.page.getByText(`Sent to ${ann.username}`)).toBeVisible();
  await bob.page.keyboard.press('ArrowRight');
  await expect(
    viewer.getByAltText(`Picture from ${ann.username}`),
  ).toBeVisible();
  await press(bob.page, 'Go on').click();
  // After the last one it closes by itself.
  await expect(viewer).toHaveCount(0, { timeout: 12_000 });
  await expect(press(bob.page, `Status of ${ann.username}`)).toBeVisible();

  await page.getByRole('button', { name: /Your status/ }).click();
  await press(page, 'Seen by 1').click();
  await expect(page.getByRole('region', { name: 'Seen by' })).toContainText(
    bob.username,
  );
  for (const left of ['One on show', 'Show a text or a picture']) {
    await press(page, 'Delete this status').click();
    await press(page, 'Delete').click();
    if (left.startsWith('One')) {
      await expect(page.getByText('Your status is deleted')).toBeVisible();
    } else await expect(page.getByText(left)).toBeVisible();
  }
  await expect(
    bob.page.getByText('No statuses from other people'),
  ).toBeVisible();
  // His answer says what it is about.
  await page.goto(`/chat/${name}`);
  await expect(messageWith(page, '👏')).toContainText('At the sea');
});
