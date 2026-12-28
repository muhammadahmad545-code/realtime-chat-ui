import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  countNotes,
  makeRoom,
  messagesIn,
  noSidewaysScroll,
  notesIn,
  person,
  roomLink,
  say,
} from './helpers';

// The browser makes up a camera, a microphone and a screen.
test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--auto-select-desktop-capture-source=Entire screen',
      // Inside this computer, where no firewall or network can get in the way.
      '--allow-loopback-in-peer-connection',
    ],
  },
});

/** Ann in her chat with Bob, who is on his start page. */
async function two(browser: Browser) {
  const options = { permissions: ['camera', 'microphone'] };
  const [ann, bob] = await Promise.all([
    person(browser, 'ann', '/', options),
    person(browser, 'bob', '/', options),
  ]);
  const { name } = await ann.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await ann.page.goto(`/chat/${name}`);
  await expect(press(ann.page, 'Voice call')).toBeVisible();
  return { ann, bob, name };
}
const press = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const ringing = (page: Page, who: string) =>
  page.getByRole('dialog', { name: `${who} is calling` });
const callWindow = (page: Page, who: string) =>
  page.getByRole('dialog', { name: `Call with ${who}` });
const talks = (page: Page) =>
  expect(page.getByText('Talking for')).toBeVisible({ timeout: 15_000 });

/** Is something new to see all the time? */
const moves = (page: Page, label: string) =>
  expect
    .poll(
      () =>
        page.getByLabel(label, { exact: true }).evaluate(async (video) => {
          const before = (video as HTMLVideoElement).currentTime;
          await new Promise((done) => setTimeout(done, 300));
          return (video as HTMLVideoElement).currentTime > before;
        }),
      { timeout: 10_000 },
    )
    .toBe(true);
/** Does any sound arrive? */
const hears = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const sound = document.querySelector('audio')!;
        const [track] = (sound.srcObject as MediaStream).getAudioTracks();
        const arrives = track?.readyState === 'live' && !track.muted;
        return arrives && !sound.paused && sound.currentTime > 0;
      }),
    )
    .toBe(true);

test('a video call with everything in it', async ({ browser }) => {
  const { ann, bob } = await two(browser);
  await press(ann.page, 'Video call').click();
  await expect(ann.page.getByText('Ringing…')).toBeVisible();
  await expect(ringing(bob.page, ann.username)).toContainText(
    'Incoming video call',
  );
  await press(bob.page, 'Answer').click();
  await Promise.all([talks(ann.page), talks(bob.page)]);
  await Promise.all([
    moves(ann.page, bob.username),
    moves(bob.page, ann.username),
    moves(ann.page, 'Your camera'),
    hears(ann.page),
    hears(bob.page),
  ]);

  await press(ann.page, 'Mute yourself').click();
  await expect(bob.page.getByText('Muted')).toBeVisible();
  await press(ann.page, 'Unmute yourself').click();
  await expect(bob.page.getByText('Muted')).toHaveCount(0);
  await press(ann.page, 'Turn camera off').click();
  await expect(bob.page.getByLabel(ann.username, { exact: true })).toHaveCount(
    0,
  );
  await press(ann.page, 'Turn camera on').click();
  await moves(bob.page, ann.username);
  await press(ann.page, 'Share your screen').click();
  await moves(bob.page, `Screen of ${ann.username}`);
  await expect(
    ann.page.getByText(`${bob.username} sees your screen`),
  ).toBeVisible();
  await press(ann.page, 'Stop sharing your screen').click();
  await moves(bob.page, ann.username);

  // The call goes on while she looks at other pages.
  await press(ann.page, 'Make the call small').click();
  const bar = ann.page.getByRole('region', { name: 'Your call' });
  await expect(bar).toContainText(bob.username);
  await ann.page.getByRole('link', { name: 'Discover' }).click();
  await moves(ann.page, bob.username);
  await hears(ann.page);
  await bar.getByRole('button', { name: 'Open the call' }).click();
  await press(ann.page, 'Hang up').click();
  await expect(bob.page.getByText('Call ended')).toBeVisible();
  await expect(callWindow(bob.page, ann.username)).toHaveCount(0);

  // Nothing new for him, because he was there.
  const row = roomLink(bob.page, ann.username);
  await expect(row).toContainText('Video call');
  await expect(row).not.toContainText('unread');
  await row.click();
  await expect(messagesIn(bob.page)).toContainText(/Video call.*0:\d\d/s);
});

