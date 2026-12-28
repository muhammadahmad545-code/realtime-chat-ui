import { expect, test, type Browser, type Page } from '@playwright/test';
import jsQR from 'jsqr';
import { readFile } from 'node:fs/promises';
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
  PASSWORD,
  person,
  say,
} from './helpers';
import { BACKDROPS } from '../src/lib/theme';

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
const add = async (page: Page, what: string) => {
  await page
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
    .click();
  await page.getByRole('button', { name: what, exact: true }).click();
};
const inSeconds = (seconds: number) =>
  new Date(Date.now() + seconds * 1000).toISOString();
const answer = (page: Page, name: string) =>
  messagesIn(page).getByRole('button', { name: new RegExp(`^${name}`) });

test.describe('events', () => {
  test('people plan something, answer, and hear when it is cancelled', async ({
    browser,
  }) => {
    const { ann, bob, room } = await two(browser);
    await add(ann.page, 'Event');
    const dialog = ann.page.getByRole('dialog', { name: 'New event' });
    await dialog.getByRole('button', { name: 'Send event' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Give the event a name.',
    );
    await dialog.getByLabel('What is it?').fill('Dinner');
    await dialog.getByRole('button', { name: 'Tomorrow evening' }).click();
    await dialog.getByLabel('Place or link').fill('https://example.com/map');
    await dialog.getByRole('button', { name: 'Send event' }).click();
    await expect(dialog).toHaveCount(0);

    await expect(answer(bob.page, 'I’m coming')).toHaveText(/1 person/);
    await expect(messagesIn(bob.page).getByRole('time').first()).toHaveText(
      /^Tomorrow7:00/,
    );
    await expect(
      messagesIn(bob.page).getByRole('link', {
        name: 'Open link: example.com',
      }),
    ).toHaveAttribute('rel', /noopener/);
    await answer(bob.page, 'Maybe').click();
    await answer(bob.page, 'I’m coming').click();
    await expect(answer(ann.page, 'I’m coming')).toHaveText(/2 people/);
    await expect(answer(ann.page, 'Maybe')).toHaveText(/0 people/);
    await messagesIn(ann.page).getByRole('button', { name: 'See who' }).click();
    await expect(
      ann.page
        .getByRole('dialog', { name: 'Who comes' })
        .getByRole('button', { name: bob.username }),
    ).toBeVisible();
    await ann.page.keyboard.press('Escape');

    // It is on top of the chat, in the details and in Activity.
    const next = bob.page.getByRole('button', { name: /^Next event: Dinner/ });
    await expect(next).toBeVisible();
    await openPanel(bob.page, `Group info: ${room}`);
    const panel = bob.page.getByRole('complementary');
    await panel.getByRole('button', { name: /^Media, links/ }).click();
    await panel.getByRole('button', { name: 'Events' }).click();
    await expect(panel.getByRole('list', { name: 'Events' })).toContainText(
      'Dinner',
    );
    await bob.page.getByRole('link', { name: 'Activity' }).click();
    const coming = bob.page.getByRole('region', { name: 'Coming up' });
    await expect(coming).toContainText('You are coming');

    const download = ann.page.waitForEvent('download');
    await messagesIn(ann.page)
      .getByRole('button', { name: 'Apple, Outlook' })
      .click();
    const file = await readFile(await (await download).path(), 'utf8');
    expect(file).toContain('SUMMARY:Dinner');

    const menu = await actionsFor(ann.page, 'Dinner');
    await expect(menu.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    await menu.getByRole('button', { name: 'Cancel event' }).click();
    await ann.page
      .getByRole('dialog', { name: 'Cancel this event?' })
      .getByRole('button', { name: 'Cancel event' })
      .click();
    await expect(messagesIn(ann.page).getByText('Cancelled')).toBeVisible();
    await expect(coming).toHaveCount(0);
    await expect(
      bob.page.getByRole('list', { name: 'Notifications' }),
    ).toContainText('This event was cancelled: Dinner');
    await expect(bob.page.getByRole('status')).toContainText('cancelled');
  });

  test('what is coming up changes while you look at it', async ({
    browser,
  }) => {
    const ann = await account('ann');
    const bob = await person(browser, 'bob', '/activity');
    const room = await makeRoom(ann, [bob]);
    const coming = bob.page.getByRole('region', { name: 'Coming up' });
    const { _id } = await ann.api<{ _id: string }>('POST', '/chat/send', {
      room,
      content: 'Picnic',
      eventAt: inSeconds(7200),
    });
    await expect(coming).toContainText('You have not answered yet');
    await ann.api('POST', `/events/${_id}/cancel`);
    await expect(coming).toHaveCount(0);
  });

  test('keep what you typed when the time is too far away', async ({
    browser,
  }) => {
    const { page } = await person(browser, 'ann', '/discover');
    await page.getByRole('button', { name: 'New group' }).click();
    await page.getByLabel('Name', { exact: true }).fill(`far-${Date.now()}`);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Create' })
      .click();
    await add(page, 'Event');
    const dialog = page.getByRole('dialog', { name: 'New event' });
    await dialog.getByLabel('What is it?').fill('Wedding');
    const year = new Date().getFullYear() + 2;
    await dialog.getByLabel('Date and time').fill(`${year}-05-01T12:00`);
    await dialog.getByRole('button', { name: 'Send event' }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      'within the next year',
    );
    await expect(dialog.getByLabel('What is it?')).toHaveValue('Wedding');
  });

  test('also between two people, in words for two', async ({ browser }) => {
    const [ann, bob] = await Promise.all([
      person(browser, 'ann'),
      person(browser, 'bob'),
    ]);
    const { name } = await ann.api<{ name: string }>('POST', '/direct', {
      username: bob.username,
    });
    await ann.page.goto(`/chat/${name}`);
    await add(ann.page, 'Event');
    const dialog = ann.page.getByRole('dialog', { name: 'New event' });
    await expect(dialog).toContainText(`You and ${bob.username} can answer`);
    await dialog.getByLabel('What is it?').fill('Walk');
    await dialog.getByRole('button', { name: 'Send event' }).click();
    await bob.page.goto(`/chat/${name}`);
    await answer(bob.page, 'I can’t').click();
    await expect(answer(ann.page, 'I can’t')).toHaveText(/1 person/);
    await ann.page.goto('/activity');
    await expect(
      ann.page.getByRole('region', { name: 'Coming up' }),
    ).toContainText(bob.username);
  });
});

test('a reminder comes back at its time, only for you', async ({ browser }) => {
  const { ann, bob, room } = await two(browser);
  await say(ann.page, 'Bring the keys');
  const menu = await actionsFor(bob.page, 'Bring the keys');
  await menu.getByRole('button', { name: 'Remind me' }).click();
  const dialog = bob.page.getByRole('dialog', {
    name: 'Remind me about this',
  });
  await dialog.getByLabel('Date and time').fill('2020-01-01T10:00');
  await dialog.getByRole('button', { name: 'Remind me' }).click();
  await expect(dialog.getByRole('alert')).toContainText('in the future');
  await dialog.getByRole('button', { name: 'Tomorrow morning' }).click();
  await dialog.getByRole('button', { name: 'Remind me' }).click();
  await expect(dialog).toHaveCount(0);

  const second = await bob.context.newPage();
  await second.goto('/starred');
  const list = second.getByRole('list', { name: 'Reminders' });
  await expect(list).toContainText('Bring the keys');
  // Changing it starts from the time it has.
  const again = await actionsFor(bob.page, 'Bring the keys');
  await again.getByRole('button', { name: 'Remind me' }).click();
  const change = bob.page.getByRole('dialog', { name: 'Change reminder' });
  await expect(change.getByLabel('Date and time')).toHaveValue(/T09:00$/);
  await bob.page.keyboard.press('Escape');

  const { messages } = await bob.api<{ messages: { _id: string }[] }>(
    'GET',
    `/chat/${room}`,
  );
  await bob.api('PUT', `/reminders/${messages[0]!._id}`, { at: inSeconds(2) });
  await expect(
    bob.page.getByRole('status').filter({ hasText: 'Your reminder' }),
  ).toContainText('Bring the keys');
  await expect(list).toHaveCount(0);
  await second.goto('/activity');
  const notice = second.getByRole('list', { name: 'Notifications' });
  await expect(notice).toContainText('Your reminder');
  await notice.getByRole('link').click();
  await expect(messagesIn(second).getByText('Bring the keys')).toBeVisible();
  await ann.page.goto('/activity');
  await expect(
    ann.page.getByRole('heading', { name: 'Nothing here yet' }),
  ).toBeVisible();
});

test.describe('pictures', () => {
  test('several go out at once and can be looked through', async ({
    browser,
  }) => {
    const { ann, bob } = await two(browser);
    const files = await Promise.all(
      [100, 200, 300].map(async (width, i) => ({
        name: `${i}.png`,
        mimeType: 'image/png',
        buffer: await drawPng(ann.page, width, 100),
      })),
    );
    await ann.page
      .getByLabel('Picture', { exact: true })
      .setInputFiles([...files, files[0]!]);
    const waiting = ann.page.getByRole('list', { name: 'Pictures to send' });
    await expect(waiting.getByRole('listitem')).toHaveCount(4);
    await waiting.getByRole('button', { name: 'Remove picture 4' }).click();
    await box(ann.page).fill('From today');
    await ann.page.getByRole('button', { name: 'Send' }).click();
    await expect(waiting).toHaveCount(0);

    const pictures = messagesIn(bob.page).getByRole('button', {
      name: /^Picture from/,
    });
    await expect(pictures).toHaveCount(3);
    const widths = () =>
      pictures
        .locator('img')
        .evaluateAll((all) =>
          all.map((img) => (img as HTMLImageElement).naturalWidth),
        );
    // In the order they were chosen.
    await expect.poll(widths).toEqual([100, 200, 300]);

    await pictures.nth(1).click();
    const viewer = bob.page.getByRole('dialog', { name: 'Picture' });
    await expect(viewer).toContainText('2 of 3');
    await bob.page.keyboard.press('ArrowRight');
    await expect(viewer).toContainText('3 of 3');
    await expect(
      viewer.getByRole('button', { name: 'Next picture' }),
    ).toBeHidden();
    await bob.page.keyboard.press('ArrowLeft');
    await viewer.getByRole('button', { name: 'Previous picture' }).click();
    await expect(viewer).toContainText('1 of 3');
    await viewer.getByRole('button', { name: 'Make bigger' }).click();
    await viewer.getByRole('button', { name: 'Make smaller' }).click();
    const download = bob.page.waitForEvent('download');
    await viewer.getByRole('button', { name: 'Save to this device' }).click();
    expect((await download).suggestedFilename()).toMatch(/^picture-.*\.webp$/);

    // It goes away when the sender deletes it, and the others stay.
    const menu = await actionsFor(ann.page, 'From today');
    await menu.getByRole('button', { name: 'Delete' }).click();
    await ann.page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete for everyone' })
      .click();
    await expect(viewer).toHaveCount(0);
    await expect(pictures).toHaveCount(2);
  });

  test('are kept when you leave while they are getting ready', async ({
    page,
  }) => {
    const ann = await account('ann');
    const [room, other] = [await makeRoom(ann), await makeRoom(ann)];
    await openAs(page, ann);
    await page.goto(`/chat/${room}`);
    const buffer = await drawPng(page, 3000, 2500);
    await page.getByLabel('Picture', { exact: true }).setInputFiles(
      [1, 2, 3].map((i) => ({
        name: `${i}.png`,
        mimeType: 'image/png',
        buffer,
      })),
    );
    await page.getByRole('link', { name: new RegExp(other) }).click();
    await expect(page).toHaveURL(new RegExp(other));
    await expect(page.getByAltText(/^Picture to send/)).toHaveCount(0);
    // Long enough for them to be ready.
    await page.waitForTimeout(2500);
    await page.getByRole('link', { name: new RegExp(room) }).click();
    await expect(page.getByAltText(/^Picture to send/)).toHaveCount(3);
  });

  test('something drawn can be sent, on paper or on a picture', async ({
    browser,
  }) => {
    const { ann, bob } = await two(browser);
    await add(ann.page, 'Drawing');
    const dialog = ann.page.getByRole('dialog', { name: 'New drawing' });
    const done = dialog.getByRole('button', { name: 'Add to message' });
    await expect(done).toBeDisabled();
    const paper = dialog.getByRole('img', { name: /^Drawing area/ });
    const stroke = async () => {
      const at = (await paper.boundingBox())!;
      await ann.page.mouse.move(at.x + 20, at.y + 20);
      await ann.page.mouse.down();
      await ann.page.mouse.move(at.x + 150, at.y + 90, { steps: 5 });
      await ann.page.mouse.up();
    };
    const colours = () =>
      paper.evaluate((canvas: HTMLCanvasElement) => {
        const { data } = canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height);
        const seen = new Set<string>();
        for (let i = 0; i < data.length; i += 4) {
          seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
        }
        return [...seen];
      });
    await stroke();
    await dialog.getByRole('radio', { name: 'Blue' }).check({ force: true });
    await stroke();
    expect(await colours()).toContain('37,99,235');
    await dialog.getByRole('button', { name: 'Undo' }).click();
    expect(await colours()).not.toContain('37,99,235');
    expect(await colours()).toContain('17,24,39');
    // Something drawn is not lost by a click next to it.
    await ann.page.keyboard.press('Escape');
    await ann.page.getByRole('button', { name: 'Keep writing' }).click();
    await done.click();
    await expect(ann.page.getByAltText('Picture to send')).toBeVisible();

    await ann.page.getByRole('button', { name: 'Draw on picture' }).click();
    const second = ann.page.getByRole('dialog', {
      name: 'Draw on the picture',
    });
    const area = second.getByRole('img', { name: /^Drawing area/ });
    await expect(area).toHaveAttribute('aria-busy', 'false');
    await area.hover();
    const at = (await area.boundingBox())!;
    await ann.page.mouse.click(at.x + 200, at.y + 40);
    await second.getByRole('button', { name: 'Add to message' }).click();
    await expect(ann.page.getByAltText('Picture to send')).toHaveCount(1);
    await ann.page.getByRole('button', { name: 'Send' }).click();
    await expect(
      messagesIn(bob.page).getByRole('button', { name: /^Picture from/ }),
    ).toHaveCount(1);
  });
});

test('an invitation link can be shown as a QR code', async ({ page }) => {
  const ann = await account('ann');
  const room = await makeRoom(ann, [], { visibility: 'private' });
  await openAs(page, ann, `/chat/${room}`);
  await page.getByRole('button', { name: /^Members/ }).click();
  await page.getByRole('button', { name: 'Show as a QR code' }).click();
  const code = page.getByRole('img', { name: `QR code for joining ${room}` });
  await expect(code).toBeVisible();
  // Read back the way a camera does.
  const { data, size } = await code.evaluate(async (svg) => {
    const size = 400;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const image = new Image();
    const text = new XMLSerializer().serializeToString(svg);
    image.src = `data:image/svg+xml,${encodeURIComponent(text)}`;
    await image.decode();
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0, size, size);
    const { data } = context.getImageData(0, 0, size, size);
    return { data: [...data], size };
  });
  const link = await page.getByLabel('Invitation link').inputValue();
  expect(link).toMatch(/^http/);
  expect(jsQR(Uint8ClampedArray.from(data), size, size)?.data).toBe(link);
});

