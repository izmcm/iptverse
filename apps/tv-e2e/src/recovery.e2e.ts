import { expect, test } from '@playwright/test';
import {
    fillTvField,
    addSource,
    nav,
    start,
    cardAction,
    routeXtream,
} from './helpers';
test('storage quota failure is visible and does not claim favorite persistence', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream');
    await nav(page, 'Movies');
    await page.locator('.poster-card').first().click();
    await page.evaluate(() => {
        IDBObjectStore.prototype.put = () => {
            throw new DOMException('Quota exceeded', 'QuotaExceededError');
        };
    });
    await page.getByRole('button', { name: 'Add to favorites' }).click();
    await expect(page.getByRole('alert')).toContainText('not saved');
    await expect(
        page.getByRole('button', { name: 'Add to favorites' })
    ).toBeVisible();
    await page.reload();
    await expect(page.locator('.loading')).toBeHidden();
    await nav(page, 'Favorites');
    await expect(page.locator('.poster-card')).toHaveCount(0);
});
test('large catalog loads on scroll with bounded DOM and restores remote focus after detail', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream', { username: 'large', password: 'large' });
    await nav(page, 'Movies');
    await expect(page.locator('.poster-card')).toHaveCount(60);
    await page.locator('main').evaluate((e) => {
        e.scrollTop = e.scrollHeight;
    });
    await expect(page.locator('.virtual-collection')).toHaveAttribute(
        'data-loaded',
        '120'
    );
    await expect(page.locator('.poster-card')).toHaveCount(60);
    const first = page.locator('.poster-card[data-virtual-index="62"]');
    await first.focus();
    const key = await first.getAttribute('data-focus');
    await expect(first).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(
        page.locator('.poster-card[data-virtual-index="63"]')
    ).toBeFocused();
    const openedKey = await page
        .locator('.poster-card:focus')
        .getAttribute('data-focus');
    await page.keyboard.press('Enter');
    await expect(page.locator('.detail-hero')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
        page.locator(`.poster-card[data-focus=${JSON.stringify(openedKey)}]`)
    ).toBeFocused();
    await expect(page.locator('.poster-card')).toHaveCount(60);
    expect(await page.locator('button').count()).toBeLessThan(90);
    expect(key).toBeTruthy();
});
test('unavailable provider is recoverable and EPG failures do not gate playback', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream');
    await routeXtream(page, async (route) => {
        const action = new URL(route.request().url()).searchParams.get(
            'action'
        );
        if (action === 'get_short_epg') await route.abort();
        else await route.continue();
    });
    await nav(page, 'TV');
    await page.locator('.channel').first().click();
    await expect(page.locator('.preview')).toBeVisible();
    await expect(page.locator('.live-information')).toContainText(
        'Programme information is unavailable'
    );
    const providerApi = (url: URL) => url.pathname.endsWith('/player_api.php');
    await page.route(providerApi, (route) => route.abort());
    await nav(page, 'Settings');
    await page.getByRole('tab', { name: 'Appearance', exact: false }).click();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await nav(page, 'Sources');
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByRole('button', { name: 'Save and connect' }).click();
    await expect(page.getByRole('alert')).toContainText('request failed');
    await page.unroute(providerApi);
    await page.getByRole('button', { name: 'Retry connection' }).click();
    await expect(page.locator('.error')).toBeHidden();
});
test('latest search wins, missing artwork and empty catalogs remain usable', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream');
    await nav(page, 'Search');
    const search = page.getByLabel('Search movies and series');
    await fillTvField(search, 'star');
    await fillTvField(search, 'zzzz-no-match');
    await expect(page.locator('.poster-card')).toHaveCount(0);
    await expect(page.locator('.empty')).toBeVisible();
    await fillTvField(search, '');
    // One page of movies plus the series that match, in their own rows.
    await expect(page.getByRole('heading', { name: 'Movies' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Series' })).toBeVisible();
    await expect(page.locator('.poster-fallback').first()).toBeVisible();
});
test('confirmed VOD position survives reload and resumes on the same title', async ({
    page,
}) => {
    await start(page);
    await addSource(page, 'xtream');
    await nav(page, 'Movies');
    await page.locator('.poster-card').first().click();
    await page.getByRole('button', { name: 'Watch now' }).click();
    await expect
        .poll(() =>
            page
                .locator('video')
                .evaluate((v) => (v as HTMLVideoElement).readyState)
        )
        .toBeGreaterThan(1);
    await page.getByLabel('Playback position').fill('8');
    await page.getByRole('button', { name: 'Pause', exact: false }).click();
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(
        page.getByRole('heading', { name: 'Continue watching' })
    ).toBeVisible();
    await cardAction(page, page.locator('.resume-card').first());
    await expect
        .poll(() =>
            page
                .locator('video')
                .evaluate((v) => (v as HTMLVideoElement).currentTime)
        )
        .toBeGreaterThan(7);
});
