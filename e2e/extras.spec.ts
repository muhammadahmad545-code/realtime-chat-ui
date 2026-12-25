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

// A microphone that beeps, and no question whether it may be used.
test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
    ],
  },
});
const withMicrophone = { permissions: ['microphone'] };

/** Two people in the same open room. */
async function two(browser: Parameters<typeof person>[0]) {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann', '/', withMicrophone),
    person(browser, 'bob', '/', withMicrophone),
  ]);
  const room = await makeRoom(ann, [bob]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  return { ann, bob, room };
}

const record = async (page: Page, seconds: number) => {
  await page.getByRole('button', { name: 'Record a voice message' }).click();
  // Starting the microphone can take a while on a busy computer.
  await expect(page.getByText('Recording', { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText(`0:0${seconds}`, { exact: true })).toBeVisible();
};
const sound = (page: Page) =>
  page.evaluate(() => {
    const audio = document.querySelector('audio')!;
    return { at: audio.currentTime, playing: !audio.paused };
  });

test('voice messages are recorded, sent, played and skipped through', async ({
  browser,
}) => {
  const { ann, bob, room } = await two(browser);
  await record(ann.page, 3);
  await ann.page.getByRole('button', { name: 'Send recording' }).click();
  // The place to write is back.
  await expect(box(ann.page)).toBeVisible();
  const play = messagesIn(bob.page).getByRole('button', {
    name: `Play voice message from ${ann.username}`,
  });
  await play.click();
  await expect
    .poll(async () => (await sound(bob.page)).at)
    .toBeGreaterThan(0.3);
  await messagesIn(bob.page)
    .getByRole('button', { name: /^Pause voice message/ })
    .click();
  expect((await sound(bob.page)).playing).toBe(false);
  const position = messagesIn(bob.page).getByRole('slider');
  await position.fill('2.5');
  await play.click();
  await expect
    .poll(async () => (await sound(bob.page)).at)
    .toBeGreaterThan(2.5);
  // It goes back to the beginning by itself.
  await expect(position).toHaveValue('0');
  await expect(play).toBeVisible();
  await messagesIn(bob.page).getByRole('button', { name: 'Speed 1' }).click();
  await expect(
    messagesIn(bob.page).getByRole('button', { name: 'Speed 1.5' }),
  ).toBeVisible();
  await bob.page.getByRole('link', { name: 'Discover' }).click();
  await expect(
    bob.page.getByRole('heading', { name: 'Discover' }),
  ).toBeVisible();
  await bob.page.goto('/');
  await expect(roomLink(bob.page, room)).toContainText('Voice message (0:0');
});

test('a recording can be heard first, survives leaving the room, or is thrown away', async ({
  browser,
}) => {
  const ann = await person(browser, 'ann', '/', withMicrophone);
  const [room, other] = [await makeRoom(ann), await makeRoom(ann)];
  const { page } = ann;
  await enter(page, room);
  await box(page).fill('half a sent');
  await box(page).fill('');
  await record(page, 1);
  // Looking at another chat ends the recording, but keeps it.
  await roomLink(page, other).click();
  await expect(box(page)).toBeVisible();
  await roomLink(page, room).click();
  const play = page.getByRole('button', { name: 'Play your recording' });
  await play.click();
  await expect.poll(async () => (await sound(page)).at).toBeGreaterThan(0.2);
  await page.getByRole('button', { name: 'Delete recording' }).click();
  await expect(play).toHaveCount(0);
  await expect(box(page)).toBeVisible();

  await record(page, 1);
  await page.getByRole('button', { name: 'Stop and listen first' }).click();
  await expect(play).toBeVisible();
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(
    messagesIn(page).getByRole('button', { name: /^Play voice message/ }),
  ).toBeVisible();
  await expect(
    messagesIn(page).getByText('Sent', { exact: true }),
  ).toBeVisible();
});

test('without a microphone it says why, and writing still works', async ({
  page,
}) => {
  const ann = await account('ann');
  const room = await makeRoom(ann);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await openAs(page, ann);
  await enter(page, room);
  await page.getByRole('button', { name: 'Record a voice message' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'does not allow this site to use the microphone',
  );
  await say(page, 'Then in writing');
  await expect(messagesIn(page).getByText('Then in writing')).toBeVisible();
});

test('a poll is made, voted in and ended, live for both', async ({
  browser,
}) => {
  const { ann, bob } = await two(browser);
  const { page } = ann;
  await page
    .getByRole('button', { name: 'Add a document, pictures, a poll and more' })
    .click();
  await page.getByRole('button', { name: 'Poll', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New poll' });
  await dialog.getByLabel('Question').fill('Where do we play?');
  await dialog.getByLabel('Answer 1').fill('Park');
  await dialog.getByRole('button', { name: 'Send poll' }).click();
  await expect(dialog.getByRole('alert')).toContainText('at least two');
  await dialog.getByLabel('Answer 2').fill('park');
  await dialog.getByRole('button', { name: 'Send poll' }).click();
  await expect(dialog.getByRole('alert')).toContainText('the same');
  // Closing by accident does not lose the text.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Keep writing' }).click();
  await dialog.getByLabel('Answer 2').fill('Beach');
  await dialog.getByLabel('Answer 3').fill('Home');
  await expect(dialog.getByLabel('Answer 4')).toBeVisible();
  await dialog.getByRole('button', { name: 'Send poll' }).click();
  await expect(dialog).toHaveCount(0);

  const answer = (who: Page, name: string) =>
    messagesIn(who).getByRole('button', { name: new RegExp(`^${name}`) });
  await answer(bob.page, 'Park').click();
  await expect(answer(page, 'Park')).toHaveAccessibleName('Park 1 vote');
  await answer(bob.page, 'Beach').click();
  await expect(answer(page, 'Park')).toHaveAccessibleName('Park 0 votes');
  await expect(answer(bob.page, 'Beach')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await answer(page, 'Beach').click();
  await messagesIn(page).getByText('2 people voted').click();
  const votes = page.getByRole('dialog', { name: 'Votes' });
  await expect(votes.getByRole('region', { name: 'Beach' })).toContainText(
    bob.username,
  );
  await page.keyboard.press('Escape');
  await answer(page, 'Beach').click();
  await expect(
    messagesIn(bob.page).getByText('One person voted'),
  ).toBeVisible();

  // Bob did not make it, and nobody can change the question.
  let menu = await actionsFor(bob.page, 'Where do we play?');
  await expect(menu.getByRole('button', { name: 'End poll' })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Forward' })).toHaveCount(0);
  await bob.page.keyboard.press('Escape');
  menu = await actionsFor(page, 'Where do we play?');
  await expect(menu.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await menu.getByRole('button', { name: 'End poll' }).click();
  await page.getByRole('button', { name: 'End poll' }).click();
  await expect(
    messagesIn(bob.page).getByText('This poll has ended'),
  ).toBeVisible();
  await expect(answer(bob.page, 'Park')).toBeDisabled();
});

test('a message is forwarded to a room and a person', async ({ browser }) => {
  const { ann, bob } = await two(browser);
  const cat = await person(browser, 'cat');
  await bob.api('PATCH', '/users/me', { name: 'Bob Khan' });
  const other = await makeRoom(bob, [cat]);
  const { name: direct } = await bob.api<{ name: string }>('POST', '/direct', {
    username: cat.username,
  });
  await bob.api('POST', '/chat/send', { room: direct, content: 'Hi' });
  await say(ann.page, 'Pass this on');
  const menu = await actionsFor(bob.page, 'Pass this on');
  await menu.getByRole('button', { name: 'Forward' }).click();
  const dialog = bob.page.getByRole('dialog', { name: 'Forward to' });
  for (const title of [`${other}`, cat.username]) {
    await dialog.getByRole('button', { name: `Send to ${title}` }).click();
  }
  await expect(dialog.getByText('Sent', { exact: true })).toHaveCount(2);
  await dialog.getByRole('searchbox').fill('zzz');
  await expect(dialog.getByText('None of your chats match.')).toBeVisible();
  await bob.page.keyboard.press('Escape');

  for (const chat of [`${other}`, 'Bob Khan']) {
    await cat.page
      .getByRole('region', { name: 'Your chats' })
      .getByRole('link')
      .filter({ has: cat.page.getByText(chat, { exact: true }) })
      .click();
    const message = messagesIn(cat.page)
      .getByRole('listitem')
      .filter({ hasText: 'Pass this on' });
    await expect(message).toContainText('Forwarded');
    await expect(message).not.toContainText(ann.username);
  }
});

test('saved messages are a private list that leads back to them', async ({
  browser,
}) => {
  const { ann, bob, room } = await two(browser);
  await say(ann.page, 'The code of the gate is *4711*');
  const menu = await actionsFor(bob.page, 'gate');
  await menu.getByRole('button', { name: 'Star', exact: true }).click();
  await expect(messagesIn(bob.page).getByText('Starred')).toBeVisible();
  await expect(messagesIn(ann.page).getByText('Starred')).toHaveCount(0);

  const second = await bob.context.newPage();
  await second.goto('/starred');
  const list = second.getByRole('list', { name: 'Starred messages' });
  await expect(list).toContainText('The code of the gate is 4711');
  // Written anew by Ann, and still current here.
  const edit = await actionsFor(ann.page, 'gate');
  await edit.getByRole('button', { name: 'Edit' }).click();
  const field = ann.page.getByRole('textbox', { name: 'Edit your message' });
  await field.fill('The code of the gate is 1234');
  await field.press('Enter');
  await expect(list).toContainText('1234');
  await list.getByRole('link', { name: `${room}` }).click();
  await expect(messagesIn(second).getByText('1234')).toBeInViewport();
  await second.goBack();

  await list.getByRole('button', { name: /^Remove the star/ }).click();
  await expect(second.getByText('Nothing starred yet')).toBeVisible();
  // The other tab knows it as well.
  await expect(messagesIn(bob.page).getByText('Starred')).toHaveCount(0);
});

test('a chat kept at the top stays there when others get messages', async ({
  browser,
}) => {
  const { ann, bob, room } = await two(browser);
  const other = await makeRoom(ann, [bob]);
  await ann.api('POST', '/chat/send', { room: other, content: 'one' });
  const names = () =>
    bob.page
      .getByRole('region', { name: 'Your chats' })
      .getByRole('link')
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute('href')!.split('/').at(-1)),
      );
  await expect.poll(names).toEqual([other, room]);
  await roomLink(bob.page, room).hover();
  await bob.page.getByRole('button', { name: `Actions for ${room}` }).click();
  await bob.page.getByRole('button', { name: 'Keep at the top' }).click();
  await expect.poll(names).toEqual([room, other]);
  await ann.api('POST', '/chat/send', { room: other, content: 'two' });
  await expect(roomLink(bob.page, other)).toContainText('two');
  expect(await names()).toEqual([room, other]);
  await bob.page.reload();
  await expect.poll(names).toEqual([room, other]);
  // The same switch in the details, where phones have it.
  await openPanel(bob.page, `Group info: ${room}`);
  const keep = bob.page.getByLabel('Keep at the top of my chats');
  await expect(keep).toBeChecked();
  await bob.page.getByText('Keep at the top of my chats').click();
  await expect.poll(names).toEqual([other, room]);
  await expect(keep).not.toBeChecked();
});

test('text can be bold, italic, crossed out or code', async ({ browser }) => {
  const { ann, bob } = await two(browser);
  const { page } = ann;
  await box(page).fill('very important');
  await box(page).press('ControlOrMeta+a');
  await page
    .getByRole('toolbar', { name: 'Text style' })
    .getByRole('button', { name: 'Bold' })
    .click();
  await expect(box(page)).toHaveValue('*very important*');
  await box(page).press('ControlOrMeta+i');
  await expect(box(page)).toHaveValue('_*very important*_');
  await box(page).press('ControlOrMeta+i');
  await expect(box(page)).toHaveValue('*very important*');
  await box(page).press('End');
  await expect(page.getByRole('toolbar')).toHaveCount(0);
  await box(page).pressSequentially(' ~no~ `5*3*2` my_file_name');
  await box(page).press('Enter');
  const sees = messagesIn(bob.page);
  await expect(sees.locator('strong')).toHaveText('very important');
  await expect(sees.locator('s')).toHaveText('no');
  await expect(sees.locator('code')).toHaveText('5*3*2');
  await expect(sees.getByText('my_file_name')).toBeVisible();
});

test('everyone who has seen a message or reacted can be looked up', async ({
  browser,
}) => {
  const { ann, bob } = await two(browser);
  await say(ann.page, 'Look here');
  let menu = await actionsFor(bob.page, 'Look here');
  await menu.getByRole('button', { name: 'React with 🎉' }).click();
  await expect(
    messagesIn(ann.page).getByRole('button', { name: /^🎉 from/ }),
  ).toBeVisible();
  menu = await actionsFor(ann.page, 'Look here');
  await menu.getByRole('button', { name: 'Seen and reactions' }).click();
  const dialog = ann.page.getByRole('dialog', { name: 'Seen and reactions' });
  for (const name of ['🎉', 'Seen by']) {
    await expect(dialog.getByRole('region', { name })).toContainText(
      bob.username,
    );
  }
  await dialog.getByRole('button', { name: bob.username }).first().click();
  await expect(ann.page.getByText('Here since')).toBeVisible();
});
