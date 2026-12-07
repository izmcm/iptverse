import { expect, test } from '@playwright/test';
import { fillTvField, addSource, nav, start, routePlaylist } from './helpers';

test('M3U live scroll loads beyond sixty channels without starting playback', async ({
    page,
}) => {
    await start(page);
    await routePlaylist(page, (route) =>
        route.fulfill({
            json: {
                playlist: {
                    items: Array.from({ length: 180 }, (_, n) => ({
                        name: `Channel ${n}`,
                        url: `http://localhost:3421/live/${n}.m3u8`,
                        group: { title: 'All' },
                    })),
                },
            },
        })
    );
    await addSource(page, 'm3u');
    await nav(page, 'TV');
    await expect(page.locator('.virtual-collection')).toHaveAttribute(
        'data-loaded',
        '60'
    );
    await page.locator('.channels').evaluate((e) => {
        e.scrollTop = e.scrollHeight;
    });
    await expect(page.locator('.virtual-collection')).toHaveAttribute(
        'data-loaded',
        '120'
    );
    expect(await page.locator('.channel').count()).toBeLessThanOrEqual(20);
    expect(
        await page
            .locator('video')
            .evaluate((e: HTMLVideoElement) => !!e.currentSrc)
    ).toBe(false);
});

test('remote arrows continue through a loaded boundary without paging controls', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream', { username: 'large', password: 'large' });
    await nav(page, 'Movies');
    await page.locator('[data-virtual-index="59"]').focus();
    await page.keyboard.press('ArrowDown');
    await expect
        .poll(async () =>
            Number(
                await page
                    .locator('.virtual-collection')
                    .getAttribute('data-loaded')
            )
        )
        .toBeGreaterThanOrEqual(120);
    await expect
        .poll(() =>
            page.evaluate(() =>
                Number(
                    (document.activeElement as HTMLElement).dataset.virtualIndex
                )
            )
        )
        .toBeGreaterThanOrEqual(60);
    expect(await page.locator('.poster-card').count()).toBeLessThanOrEqual(60);
});

test('a query change right after an append leaves only the matching titles', async ({
    page,
}) => {
    // Lists and categories are cached once loaded, so the next page comes
    // from memory with no provider request left to hold back.
    await start(page);
    await addSource(page, 'xtream', { username: 'large', password: 'large' });
    await nav(page, 'Movies');
    await page.locator('main').evaluate((e) => {
        e.scrollTop = e.scrollHeight;
    });
    await fillTvField(
        page.getByLabel('Search this source'),
        'no-title-with-this-exact-phrase'
    );
    await expect(page.locator('.virtual-collection')).toHaveAttribute(
        'data-loaded',
        '0'
    );
    await expect(
        page.getByText('No titles in this category', { exact: false })
    ).toBeVisible();
    await expect(page.locator('.poster-card')).toHaveCount(0);
});
