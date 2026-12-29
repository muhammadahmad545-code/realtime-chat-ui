import { expect, test } from '@playwright/test';
import { account, openAs, PASSWORD, unique } from './helpers';

test('whoever comes while the server sleeps does not have to try again', async ({
  page,
}) => {
  let asleep = true;
  await page.route(/:3210\//, (route) =>
    // What a host shows in its place cannot be read from another website.
    asleep ? route.abort() : route.continue(),
  );
  const note = page.getByText('The server is starting.');
  await page.goto('/register');
  await page.getByLabel('Username').fill(unique('early'));
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(note).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  asleep = false;
  await expect(page.getByTestId('recovery-code')).toBeVisible();
  await expect(note).toHaveCount(0);
});

test('who is signed in sees no error while the server starts', async ({
  page,
}) => {
  let asleep = true;
  await page.route(/:3210\//, (route) =>
    asleep ? route.abort() : route.continue(),
  );
  await page.routeWebSocket(/:3210\//, (ws) => {
    if (asleep) void ws.close();
    else ws.connectToServer();
  });
  const note = page.getByText('The server is starting.');
  const error = page.getByText('Cannot reach the server');
  await openAs(page, await account('ann'));
  await expect(note).toBeVisible();
  await expect(error).toHaveCount(0);
  asleep = false;
  await expect(page.getByText('Nothing here yet.')).toBeVisible({
    timeout: 15_000,
  });
  await expect(note).toHaveCount(0);
  await expect(error).toHaveCount(0);
});
