import { expect, test, type Page } from '@playwright/test';
import { account, box, makeRoom, messagesIn, openAs, person } from './helpers';

// The small browser the other tests use cannot show notifications.
test.use({ channel: 'chromium' });

const worker = (page: Page) =>
  page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready;
    if (active!.state === 'activated') return;
    await new Promise<void>((done) =>
      active!.addEventListener('statechange', () => done(), { once: true }),
    );
  });

/** Gives the browser a notification, as its maker would after the server sent it. */
async function push(page: Page, note: object) {
  const session = await page.context().newCDPSession(page);
  const registration = new Promise<string>((found) =>
    session.on('ServiceWorker.workerRegistrationUpdated', (event) => {
      const [first] = event.registrations;
      if (first) found(first.registrationId);
    }),
  );
  await session.send('ServiceWorker.enable');
  await session.send('ServiceWorker.deliverPushMessage', {
    origin: new URL(page.url()).origin,
    registrationId: await registration,
    data: JSON.stringify(note),
  });
  await session.detach();
}
const shown = (page: Page) =>
  page.evaluate(async () => {
    const { getNotifications } = ServiceWorkerRegistration.prototype;
    const ready = await navigator.serviceWorker.ready;
    const all = await getNotifications.call(ready);
    return all.map(({ title, body, tag }) => ({ title, body, tag }));
  });

test('a notification shows, replaces the one before, and leads to its message', async ({
  browser,
}) => {
  const ann = await account('ann');
  const bob = await person(browser, 'bob', '/settings');
  const room = await makeRoom(ann, [bob]);
  const { _id } = await ann.api<{ _id: string }>('POST', '/chat/send', {
    room,
    content: 'Look here',
  });
  await bob.context.grantPermissions(['notifications']);
  const { page } = bob;
  await worker(page);
  const note = {
    title: `ann in ${room}`,
    body: 'Look here',
    tag: `chat:${room}`,
    url: `/chat/${room}?message=${_id}`,
  };
  await push(page, { ...note, body: 'Before' });
  await push(page, note);
  await expect.poll(() => shown(page)).toHaveLength(1);
  expect((await shown(page))[0]).toMatchObject({ body: 'Look here' });

  const [sw] = bob.context.serviceWorkers();
  const press = (url: string) =>
    sw!.evaluate(async (url) => {
      // What only exists in a service worker is not known to these tests.
      const scope = self as unknown as {
        WindowClient: { prototype: { focus: () => Promise<unknown> } };
        NotificationEvent: new (
          type: string,
          init: { notification: Notification },
        ) => Event;
        registration: ServiceWorkerRegistration;
      };
      // Only a real click may bring a window to the front, so that part is left out.
      scope.WindowClient.prototype.focus = function () {
        return Promise.resolve(this);
      };
      const { registration } = scope;
      await registration.showNotification('Press', { tag: 'x', data: { url } });
      const [notification] = await registration.getNotifications({ tag: 'x' });
      self.dispatchEvent(
        new scope.NotificationEvent('notificationclick', {
          notification: notification!,
        }),
      );
    }, url);
  await press(note.url);
  await expect(messagesIn(page).getByText('Look here')).toBeVisible();
  // The address is clean again, so a reload does not jump back.
  await expect(page).toHaveURL(new RegExp(`/chat/${room}$`));
  // Reading the chat takes its notifications away.
  await page.bringToFront();
  await box(page).focus();
  await expect
    .poll(async () => (await shown(page)).filter(({ tag }) => tag !== 'x'))
    .toEqual([]);

  // Never a page of someone else.
  await press('https://example.com/evil');
  await expect(page).toHaveURL(/localhost:\d+\/$/);
});

test('notifications can hide what a message says', async ({ browser }) => {
  const bob = await person(browser, 'bob', '/settings/notifications');
  await bob.context.grantPermissions(['notifications']);
  const { page } = bob;
  await worker(page);
  const note = { title: 'Ann', body: 'A secret', tag: 'x', url: '/' };
  const switchOf = page.getByRole('switch', { name: 'Hide what messages say' });
  await page.getByText('Hide what messages say').click();
  await expect(switchOf).toBeChecked();
  await expect
    .poll(() => page.evaluate(() => caches.has('choices')))
    .toBe(true);
  await push(page, note);
  await expect
    .poll(() => shown(page))
    .toEqual(
      [{ ...note, body: 'Open Realtime Chat to read it' }].map(
        ({ title, body, tag }) => ({ title, body, tag }),
      ),
    );
  // A call has no text to hide.
  await push(page, { ...note, body: 'Incoming voice call', plain: true });
  await expect
    .poll(async () => (await shown(page)).map(({ body }) => body))
    .toEqual(['Incoming voice call']);
  await page.getByText('Hide what messages say').click();
  await expect(switchOf).not.toBeChecked();
  await expect
    .poll(async () => {
      await push(page, note);
      return (await shown(page)).map(({ body }) => body);
    })
    .toEqual(['A secret']);
});