test('declined, missed and called back', async ({ browser }) => {
  const { ann, bob } = await two(browser);
  await press(ann.page, 'Voice call').click();
  await press(bob.page, 'Decline').click();
  await expect(
    ann.page.getByText(`${bob.username} cannot talk now`),
  ).toBeVisible();
  await expect(messagesIn(ann.page)).toContainText('Voice call, declined');

  await press(ann.page, 'Call again').click();
  await expect(ringing(bob.page, ann.username)).toBeVisible();
  await press(ann.page, 'Hang up').click();
  await expect(ringing(bob.page, ann.username)).toHaveCount(0);
  const row = roomLink(bob.page, ann.username);
  await expect(row).toContainText('Missed voice call');
  await expect(row).toContainText('1 unread');
  await row.click();
  await press(bob.page, 'Call back').last().click();
  // Escape only stops the ringing. She can still answer above the page.
  await expect(ringing(ann.page, bob.username)).toBeVisible();
  await ann.page.keyboard.press('Escape');
  await ann.page
    .getByRole('region', { name: 'Your call' })
    .getByRole('button', { name: 'Answer' })
    .click();
  await Promise.all([talks(ann.page), talks(bob.page)]);
  await expect(ann.page.locator('video')).toHaveCount(0);
  await Promise.all([hears(ann.page), hears(bob.page)]);
  await press(bob.page, 'Hang up').click();
  await expect(messagesIn(ann.page)).toContainText(/Voice call.*0:\d\d/s);
});

/** The browser asks for the microphone until the returned function is called. */
async function asksForMic(page: Page) {
  await page.evaluate(() => {
    const media = navigator.mediaDevices;
    const open = media.getUserMedia.bind(media);
    const allowed = new Promise((done) =>
      window.addEventListener('allowed', done, { once: true }),
    );
    media.getUserMedia = (wanted) => allowed.then(() => open(wanted));
  });
  return () => page.evaluate(() => dispatchEvent(new Event('allowed')));
}

test('two people who call each other at the same time', async ({ browser }) => {
  const { ann, bob, name } = await two(browser);
  await bob.page.goto(`/chat/${name}`);
  const allow = await asksForMic(bob.page);
  await press(bob.page, 'Voice call').click();
  await press(ann.page, 'Voice call').click();
  await expect(ann.page.getByText('Ringing…')).toBeVisible();
  await allow();
  await expect(ringing(bob.page, ann.username)).toBeVisible();
  await press(bob.page, 'Answer').click();
  await Promise.all([talks(ann.page), talks(bob.page)]);
  await Promise.all([hears(ann.page), hears(bob.page)]);
});

test('a call that is answered on another device, and a microphone that is unplugged', async ({
  browser,
}) => {
  const { ann, bob } = await two(browser);
  const other = await bob.context.newPage();
  await other.goto('/');
  await press(ann.page, 'Voice call').click();
  await expect(ringing(other, ann.username)).toBeVisible();
  // Here the browser still asks, while he takes it over there.
  await asksForMic(bob.page);
  await press(bob.page, 'Answer').click();
  await ann.page.evaluate(() => {
    const { replaceTrack } = RTCRtpSender.prototype;
    RTCRtpSender.prototype.replaceTrack = function (track) {
      if (track?.kind === 'audio') Object.assign(window, { mic: track });
      return replaceTrack.call(this, track);
    };
  });
  await press(other, 'Answer').click();
  await Promise.all([talks(ann.page), talks(other)]);
  await expect(callWindow(bob.page, ann.username)).toHaveCount(0);
  await bob.page.close({ runBeforeUnload: false });

  const mic = () =>
    ann.page.evaluate(() => {
      const { mic } = window as unknown as { mic: MediaStreamTrack };
      return `${mic.id} ${mic.readyState}`;
    });
  const before = await mic();
  await ann.page.evaluate(() => {
    const { mic } = window as unknown as { mic: MediaStreamTrack };
    mic.stop();
    mic.dispatchEvent(new Event('ended'));
  });
  await expect.poll(mic).toMatch(/ live$/);
  expect(await mic()).not.toBe(before);
  await Promise.all([talks(ann.page), talks(other), hears(other)]);
});

