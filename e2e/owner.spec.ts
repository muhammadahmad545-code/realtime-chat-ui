import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  account,
  enter,
  makeRoom,
  noSidewaysScroll,
  openAs,
  openPanel,
  PASSWORD,
  person,
  press,
  siteOwner,
} from './helpers';

/** The person who looks after the website, and what others can tell them. */

const part = (page: Page, name: RegExp) =>
  page.getByRole('group', { name: 'Show' }).getByRole('button', { name });
const reportAbout = (page: Page, name: string) =>
  page
    .getByRole('list', { name: 'Reports' })
    .getByRole('listitem')
    .filter({ hasText: name });

async function sendReport(page: Page, name: string, reason: string) {
  const form = page.getByRole('dialog', { name: `Report ${name}?` });
  await form.getByLabel('What is wrong?').fill(reason);
  await form.getByRole('button', { name: 'Send report' }).click();
  await expect(form).toHaveCount(0);
  await expect(
    page.getByText('Your report was sent to the owner of this website'),
  ).toBeVisible();
}

test('a reported person is locked out and let in again', async ({
  browser,
  page,
}) => {
  const owner = await siteOwner();
  await openAs(page, owner);
  const cat = await person(browser, 'cat');
  const bob = await person(browser, 'bob', `/u/${cat.username}`);

  await press(bob.page, `Report ${cat.username}`).click();
  await expect(
    bob.page.getByRole('dialog', { name: `Report ${cat.username}?` }),
  ).toBeVisible();
  await bob.page.keyboard.press('Escape');
  await press(bob.page, `Report ${cat.username}`).click();
  await sendReport(bob.page, cat.username, 'Sends spam all day');

  // It shows up by itself above the chats.
  await page.getByRole('link', { name: /to look at$/ }).click();
  await expect(page).toHaveURL('/owner');
  const report = reportAbout(page, cat.username);
  await expect(report).toContainText('Sends spam all day');
  await expect(report).toContainText(`Reported by ${bob.username}`);
  await report.getByRole('button', { name: /^See the profile/ }).click();
  const profile = page.getByRole('dialog', { name: cat.username });
  await expect(profile.getByText(/^Here since/)).toBeVisible();
  await page.keyboard.press('Escape');
  await report.getByRole('button', { name: /^Lock the account/ }).click();
  const sure = page.getByRole('dialog');
  await sure.getByRole('button', { name: 'Lock account' }).click();
  await expect(report).toHaveCount(0);

  // They are out at once, and are told why.
  await expect(cat.page).toHaveURL(/login/);
  await cat.page.getByLabel('Username').fill(cat.username);
  await cat.page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await press(cat.page, 'Sign in').click();
  await expect(cat.page.getByRole('alert')).toContainText(
    'The owner of this website has locked your account',
  );

  await part(page, /^Accounts/).click();
  await page.getByLabel('Search accounts').fill(cat.username);
  await press(page, `Unlock ${cat.username}`).click();
  await expect(press(page, `Lock ${cat.username}`)).toBeVisible();
  await press(cat.page, 'Sign in').click();
  await expect(
    cat.page.getByRole('navigation', { name: 'Main' }),
  ).toBeAttached();
});

test('the owner deletes a reported group and an account for good', async ({
  browser,
  page,
}) => {
  const owner = await siteOwner();
  const ann = await account('ann');
  const room = await makeRoom(ann);
  const bob = await person(browser, 'bob', `/discover?q=${room}`);
  await press(bob.page, `Report ${room}`).click();
  await sendReport(bob.page, room, 'Bad pictures');

  await openAs(page, owner, '/owner');
  const report = reportAbout(page, room);
  await expect(report).toContainText('Public group, 1 member');
  await report.getByRole('button', { name: /^Delete/ }).click();
  const sure = page.getByRole('dialog', { name: `Delete ${room}?` });
  await sure.getByRole('button', { name: 'Delete group' }).click();
  await expect(report).toHaveCount(0);
  await expect(ann.api('GET', `/rooms/${room}`)).rejects.toThrow();

  await part(page, /^Accounts/).click();
  await page.getByLabel('Search accounts').fill(ann.username);
  await press(page, `Lock ${ann.username}`).click();
  const lock = page.getByRole('dialog');
  await lock.getByRole('button', { name: 'Lock account' }).click();
  await press(page, `Delete the account of ${ann.username}`).click();
  const remove = page.getByRole('dialog');
  await remove.getByLabel('Your password').fill(PASSWORD);
  await remove.getByRole('button', { name: 'Delete for good' }).click();
  await expect(page.getByText('No accounts found')).toBeVisible();
});

test('others find no owner tools, and it fits on a phone', async ({
  browser,
}) => {
  const bob = await person(browser, 'bob', '/settings');
  await expect(bob.page.getByRole('link', { name: /Blocked/ })).toBeVisible();
  await expect(bob.page.getByRole('link', { name: /Owner tools/ })).toHaveCount(
    0,
  );
  await bob.page.goto('/owner');
  await expect(bob.page.getByRole('alert')).toContainText('Only the owner');

  const viewport = { width: 320, height: 640 };
  const phone = await person(browser, 'cat', '/', { viewport });
  await openAs(phone.page, await siteOwner(), '/settings');
  await phone.page.getByRole('link', { name: /Owner tools/ }).click();
  for (const name of [/^Reports/, /^Accounts/, /^Public groups/]) {
    await part(phone.page, name).click();
    await expect(part(phone.page, name)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await noSidewaysScroll(phone.page);
    const { violations } = await new AxeBuilder({
      page: phone.page,
    }).analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
  }
  await phone.page.getByRole('button', { name: /^Back to/ }).click();
  await expect(phone.page).toHaveURL('/settings');
});

test('reporting from a profile and from the group info', async ({
  browser,
}) => {
  await siteOwner();
  const ann = await account('ann');
  const room = await makeRoom(ann);
  const bob = await person(browser, 'bob');
  await enter(bob.page, room);
  await openPanel(bob.page, /^Members/);
  await bob.page
    .getByRole('complementary')
    .getByRole('button', { name: new RegExp(ann.username) })
    .click();
  const profile = bob.page.getByRole('dialog', { name: ann.username });
  await profile.getByRole('button', { name: 'Report' }).click();
  // Escape closes only the form, not the profile behind it.
  const form = bob.page.getByRole('dialog', {
    name: `Report ${ann.username}?`,
  });
  await expect(form).toBeVisible();
  await bob.page.keyboard.press('Escape');
  await expect(form).toHaveCount(0);
  await expect(profile).toBeVisible();
  await bob.page.keyboard.press('Escape');
  await expect(profile).toHaveCount(0);
  await openPanel(bob.page, /^Group info: /);
  await press(bob.page, 'Report this group').click();
  await sendReport(bob.page, room, 'Wrong name');
});

test('a report reaches the owner on any page, but not about the owner', async ({
  browser,
  page,
}) => {
  const owner = await siteOwner();
  await openAs(page, owner, '/starred');
  await expect(page.getByText('Nothing starred yet')).toBeVisible();
  const cat = await account('cat');
  const bob = await person(browser, 'bob', `/u/${cat.username}`);
  await press(bob.page, `Report ${cat.username}`).click();
  await sendReport(bob.page, cat.username, 'Rude');
  await expect(
    page.getByText(`New report about ${cat.username}`),
  ).toBeVisible();

  await bob.page.goto(`/u/${owner.username}`);
  await press(bob.page, `Report ${owner.username}`).click();
  await press(bob.page, 'Send report').click();
  await expect(
    bob.page.getByText('This person reads the reports themselves'),
  ).toBeVisible();
});
