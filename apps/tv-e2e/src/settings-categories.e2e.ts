import { tvBackCodes } from '@iptvnator/tv/util';
import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { workspaceRoot } from '@nx/devkit';
import { fillTvField, chooseTv, addSource, nav, start } from './helpers';

test('categories retain drafts and save only their own field across relaunch', async ({
    page,
}) => {
    await start(page);
    await nav(page, 'Settings');
    const category = (name: string) =>
        page.getByRole('tab', { name, exact: false });
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
    await category('Appearance').click();
    await chooseTv(page, 'Home composition', 'shelf');
    await category('Metadata').click();
    await fillTvField(
        page.getByLabel('TMDB API key or read access token'),
        'unsaved-fixture'
    );
    await category('Programme guide').click();
    await page.getByLabel('Show provider programme guide').uncheck();
    await page
        .getByRole('button', { name: 'Save settings', exact: true })
        .click();
    await expect(
        page.getByRole('status').filter({ hasText: 'Settings saved' })
    ).toBeVisible();
    await expect(page.locator('.tv-app')).toHaveClass(/cinema/);
    await category('Appearance').click();
    await expect(page.getByLabel('Home composition')).toHaveAttribute(
        'data-value',
        'shelf'
    );
    await page
        .getByRole('button', { name: 'Save settings', exact: true })
        .click();
    await expect(page.locator('.tv-app')).toHaveClass(/shelf/);
    await category('Metadata').click();
    await expect(
        page.getByLabel('TMDB API key or read access token')
    ).toHaveValue('unsaved-fixture');
    await page.reload();
    await nav(page, 'Settings');
    await category('Programme guide').click();
    await expect(
        page.getByLabel('Show provider programme guide')
    ).not.toBeChecked();
    await category('Metadata').click();
    await expect(
        page.getByLabel('TMDB API key or read access token')
    ).toHaveValue('');
    await expect(page.locator('.tv-app')).toHaveClass(/shelf/);
});

test('remote category navigation, text editing, Back and return restore focus', async ({
    page,
}) => {
    await start(page);
    await nav(page, 'Settings');
    const appearance = page.getByRole('tab', {
        name: 'Appearance',
        exact: false,
    });
    await appearance.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByLabel('Home composition')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(appearance).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Home composition')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(appearance).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(
        page.getByRole('tab', { name: 'Programme guide', exact: false })
    ).toBeFocused();
    await page.keyboard.press('ArrowRight');
    const epg = page.getByLabel('Show provider programme guide');
    await expect(epg).toBeFocused();
    await nav(page, 'Sources');
    await nav(page, 'Settings');
    await expect(epg).toBeFocused();
    await page.getByRole('tab', { name: 'Metadata', exact: false }).click();
    const key = page.getByLabel('TMDB API key or read access token');
    await fillTvField(key, 'editable');
    await key.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(key).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(
        page.getByRole('tab', { name: 'Metadata', exact: false })
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(
        page.getByRole('heading', { name: 'Settings', exact: true })
    ).toBeHidden();
});

test('panels fit TV sizes, keep categories fixed and support pointer selection', async ({
    page,
}) => {
    await start(page);
    await nav(page, 'Settings');
    const folder = join(
        workspaceRoot,
        'dist/tv-verification/settings-categories'
    );
    await mkdir(folder, { recursive: true });
    for (const [width, height] of [
        [1920, 1080],
        [1280, 720],
    ]) {
        await page.setViewportSize({ width, height });
        for (const name of [
            'Sources',
            'History',
            'Metadata',
            'Your remote',
            'About',
        ]) {
            const tab = page.getByRole('tab', { name, exact: false });
            await tab.hover();
            await expect(tab).toBeFocused();
            await tab.click();
            await expect(tab).toHaveAttribute('aria-selected', 'true');
            const panel = page.getByRole('tabpanel');
            const bounds = await panel.boundingBox();
            expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height);
            expect(
                await page
                    .locator('main')
                    .evaluate((main) => main.scrollHeight <= main.clientHeight)
            ).toBe(true);
            await page.screenshot({
                path: join(
                    folder,
                    `${width}-${name.replace(/ /g, '-').toLowerCase()}.png`
                ),
            });
        }
    }
});

