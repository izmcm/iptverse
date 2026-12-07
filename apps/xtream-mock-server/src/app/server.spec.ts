import {
    getPortalData,
    getShortEpgListings,
    getVodDetails,
    getSeriesInfo,
    resetAll,
} from './data-store.js';
import { LONG_PROGRAMME_TITLE } from './scenarios.js';
import {
    createXtreamMockApp,
    parseXtreamMockServerEnvironment,
} from './server.js';
import { startLoopbackServer } from './testing/http-server.fixture.js';

jest.mock('@faker-js/faker', () => {
    const fixedDate = new Date('2020-01-01T00:00:00.000Z');
    const fixedText = 'Fixture value';
    return {
        faker: {
            seed: jest.fn(),
            company: {
                catchPhrase: () => fixedText,
                name: () => fixedText,
            },
            date: {
                past: () => fixedDate,
                recent: () => fixedDate,
            },
            location: { country: () => fixedText },
            lorem: {
                paragraph: () => fixedText,
                sentence: () => fixedText,
                words: () => fixedText,
            },
            music: {
                genre: () => fixedText,
                songName: () => fixedText,
            },
            number: {
                int: ({ min = 0 }: { min?: number }) => min,
            },
            person: { fullName: () => fixedText },
        },
    };
});

jest.setTimeout(60_000);

describe('Xtream mock server factory', () => {
    afterEach(() => {
        resetAll();
        jest.restoreAllMocks();
    });

    it('scoped HTTP reset preserves another active account and every detail cache', async () => {
        const running = await startLoopbackServer(
            createXtreamMockApp({ host: '127.0.0.1', port: 0 })
        );
        const accounts = [
            ['minimal', 'minimal'],
            ['minimal', 'minimal:other'],
        ];
        const snapshots = accounts.map(([username, password]) => {
            const portal = getPortalData(username, password);
            const vodId = portal.vodStreams[0].stream_id;
            const seriesId = portal.seriesItems[0].series_id;
            return {
                portal,
                vodId,
                seriesId,
                vod: getVodDetails(username, password, vodId),
                series: getSeriesInfo(username, password, seriesId),
            };
        });
        try {
            // Both accounts are already active. Reset A while B continues its journey.
            const [reset, read] = await Promise.all([
                fetch(
                    `${running.origin}/reset?username=minimal&password=minimal`,
                    { method: 'POST' }
                ),
                fetch(
                    `${running.origin}/player_api.php?username=minimal&password=minimal%3Aother&action=get_vod_streams`
                ),
            ]);
            expect(reset.status).toBe(200);
            expect(read.status).toBe(200);
            const [a, b] = snapshots;
            expect(
                getPortalData(...(accounts[1] as [string, string])) === b.portal
            ).toBe(true);
            expect(
                getVodDetails(...(accounts[1] as [string, string]), b.vodId) ===
                    b.vod
            ).toBe(true);
            expect(
                getSeriesInfo(
                    ...(accounts[1] as [string, string]),
                    b.seriesId
                ) === b.series
            ).toBe(true);
            expect(
                getPortalData(...(accounts[0] as [string, string])) === a.portal
            ).toBe(false);
            expect(
                getVodDetails(...(accounts[0] as [string, string]), a.vodId) ===
                    a.vod
            ).toBe(false);
            expect(
                getSeriesInfo(
                    ...(accounts[0] as [string, string]),
                    a.seriesId
                ) === a.series
            ).toBe(false);
        } finally {
            await running.close();
        }
    });

    it('rejects incomplete, empty and repeated reset credentials without clearing state', async () => {
        const running = await startLoopbackServer(
            createXtreamMockApp({ host: '127.0.0.1', port: 0 })
        );
        const portal = getPortalData('minimal', 'minimal');
        try {
            for (const query of [
                'username=minimal',
                'password=minimal',
                'username=&password=minimal',
                'username=minimal&password=',
                'username=minimal&username=other&password=minimal',
            ]) {
                expect(
                    (
                        await fetch(`${running.origin}/reset?${query}`, {
                            method: 'POST',
                        })
                    ).status
                ).toBe(400);
                expect(getPortalData('minimal', 'minimal') === portal).toBe(
                    true
                );
            }
            expect(
                (await fetch(`${running.origin}/reset`, { method: 'POST' }))
                    .status
            ).toBe(200);
            expect(getPortalData('minimal', 'minimal') === portal).toBe(false);
        } finally {
            await running.close();
        }
    });

    it('keeps delimiter-bearing credential tuples distinct', () => {
        const a = getPortalData('synthetic:account', 'secret');
        const b = getPortalData('synthetic', 'account:secret');
        expect(a === b).toBe(false);
        const id = a.vodStreams[0].stream_id;
        expect(getVodDetails('synthetic:account', 'secret', id)).not.toBe(
            getVodDetails('synthetic', 'account:secret', id)
        );
    });

    it('serves the long-title EPG scenario beside the unchanged epg one', async () => {
        const running = await startLoopbackServer(
            createXtreamMockApp({ host: '127.0.0.1', port: 0 })
        );
        const titles = async (user: string) => {
            const response = await fetch(
                `${running.origin}/player_api.php?username=${user}&password=${user}&action=get_simple_data_table&stream_id=10000`
            );
            const body = (await response.json()) as {
                epg_listings: { title: string }[];
            };
            return body.epg_listings.map((listing) =>
                Buffer.from(listing.title, 'base64').toString('utf8')
            );
        };
        try {
            expect(LONG_PROGRAMME_TITLE).toHaveLength(120);
            expect(await titles('epglong')).toEqual([
                LONG_PROGRAMME_TITLE,
                'Global Headlines',
                'Market Wrap',
                'Overnight Update',
                'Late Edition',
                'After Midnight',
            ]);
            expect((await titles('epg'))[0]).toBe('Earlier Bulletin');
        } finally {
            await running.close();
        }
    });

    it('keeps the current EPG programme across a nearby quarter-hour boundary', () => {
        const start = Date.parse('2026-11-07T18:14:58Z');
        const clock = jest.spyOn(Date, 'now').mockReturnValue(start);
        const currentTitle = () =>
            Buffer.from(
                getShortEpgListings('epg', 'epg', 10_000, 1)[0].title,
                'base64'
            ).toString('utf8');
        expect(currentTitle()).toBe('Global Headlines');
        clock.mockReturnValue(start + 10_000);
        expect(currentTitle()).toBe('Global Headlines');
    });

    it('reports the configured port and serves the direct API', async () => {
        const running = await startLoopbackServer(
            createXtreamMockApp({ host: '127.0.0.1', port: 0 })
        );
        try {
            const health = await fetch(`${running.origin}/health`).then((r) =>
                r.json()
            );
            const direct = await fetch(
                `${running.origin}/player_api.php?username=user1&password=pass1&action=get_live_categories`
            );
            const directBody = await direct.json();

            expect(health).toEqual({
                status: 'ok',
                server: 'xtream-mock-server',
                port: 0,
            });
            expect(direct.status).toBe(200);
            expect(directBody).toHaveLength(8);
        } finally {
            await running.close();
        }
    });

    it('preserves the basic M3U fixture and ordinary stream redirects', async () => {
        const running = await startLoopbackServer(
            createXtreamMockApp({ host: '127.0.0.1', port: 0 })
        );
        try {
            const playlist = await fetch(`${running.origin}/playlist.m3u`);
            const stream = await fetch(
                `${running.origin}/live/user1/pass1/10000.m3u8`,
                { redirect: 'manual' }
            );

            expect(playlist.status).toBe(200);
            expect(playlist.headers.get('content-type')).toContain(
                'audio/x-mpegurl'
            );
            expect(await playlist.text()).toContain('#EXTM3U');
            expect(stream.status).toBe(302);
            expect(stream.headers.get('location')).toBe(
                'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8'
            );
        } finally {
            await running.close();
        }
    });

    it('keeps a non-EPG timezone stream empty across repeated short-EPG requests', async () => {
        const running = await startLoopbackServer(
            createXtreamMockApp({ host: '127.0.0.1', port: 0 })
        );
        const requestUrl = `${running.origin}/player_api.php?username=epg&password=epg&action=get_short_epg&stream_id=10001`;
        try {
            const firstResponse = await fetch(requestUrl).then((response) =>
                response.json()
            );
            const secondResponse = await fetch(requestUrl).then((response) =>
                response.json()
            );

            expect(firstResponse.epg_listings).toHaveLength(0);
            expect(secondResponse.epg_listings).toHaveLength(0);
        } finally {
            await running.close();
        }
    });
});

