import { expect, test } from '@playwright/test';
import {
  account,
  box,
  fillRoom,
  messagesIn,
  noSidewaysScroll,
  openAs,
  roomLink,
} from './helpers';

test('rooms and chat take turns on a phone', async ({ page }) => {
  const { room } = await fillRoom(30);
  const ann = await account('ann');
  await ann.api('POST', `/rooms/${room}/join`);
  await openAs(page, ann);
  await noSidewaysScroll(page);
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toBeInViewport();

  await roomLink(page, room).tap();
  await expect(roomLink(page, room)).toBeHidden();
  await expect(nav).toBeHidden();
  const messages = messagesIn(page);
  await expect(messages.getByText('Message 30')).toBeInViewport();

  const emojiSearch = page.getByLabel('Type to search for an emoji');

  // Enter makes a new line here; the button sends.
  await box(page).fill('First line');
  await box(page).press('Enter');
  await box(page).pressSequentially(`https://example.com/${'long'.repeat(40)}`);
  await page.getByRole('button', { name: 'Send' }).tap();
  await expect(messages.getByText('First line')).toBeInViewport();
  await noSidewaysScroll(page);

  await page.getByRole('button', { name: 'Add an emoji' }).tap();
  await expect(emojiSearch).toBeInViewport();
  await noSidewaysScroll(page);
  await page.keyboard.press('Escape');

  // The menu of a message comes from the bottom.
  await messages
    .getByRole('button', { name: 'Actions for this message from you' })
    .tap();
  const menu = page.getByRole('dialog', { name: 'Message actions' });
  await expect(menu).toBeInViewport({ ratio: 1 });
  await menu.getByRole('button', { name: 'More emoji' }).tap();
  await expect(emojiSearch).toBeInViewport();
  await noSidewaysScroll(page);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'People, 1 online' }).tap();
  const panel = page.getByRole('complementary', { name: 'Room details' });
  await expect(panel).toContainText('(you)');
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: 'Close room details' }).tap();
  await expect(panel).toHaveCount(0);
  await page.getByRole('link', { name: 'Your rooms' }).tap();
  await expect(roomLink(page, room)).toBeVisible();
});