test('return falls back to the category when the remembered control is disabled', async ({
    page,
}) => {
    await start(page);
    await nav(page, 'Settings');
    const category = page.getByRole('tab', { name: 'Metadata', exact: false });
    await category.click();
    await fillTvField(
        page.getByLabel('TMDB API key or read access token'),
        'unsaved-fixture'
    );
    await page
        .getByRole('button', { name: 'Check TMDB key', exact: true })
        .focus();
    await nav(page, 'Home');
    await nav(page, 'Settings');
    await expect(
        page.getByRole('button', { name: 'Check TMDB key', exact: true })
    ).toBeDisabled();
    await expect(category).toBeFocused();
});

test('return preserves scroll for categories selected after the initial restored panel', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await start(page);
    await nav(page, 'Settings');
    await page.getByRole('tab', { name: 'About', exact: false }).click();
    const about = page.locator('#settings-panel-about');
    await about.evaluate((panel) => {
        panel.scrollTop = panel.scrollHeight;
    });
    const scroll = await about.evaluate((panel) => panel.scrollTop);
    expect(scroll).toBeGreaterThan(100);
    await page.getByRole('tab', { name: 'Metadata', exact: false }).click();
    await nav(page, 'Home');
    await nav(page, 'Settings');
    await page.getByRole('tab', { name: 'About', exact: false }).click();
    await expect
        .poll(() => about.evaluate((panel) => panel.scrollTop))
        .toBe(scroll);
});

for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
]) {
    test(`remote saves Home composition through select and Right at ${width}`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height });
        await start(page);
        await nav(page, 'Settings');
        await page
            .getByRole('tab', { name: 'Appearance', exact: false })
            .click();
        await page.keyboard.press('ArrowRight');
        const layout = page.getByLabel('Home composition');
        await expect(layout).toBeFocused();
        await chooseTv(page, 'Home composition', 'shelf');
        await expect(layout).toHaveAttribute('data-value', 'shelf');
        await expect(layout).toBeFocused();
        await page.keyboard.press('ArrowRight');
        await expect(
            page.getByRole('button', { name: 'Save settings', exact: true })
        ).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.locator('.tv-app')).toHaveClass(/shelf/);
        await expect(
            page.getByRole('status').filter({ hasText: 'Settings saved' })
        ).toBeVisible();
    });
}

test('panel arrows keep Metadata controls in the active category', async ({
    page,
}) => {
    await start(page);
    await nav(page, 'Settings');
    const category = page.getByRole('tab', { name: 'Metadata', exact: false });
    await category.click();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByLabel('Use TMDB metadata')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    const key = page.getByLabel('TMDB API key or read access token');
    await expect(key).toBeFocused();
    await expect(category).toHaveAttribute('aria-selected', 'true');
    await fillTvField(key, 'navigation-fixture');
    await page.keyboard.press('ArrowUp');
    await expect(page.getByLabel('Use TMDB metadata')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByLabel('Metadata language')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(
        page.getByRole('button', { name: 'Check TMDB key', exact: true })
    ).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(
        page.getByRole('button', { name: 'Save TMDB settings', exact: true })
    ).toBeFocused();
});

test('remote OK toggles the programme checkbox and saves only through Save', async ({
    page,
}) => {
    await start(page);
    await nav(page, 'Settings');
    await page
        .getByRole('tab', { name: 'Programme guide', exact: false })
        .click();
    await page.keyboard.press('ArrowRight');
    const checkbox = page.getByLabel('Show provider programme guide');
    await expect(checkbox).toBeFocused();
    await expect(checkbox).toBeChecked();
    await page.keyboard.press('Enter');
    await expect(checkbox).not.toBeChecked();
    await expect(
        page.getByRole('status').filter({ hasText: 'Settings saved' })
    ).toHaveCount(0);
    await page.keyboard.press('ArrowDown');
    await expect(
        page.getByRole('button', { name: 'Save settings', exact: true })
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(
        page.getByRole('status').filter({ hasText: 'Settings saved' })
    ).toBeVisible();
    await page.reload();
    await nav(page, 'Settings');
    await page
        .getByRole('tab', { name: 'Programme guide', exact: false })
        .click();
    await expect(checkbox).not.toBeChecked();
});
