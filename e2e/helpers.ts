import { expect, type Browser, type Page } from '@playwright/test';

export const API = 'http://localhost:3210';
export const PASSWORD = 'correct horse';

/** A name nobody else in this test run has. */
export const unique = (name: string) =>
  `${name}-${Math.random().toString(36).slice(2, 8)}`;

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
  await expect(page.getByTitle('Your profile')).toContainText(username);
}

/** Another person in their own browser window. */
export async function person(browser: Browser, name: string) {
  const username = unique(name);
  const context = await browser.newContext();
  const page = await context.newPage();
  await signUp(page, username);
  return { page, username, context };
}

export const box = (page: Page) =>
  page.getByRole('textbox', { name: /^Message #/ });

export async function enter(page: Page, room: string) {
  await page.goto(`/chat/${room}`);
  await expect(page.getByText(/^\d+ online$/).first()).not.toHaveText(
    '0 online',
  );
}

export async function say(page: Page, text: string) {
  await box(page).fill(text);
  await page.getByRole('button', { name: 'Send' }).click();
}

/** Fills a room through the API. Several senders, because each may only send 10 quickly. */
export async function fillRoom(room: string, count: number) {
  const post = async (path: string, body: object, token?: string) => {
    const response = await fetch(API + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(await response.text());
    return response.json();
  };
  const senders = await Promise.all(
    Array.from({ length: Math.ceil(count / 9) }, () =>
      post('/auth/register', { username: unique('fill'), password: PASSWORD }),
    ),
  );
  for (let i = 1; i <= count; i++) {
    const { access_token } = senders[i % senders.length];
    await post('/chat/send', { room, content: `Message ${i}` }, access_token);
  }
  return (content: string) =>
    post('/chat/send', { room, content }, senders[0].access_token);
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