test('a few emoji are big, and good news is celebrated once', async ({
  browser,
}) => {
  const { ann, bob } = await two(browser);
  await say(ann.page, 'Hello 👍');
  await say(ann.page, '👍');
  const size = (text: string) =>
    messagesIn(bob.page)
      .getByText(text, { exact: true })
      .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  await expect(
    messagesIn(bob.page).getByText('👍', { exact: true }),
  ).toBeVisible();
  expect(await size('👍')).toBeGreaterThan(3 * (await size('Hello 👍')));

  await say(ann.page, 'Happy birthday Bob');
  await Promise.all(
    [ann, bob].map(async ({ page }) => {
      await expect(page.getByTestId('celebration')).toBeAttached();
      await expect(page.getByTestId('celebration')).toHaveCount(0);
    }),
  );
  await bob.page.reload();
  await expect(messagesIn(bob.page).getByText('Happy birthday')).toBeVisible();
  await expect(bob.page.getByTestId('celebration')).toHaveCount(0);
});

test('your own colour and background stay after a reload', async ({ page }) => {
  await openAs(page, await account('ann'), '/settings/appearance');
  const mine = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--mine'),
    );
  const before = await mine();
  // Every sample shows its own pattern.
  const samples = await page
    .locator('label .backdrop')
    .evaluateAll((all) =>
      all.map((sample) => getComputedStyle(sample).backgroundImage),
    );
  const { length } = Object.keys(BACKDROPS);
  expect(samples).toHaveLength(length);
  expect(new Set(samples).size).toBe(length);
  await page.getByText('Violet', { exact: true }).click();
  await page.getByText('Dots', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Violet' })).toBeChecked();
  const violet = await mine();
  expect(violet).not.toBe(before);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Dots' })).toBeChecked();
  expect(await mine()).toBe(violet);
  await page.getByText('Petrol', { exact: true }).click();
  expect(await mine()).toBe(before);
});