test('a hidden page leaves notifications to the browser, and takes them back', async ({
  browser,
}) => {
  const [ann, bob] = await Promise.all([account('ann'), account('bob')]);
  const room = await makeRoom(ann, [bob]);
  const context = await browser.newContext();
  await context.grantPermissions(['notifications']);
  // Nothing goes to the real maker of the browser, and the server is not told where to.
  await context.addInitScript(() => {
    const shown: string[] = [];
    class Fake {
      static permission = 'granted';
      static requestPermission = () => Promise.resolve('granted');
      constructor(_: string, { body }: { body: string }) {
        shown.push(body);
      }
      close() {}
    }
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/test',
      options: { applicationServerKey: null },
      toJSON: () => ({ keys: { p256dh: 'x', auth: 'x' } }),
      unsubscribe: () => Promise.resolve(true),
    };
    PushManager.prototype.getSubscription = () => Promise.resolve(null);
    PushManager.prototype.subscribe = () =>
      Promise.resolve(subscription as unknown as PushSubscription);
    let hidden = false;
    Object.defineProperty(document, 'hidden', { get: () => hidden });
    const hide = (now: boolean) => {
      hidden = now;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    Object.assign(window, { Notification: Fake, shown, hide });
    localStorage.setItem('realtime-chat.notifications', 'on');
  });
  const page = await context.newPage();
  const told = page.waitForRequest(
    (request) => request.url().endsWith('/push') && request.method() === 'PUT',
  );
  await page.route('**/push', (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({
          status: 204,
          headers: { 'Access-Control-Allow-Origin': '*' },
        })
      : route.fallback(),
  );
  await openAs(page, bob, '/starred');
  await told;
  await page.waitForTimeout(500);
  type Fakes = { shown: string[]; hide: (now: boolean) => void };
  const hide = (...steps: boolean[]) =>
    page.evaluate((steps) => {
      steps.forEach((step) => (window as unknown as Fakes).hide(step));
    }, steps);
  const shown = () => page.evaluate(() => (window as unknown as Fakes).shown);
  const send = async (content: string) => {
    await ann.api('POST', '/chat/send', { room, content });
    // Longer than a page waits before it shows one.
    await page.waitForTimeout(1200);
  };
  await send('On screen');
  await hide(true);
  await page.waitForTimeout(300);
  await send('Hidden');
  await hide(false);
  await send('Back');
  // So quick that the server has not answered in between.
  await hide(true, false);
  await send('Still here');
  expect(await shown()).toEqual(['On screen', 'Back', 'Still here']);
});

test('without a connection there is a page that says so', async ({
  browser,
}) => {
  const { page, context } = await person(browser, 'ann', '/starred');
  await worker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'You are not connected' }),
  ).toBeVisible();
  await context.setOffline(false);
  // It comes back by itself.
  await expect(
    page.getByRole('heading', { name: 'Starred messages' }),
  ).toBeVisible();
});

test('it can be installed', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifest = (await (await request.get(href!)).json()) as {
    icons: { src: string; sizes: string }[];
  };
  for (const { src, sizes } of manifest.icons) {
    const size = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, src);
    expect([src, size]).toEqual([src, sizes]);
  }
  const session = await page.context().newCDPSession(page);
  const { errors } = await session.send('Page.getAppManifest');
  expect(errors).toEqual([]);
});

test('notifications can be paused, on all pages at once', async ({
  browser,
}) => {
  const { page, context } = await person(
    browser,
    'ann',
    '/settings/notifications',
  );
  const second = await context.newPage();
  await second.goto('/settings/notifications');
  await page.getByRole('button', { name: 'For one hour' }).click();
  await expect(second.getByText(/^No notifications until/)).toBeVisible();
  await second.reload();
  await second.getByRole('button', { name: 'Turn on again' }).click();
  await expect(
    page.getByRole('button', { name: 'For one hour' }),
  ).toBeVisible();
});
