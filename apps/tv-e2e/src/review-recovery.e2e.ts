import { expect, test } from '@playwright/test';
import { addSource, nav, start } from './helpers';
import { playLive } from './live-media';

test('remote Stop tears down fullscreen live playback instead of returning to preview', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream');
    const video = await playLive(page);
    await page.evaluate(() =>
        document.dispatchEvent(
            new KeyboardEvent('keydown', { keyCode: 413, bubbles: true })
        )
    );
    await expect(page.locator('video[src], video source')).toHaveCount(0);
    await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.paused))
        .toBe(true);
    await expect(page.locator('.native-player')).toBeHidden();
    await expect(page.locator('.channel').first()).toBeFocused();
});

test('a catalog append does not steal focus after moving to search', async ({
    page,
}) => {
    // Lists and categories are cached once loaded, so the next page comes
    // from memory with no provider request left to hold back.
    await start(page);
    await addSource(page, 'xtream', { username: 'large', password: 'large' });
    await nav(page, 'Movies');
    await page.locator('.poster-card[data-virtual-index="59"]').focus();
    await page.keyboard.press('ArrowDown');
    const search = page.getByLabel('Search this source');
    await search.focus();
    await expect(search).toBeInViewport();
    await expect(page.locator('.virtual-collection')).toHaveAttribute(
        'data-loaded',
        '120'
    );
    await expect(search).toBeFocused();
    await expect(search).toBeInViewport();
});

test('HLS source rejection exposes retry and replaces the failed source', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream');
    const video = await playLive(page);
    const source = page.locator('video source');
    await expect(source).toHaveCount(1);
    const loads = await video.getAttribute('data-loads');
    await source.evaluate((s) => s.dispatchEvent(new Event('error')));
    const controls = page.locator('.player-controls');
    await expect(controls.getByRole('alert')).toContainText(
        'could not be played'
    );
    await controls.getByRole('button', { name: 'Retry playback' }).click();
    await expect.poll(() => video.getAttribute('data-loads')).not.toBe(loads);
    await expect(source).toHaveCount(1);
    await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
        .toBeGreaterThan(0.1);
    await expect(controls.getByRole('alert')).toHaveCount(0);
});