test('the keyboard goes through the chats and shows what it can do', async ({
  page,
}) => {
  const ann = await account('ann');
  const rooms = [await makeRoom(ann), await makeRoom(ann)];
  for (const room of rooms) {
    await ann.api('POST', '/chat/send', { room, content: 'Hi' });
  }
  await openAs(page, ann);
  await expect(
    page.getByRole('link', { name: new RegExp(rooms[0]!) }),
  ).toBeVisible();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(page).toHaveURL(new RegExp(rooms[1]!));
  await page.keyboard.press('Alt+ArrowDown');
  await expect(page).toHaveURL(new RegExp(rooms[0]!));
  await page.keyboard.press('Alt+ArrowUp');
  await expect(page).toHaveURL(new RegExp(rooms[1]!));
  await page.keyboard.press('ControlOrMeta+/');
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(help).toContainText('Search all your chats');
  await page.keyboard.press('Escape');
  await expect(help).toHaveCount(0);
});

test('a link to a message still finds it after signing in', async ({
  page,
}) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob]);
  const { _id } = await ann.api<{ _id: string }>('POST', '/chat/send', {
    room,
    content: 'The one to find',
  });
  for (let i = 0; i < 9; i++) {
    await bob.api('POST', '/chat/send', {
      room,
      content: `Later ${i}\n\n\n\n`,
    });
  }
  await page.setViewportSize({ width: 1000, height: 420 });
  await page.goto(`/chat/${room}?message=${_id}`);
  await page.getByLabel('Username').fill(ann.username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).last().click();
  await expect(messagesIn(page).getByText('The one to find')).toBeInViewport();
  await expect(page).toHaveURL(new RegExp(`/chat/${room}$`));
});
