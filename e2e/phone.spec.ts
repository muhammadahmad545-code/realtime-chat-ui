import { expect, test } from '@playwright/test';
import { box, fillRoom, noSidewaysScroll, signUp, unique } from './helpers';

test('rooms and chat take turns on a phone', async ({ page }) => {
  const room = unique('room');
  await fillRoom(room, 30);
  await page.goto('/login');
  await noSidewaysScroll(page);
  await signUp(page, unique('ann'));
  await noSidewaysScroll(page);

  const link = page.getByRole('link', { name: new RegExp(room) });
  await link.tap();
  await expect(link).toBeHidden();
  const messages = page.getByRole('list', { name: 'Messages' });
  await expect(messages.getByText('Message 30')).toBeInViewport();

  // Enter makes a new line here; the button sends.
  await box(page).fill('First line');
  await box(page).press('Enter');
  await box(page).pressSequentially(`https://example.com/${'long'.repeat(40)}`);
  await page.getByRole('button', { name: 'Send' }).tap();
  await expect(messages.getByText('First line')).toBeInViewport();
  await noSidewaysScroll(page);

  await page.getByRole('button', { name: 'Add an emoji' }).tap();
  await expect(page.getByPlaceholder('Search')).toBeInViewport();
  await noSidewaysScroll(page);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: '1 online' }).tap();
  await expect(page.getByRole('dialog', { name: '1 online' })).toContainText(
    'you',
  );
  await page.getByRole('button', { name: 'Close' }).tap();
  await page.getByRole('link', { name: 'All rooms' }).tap();
  await expect(link).toBeVisible();
});
