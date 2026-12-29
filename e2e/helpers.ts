import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from '@playwright/test';

export const API = 'http://localhost:3210';
export const PASSWORD = 'correct horse';

/** A name nobody else in this test run has. */
export const unique = (name: string) =>
  `${name}-${Math.random().toString(36).slice(2, 8)}`;

/** Signs up on the page, as a new person would. */
export async function signUp(page: Page, username: string, picture?: Buffer) {
  await page.goto('/register');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  if (picture) {
    await page.getByLabel('Add a picture').setInputFiles({
      name: 'me.png',
      mimeType: 'image/png',
      buffer: picture,
    });
    await expect(page.getByAltText('Your picture')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Create account' }).click();
  return passWelcome(page);
}

/** From the sign-in page, where a link leads someone without an account. */
export async function signUpInstead(page: Page) {
  await expect(
    page.getByRole('heading', { name: 'Create an account' }),
  ).toBeVisible();
  await page.getByLabel('Username').fill(unique('new'));
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await passWelcome(page);
}

/** From the settings. */
export async function signOut(page: Page) {
  await page.getByRole('button', { name: /^Sign out/ }).click();
  const question = page.getByRole('dialog', { name: 'Sign out now?' });
  await question.getByRole('button', { name: 'Sign out' }).click();
}

/** Saves the recovery code and goes on. */
export async function passWelcome(page: Page) {
  const code = await page.getByTestId('recovery-code').innerText();
  await page.getByLabel('I have saved the code').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  return code;
}

type Json = Record<string, unknown>;
export interface Account {
  username: string;
  token: string;
  code: string;
  user: Json;
  /** Talks to the server directly as this person, to set a test up quickly. */
  api: <T = Json>(method: string, path: string, body?: Json) => Promise<T>;
}

async function api<T>(
  token: string,
  method: string,
  path: string,
  body?: Json,
) {
  const response = await fetch(API + path, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}

export async function account(name: string): Promise<Account> {
  const username = unique(name);
  const reply = await api<{
    access_token: string;
    recoveryCode: string;
    user: Json;
  }>('', 'POST', '/auth/register', { username, password: PASSWORD });
  const token = reply.access_token;
  return {
    username,
    token,
    code: reply.recoveryCode,
    user: reply.user,
    api: (method, path, body) => api(token, method, path, body),
  };
}

/** Whoever looks after the website: there is one, for all the tests. */
export async function siteOwner(): Promise<Account> {
  const body = { username: 'site-owner', password: PASSWORD };
  // Another test may have made the account.
  await api('', 'POST', '/auth/register', body).catch(() => {});
  const reply = await api<{ access_token: string; user: Json }>(
    '',
    'POST',
    '/auth/login',
    body,
  );
  const token = reply.access_token;
  return {
    username: body.username,
    token,
    code: '',
    user: reply.user,
    api: (method, path, body) => api(token, method, path, body),
  };
}

/** Opens the app as someone who signed in earlier. */
export async function openAs(page: Page, who: Account, path = '/') {
  await page.goto('/theme.js');
  await page.evaluate(
    (session) => localStorage.setItem('realtime-chat.session', session),
    JSON.stringify({ token: who.token, user: who.user }),
  );
  await page.goto(path);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeAttached();
}

const opened: BrowserContext[] = [];
let openedBy = '';
/** Windows of the tests before would only take up room, and show up in error reports. */
async function closeOldWindows() {
  const { testId, repeatEachIndex, retry } = test.info();
  const now = [testId, repeatEachIndex, retry].join();
  if (now === openedBy) return;
  openedBy = now;
  await Promise.all(opened.splice(0).map((context) => context.close()));
}

/** Another person in their own browser window. */
export async function person(
  browser: Browser,
  name: string,
  path = '/',
  options: BrowserContextOptions = {},
) {
  await closeOldWindows();
  const who = await account(name);
  const context = await browser.newContext(options);
  opened.push(context);
  const page = await context.newPage();
  await openAs(page, who, path);
  return { ...who, page, context };
}

/** A room of `owner` with these people in it. */
export async function makeRoom(
  owner: Account,
  others: Account[] = [],
  extra: Json = {},
) {
  // A public group gets its name as its address; a private one something nobody can guess.
  const name = unique('room');
  const { visibility, ...rest } = extra;
  await owner.api('POST', '/rooms', {
    title: name,
    visibility: 'public',
    ...rest,
  });
  if (visibility) await owner.api('PATCH', `/rooms/${name}`, { visibility });
  for (const other of others) {
    await other.api('POST', `/rooms/${name}/join`);
  }
  return name;
}

/** Someone new who is already in the room. */
export async function member(room: string) {
  const who = await account('ann');
  await who.api('POST', `/rooms/${room}/join`);
  return who;
}

/** Counts the notes of all sounds in this window, instead of listening to them. */
export const countNotes = (context: BrowserContext) =>
  context.addInitScript(() => {
    const counted = window as unknown as { notes: number };
    counted.notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...when) {
      counted.notes += 1;
      return start.apply(this, when);
    };
  });
export const notesIn = (page: Page) =>
  page.evaluate(() => (window as unknown as { notes: number }).notes);

export const messagesIn = (page: Page) =>
  page.getByRole('list', { name: 'Messages', exact: true });
/** The newest message with this text. The days around the messages are lists too. */
export const messageWith = (page: Page, text: string) =>
  messagesIn(page).getByRole('listitem').filter({ hasText: text }).last();
export const box = (page: Page) =>
  page.getByRole('textbox', { name: /^Message / });
export const roomLink = (page: Page, room: string) =>
  page
    .getByRole('region', { name: 'Your chats' })
    .getByRole('link', { name: new RegExp(room) });

export const joinButton = (page: Page) =>
  page.getByRole('button', { name: 'Join the group' });

/** Opens a room, joins it if that is needed, and waits until it is live. */
export async function enter(page: Page, room: string) {
  await page.goto(`/chat/${room}`);
  await expect(joinButton(page).or(whoIsHere(page))).toBeVisible();
  if (await joinButton(page).isVisible()) await joinButton(page).click();
  await live(page);
}
const whoIsHere = (page: Page) =>
  page.getByRole('button', { name: /^Members, [1-9]\d* online/ });
export const live = (page: Page) => expect(whoIsHere(page)).toBeVisible();

export async function say(page: Page, text: string) {
  await box(page).fill(text);
  await page.getByRole('button', { name: 'Send' }).click();
}

/** Shows a part of the info next to a chat. */
export async function openPanel(page: Page, button: string | RegExp) {
  const opener = page.getByRole('button', { name: button });
  if ((await opener.getAttribute('aria-pressed')) !== 'true') {
    await opener.click();
  }
}

/** Opens the menu of the message with this text. */
export async function actionsFor(page: Page, text: string) {
  const message = messageWith(page, text);
  await message.hover();
  await message
    .getByRole('button', { name: /^Actions for this message/ })
    .click();
  return page.getByRole('dialog', { name: 'Message actions' });
}

/** Fills a room through the API. Several senders, because each may only send 10 quickly. */
export async function fillRoom(count: number) {
  const senders = await Promise.all(
    Array.from({ length: Math.ceil(count / 9) + 1 }, () => account('fill')),
  );
  const [owner, ...others] = senders as [Account, ...Account[]];
  const room = await makeRoom(owner, others);
  const send = (who: Account, content: string) =>
    who.api<{ _id: string }>('POST', '/chat/send', { room, content });
  for (let i = 1; i <= count; i++) {
    await send(others[i % others.length]!, `Message ${i}`);
  }
  return { room, owner, send: (content: string) => send(owner, content) };
}

/** A plain coloured PNG drawn by the browser. */
export async function drawPng(page: Page, width: number, height: number) {
  const url = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w!;
      canvas.height = h!;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#e08a2b';
      context.fillRect(0, 0, w!, h!);
      return canvas.toDataURL('image/png');
    },
    [width, height],
  );
  return Buffer.from(url.split(',')[1]!, 'base64');
}

export async function noSidewaysScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
}

/** The button with exactly this name. */
export const press = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

/** Chooses something from the menu next to the message box. */
export async function add(page: Page, what: string) {
  await press(page, 'Add a document, pictures, a poll and more').click();
  await press(page, what).click();
}

/** Two people who both have the same group open. */
export async function two(browser: Browser, options?: BrowserContextOptions) {
  const [ann, bob] = await Promise.all([
    person(browser, 'ann', '/', options),
    person(browser, 'bob', '/', options),
  ]);
  const room = await makeRoom(ann, [bob]);
  await Promise.all([enter(ann.page, room), enter(bob.page, room)]);
  return { ann, bob, room };
}
