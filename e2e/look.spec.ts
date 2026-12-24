import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { enter, fillRoom, signUp, unique } from './helpers';

test('dark colours are remembered', async ({ page }) => {
  await signUp(page, unique('ann'));
  await page.getByRole('button', { name: 'Use dark colours' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Use light colours' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no accessibility problems, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const check = async () => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => [v.id, v.nodes.map((n) => n.html)])).toEqual(
        [],
      );
    };
    await page.goto('/login');
    await check();
    await page.goto('/register');
    await check();

    const room = unique('room');
    await fillRoom(room, 3);
    await signUp(page, unique('ann'));
    await check();
    await enter(page, room);
    await page.getByRole('textbox', { name: /^Message #/ }).fill('Hello');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Sent', { exact: true })).toBeVisible();
    await check();
    await page.getByTitle('Your profile').click();
    await check();
  });
}