test('a call goes on when the server is away for a moment, and ends when a page closes', async ({
  browser,
}) => {
  const { ann, bob } = await two(browser);
  await press(ann.page, 'Voice call').click();
  await press(bob.page, 'Answer').click();
  await Promise.all([talks(ann.page), talks(bob.page)]);
  await ann.context.setOffline(true);
  await press(ann.page, 'Make the call small').click();
  await expect(ann.page.getByText('Connecting…')).toBeVisible();
  await ann.context.setOffline(false);
  await expect(ann.page.getByText('Connecting…')).toHaveCount(0);
  await talks(ann.page);
  await say(ann.page, 'Written during the call');
  await expect(roomLink(bob.page, ann.username)).toContainText(
    'Written during the call',
  );
  await ann.page.close({ runBeforeUnload: false });
  await expect(callWindow(bob.page, ann.username)).toHaveCount(0, {
    timeout: 30_000,
  });
});

test('who cannot be called, and a microphone that is not allowed', async ({
  browser,
}) => {
  const { ann, bob, name } = await two(browser);
  // Somebody else is told that he talks already.
  const cat = await person(browser, 'cat', '/', {
    permissions: ['microphone'],
  });
  await press(ann.page, 'Voice call').click();
  await press(bob.page, 'Answer').click();
  await talks(bob.page);
  const other = await cat.api<{ name: string }>('POST', '/direct', {
    username: bob.username,
  });
  await cat.page.goto(`/chat/${other.name}`);
  await press(cat.page, 'Voice call').click();
  await expect(cat.page.getByText(/in another call/)).toBeVisible();
  await expect(ringing(bob.page, cat.username)).toHaveCount(0);
  await press(ann.page, 'Hang up').click();

  await bob.page.goto(`/chat/${name}`);
  await bob.page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('No', 'NotAllowedError'));
  });
  await press(bob.page, 'Voice call').click();
  await expect(bob.page.getByText(/does not allow/)).toBeVisible();
  await expect(callWindow(bob.page, ann.username)).toHaveCount(0);

  // Not in groups, and not after blocking.
  const room = await makeRoom(ann, [bob]);
  await ann.page.goto(`/chat/${room}`);
  await expect(press(ann.page, 'Chat menu')).toBeVisible();
  await expect(press(ann.page, 'Voice call')).toHaveCount(0);
  await ann.api('PUT', `/users/me/blocked/${bob.username}`);
  await ann.page.goto(`/chat/${name}`);
  await expect(ann.page.getByText(/You blocked/)).toBeVisible();
  await expect(press(ann.page, 'Voice call')).toHaveCount(0);
});

test('calls can be read and used by everyone', async ({ browser }) => {
  const { ann, bob } = await two(browser);
  const check = async (page: Page) => {
    await page.waitForTimeout(300);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
    await noSidewaysScroll(page);
  };
  await bob.page.setViewportSize({ width: 320, height: 568 });
  await press(ann.page, 'Voice call').click();
  await expect(ringing(bob.page, ann.username)).toBeVisible();
  await Promise.all([check(ann.page), check(bob.page)]);
  await press(bob.page, 'Answer').click();
  await talks(bob.page);
  await check(bob.page);
  for (const name of ['Mute yourself', 'Hang up']) {
    await expect(press(bob.page, name)).toBeInViewport({ ratio: 1 });
  }
  await press(ann.page, 'Make the call small').click();
  await check(ann.page);
});

test('a call rings with the chosen ringtone, and not in quiet hours', async ({
  browser,
}) => {
  const { ann, bob } = await two(browser);
  await countNotes(bob.context);
  await bob.page.evaluate(() =>
    localStorage.setItem('realtime-chat.ringtone', 'calm'),
  );
  await bob.page.reload();
  // Until something is pressed, the browser keeps the page silent.
  await bob.page.getByRole('heading', { name: 'Chats' }).click();
  await press(ann.page, 'Voice call').click();
  await expect(ringing(bob.page, ann.username)).toBeVisible();
  // It has two notes, the usual one five.
  await expect.poll(() => notesIn(bob.page)).toBe(2);
  await expect.poll(() => notesIn(bob.page)).toBe(4);
  // All day but one minute.
  const minute = new Date().getUTCHours() * 60 + new Date().getUTCMinutes();
  const quietHours = {
    from: (minute + 1435) % 1440,
    to: (minute + 1434) % 1440,
    zone: 'UTC',
  };
  await bob.api('PUT', '/push/quiet', quietHours);
  await bob.page.waitForTimeout(500);
  const before = await notesIn(bob.page);
  await bob.page.waitForTimeout(3000);
  expect(await notesIn(bob.page)).toBe(before);
  await expect(ringing(bob.page, ann.username)).toBeVisible();
});