describe('Xtream mock environment parsing', () => {
    it('uses safe defaults', () => {
        expect(parseXtreamMockServerEnvironment({})).toEqual({
            host: '127.0.0.1',
            port: 3211,
        });
        expect(
            parseXtreamMockServerEnvironment({ HOST: '::1', PORT: '4321' })
        ).toEqual({ host: '::1', port: 4321 });
    });

    it('falls back to the Playwright-side XTREAM_MOCK_PORT alias when PORT is unset', () => {
        expect(
            parseXtreamMockServerEnvironment({ XTREAM_MOCK_PORT: '3311' })
        ).toEqual({ host: '127.0.0.1', port: 3311 });
        expect(
            parseXtreamMockServerEnvironment({
                PORT: '3221',
                XTREAM_MOCK_PORT: '3311',
            })
        ).toEqual({ host: '127.0.0.1', port: 3221 });
        expect(() =>
            parseXtreamMockServerEnvironment({ XTREAM_MOCK_PORT: '12x' })
        ).toThrow(/port/i);
    });

    it.each([
        [{ PORT: '-1' }, /port/i],
        [{ PORT: '12x' }, /port/i],
        [{ PORT: '65536' }, /port/i],
    ])('rejects invalid environment %#', (environment, message) => {
        expect(() => parseXtreamMockServerEnvironment(environment)).toThrow(
            message
        );
    });
});
