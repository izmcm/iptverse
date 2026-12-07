import { expect, test, type Page } from '@playwright/test';
import { fillTvField, addSource, nav, start, routeXtream } from './helpers';
import { playLive, prepareLiveMedia } from './live-media';

const recents = (page: Page) =>
    page.getByRole('region', { name: 'Recent channels', exact: true });
const previous = (page: Page) =>
    page.getByRole('button', { name: /^Previous channel/ });
const drawer = (page: Page) =>
    page.getByRole('dialog', { name: 'Channel browser' });
async function confirmed(page: Page, id: string) {
    await expect
        .poll(() =>
            page.evaluate(async (id) => {
                const db = await new Promise<IDBDatabase>((resolve) => {
                    const open = indexedDB.open('iptvnator-tv-user-data', 1);
                    open.onsuccess = () => resolve(open.result);
                });
                const result = await new Promise<boolean>((resolve) => {
                    const read = db
                        .transaction('state')
                        .objectStore('state')
                        .get('user');
                    read.onsuccess = () =>
                        resolve(read.result.data.history[0]?.item.id === id);
                });
                db.close();
                return result;
            }, id)
        )
        .toBe(true);
}
async function switchInDrawer(page: Page, index: number) {
    await page.getByRole('button', { name: 'Channels', exact: true }).click();
    const row = drawer(page).locator('.channel').nth(index);
    const id = (await row.getAttribute('data-focus'))!;
    const title = await row.locator('strong').innerText();
    await row.click();
    await confirmed(page, id);
    await page.keyboard.press('Escape');
    return { id, title };
}

test('TV Live comfort previous toggles confirmed channels and preserves drawer, grid and modal focus', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream', { name: 'Demo North' });
    const video = await playLive(page);
    await expect(previous(page)).toHaveCount(0);
    const a = await switchInDrawer(page, 0);
    const b = await switchInDrawer(page, 1);
    await expect(previous(page)).toContainText(a.title);
    await previous(page).click();
    await confirmed(page, a.id);
    await expect(previous(page)).toContainText(b.title);
    await previous(page).click();
    await confirmed(page, b.id);
    await switchInDrawer(page, 1);
    await expect(previous(page)).toContainText(a.title);
    await page.getByRole('button', { name: 'TV Guide', exact: true }).click();
    await expect(
        page.getByRole('dialog', { name: 'Multi-channel programme guide' })
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-focus="player-grid"]')).toBeFocused();
    await previous(page).focus();
    await page.keyboard.press('Enter');
    await confirmed(page, a.id);
    await expect(previous(page)).toBeFocused();
    await expect(video).toHaveCount(1);
    await page.screenshot({
        path: '../../dist/tv-verification/live-comfort-previous.png',
    });
    await page.keyboard.press('Escape');
    await expect(page.locator('.native-player.preview')).toBeVisible();
    const open = page.getByRole('button', { name: 'Open fullscreen' });
    await open.click();
    await previous(page).click();
    await confirmed(page, b.id);
    await page.keyboard.press('Escape');
    await expect(open).toBeFocused();
});

async function openForeignPrevious(page: Page) {
    await start(page);
    await addSource(page, 'xtream', { name: 'Demo North' });
    await playLive(page);
    const a = await switchInDrawer(page, 0);
    await page.keyboard.press('Escape');
    await addSource(page, 'm3u', { name: 'Demo South' });
    await nav(page, 'TV');
    const row = page.locator('.channel').first();
    const b = (await row.getAttribute('data-focus'))!;
    await row.click();
    await confirmed(page, b);
    await page.getByRole('button', { name: 'Open fullscreen' }).click();
    return a;
}

test('TV Live comfort remote Stop cancels Previous during cross-source connection', async ({
    page,
}) => {
    await openForeignPrevious(page);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let held = false;
    await routeXtream(page, async (route) => {
        const action =
            new URL(route.request().url()).searchParams.get('action') ?? '';
        if (['get_account_info', '', 'get_profile'].includes(action)) {
            held = true;
            await gate;
        }
        return route.fallback();
    });
    try {
        await previous(page).click();
        await expect.poll(() => held).toBe(true);
        const pending = page.getByRole('button', {
            name: 'Cancel opening title',
        });
        await expect(pending).toBeVisible();
        await page.evaluate(() =>
            document.dispatchEvent(
                new KeyboardEvent('keydown', { keyCode: 413, bubbles: true })
            )
        );
        release();
        await expect(pending).toHaveCount(0);
        await expect(page.locator('.loading')).toBeHidden();
        await expect(page.locator('.native-player.fullscreen')).toHaveCount(0);
        await expect(page.locator('video[src],video source')).toHaveCount(0);
    } finally {
        release();
    }
});

test('TV Live comfort failed cross-source connection retries keep the pair and Back clears obsolete recovery', async ({
    page,
}) => {
    const a = await openForeignPrevious(page);
    let fail = true,
        attempts = 0;
    await routeXtream(page, (route) => {
        const action =
            new URL(route.request().url()).searchParams.get('action') ?? '';
        if (!['get_account_info', '', 'get_profile'].includes(action))
            return route.fallback();
        attempts++;
        return fail
            ? route.fulfill({
                  status: 503,
                  body: 'Synthetic connection failure',
              })
            : route.fallback();
    });
    await previous(page).click();
    const retry = page.getByRole('button', {
        name: 'Retry previous channel',
        exact: true,
    });
    await expect(retry).toBeVisible();
    const firstAttempts = attempts;
    await retry.click();
    await expect.poll(() => attempts).toBeGreaterThan(firstAttempts);
    await expect(retry).toBeVisible();
    await expect(page.locator('video[src],video source')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(recents(page)).toBeVisible();
    await expect(retry).toHaveCount(0);
    fail = false;
    await recents(page)
        .getByRole('button', { name: `${a.title} Demo North`, exact: true })
        .click();
    await confirmed(page, a.id);
    await expect(previous(page)).toBeVisible();
    await expect(page.locator('.player-source-name')).toHaveText('Demo North');
});
