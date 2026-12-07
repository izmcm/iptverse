import { installTvFixtures } from './tv-fixtures.js';
import { installTmdbFixtures } from './tmdb-fixtures.js';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { resolveXtreamMockPortString } from './mock-port.js';
import { resetAccount, resetAll } from './data-store.js';
import { renderMarketingAssetSvg } from './generators/marketing.generator.js';
import { dispatchAction } from './routes/dispatch.js';

export interface XtreamMockServerOptions {
    readonly host: string;
    readonly port: number;
}

const M3U_FIXTURE = `#EXTM3U
#EXTINF:0 tvg-id="1" tvg-logo="http://channel.icons.url/img/1.png" group-title="News", Channel 1
https://example.channels/path-to-file/1.m3u8
#EXTINF:0 tvg-id="2" tvg-logo="http://channel.icons.url/img/2.png" group-title="News", Positive News TV
https://example.channels/path-to-file/2.m3u8
#EXTINF:0 tvg-id="3" tvg-logo="http://channel.icons.url/img/3.png" group-title="Sport", Sport TVX
https://example.channels/path-to-file/3.m3u8
#EXTINF:0 tvg-id="4" tvg-logo="http://channel.icons.url/img/4.png" group-title="Kids", HappyKids TV
https://example.channels/path-to-file/4.m3u8
`;
const HLS_STUB = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';
// Loopback by default: the fixtures serve fabricated but unauthenticated
// content, so they should not be reachable from other hosts unless a dev
// explicitly opts in with HOST=0.0.0.0 (e.g. to point a phone or STB at them).
const DEFAULT_HOST = '127.0.0.1';
const marketingRasterAssetRoot = join(
    process.cwd(),
    'apps/xtream-mock-server/public/marketing'
);

export function createXtreamMockApp(
    options: XtreamMockServerOptions
): express.Express {
    validateServerOptions(options);
    const app = express();
    app.use(cors());
    installTvFixtures(app);
    installTmdbFixtures(app);
    app.use(express.json());

    app.get('/health', (_request, response) => {
        response.json({
            status: 'ok',
            server: 'xtream-mock-server',
            port: options.port,
        });
    });
    app.post('/reset', (request, response) => {
        const { username, password } = request.query;
        if (username !== undefined || password !== undefined) {
            if (
                typeof username !== 'string' ||
                !username ||
                typeof password !== 'string' ||
                !password
            ) {
                response.status(400).json({ error: 'invalid-reset-identity' });
                return;
            }
            resetAccount(username, password);
        } else {
            resetAll();
        }
        response.json({ status: 'reset' });
    });
    app.get('/playlist.m3u', (_request, response) => {
        response
            .type('audio/x-mpegurl')
            .set('Cache-Control', 'no-store')
            .send(M3U_FIXTURE);
    });
    installMarketingAssetRoute(app);
    app.get('/player_api.php', (request, response) =>
        dispatchAction(request, response)
    );
    // Streams redirect to a public HLS stub; the TV E2E intercepts them.
    const stream = (_request: Request, response: Response) =>
        response.redirect(HLS_STUB);
    app.get('/live/:username/:password/:streamId.m3u8', stream);
    app.get('/live/:username/:password/:streamId.ts', stream);
    app.get('/movie/:username/:password/:streamId.:ext', stream);
    app.get('/series/:username/:password/:streamId.:ext', stream);
    app.all(
        '/timeshift/:username/:password/:duration/:start/:streamId.ts',
        stream
    );
    app.all('/streaming/timeshift.php', stream);

    return app;
}

export function parseXtreamMockServerEnvironment(
    environment: NodeJS.ProcessEnv
): XtreamMockServerOptions {
    const rawPort = resolveXtreamMockPortString(environment);
    if (!/^\d+$/.test(rawPort)) {
        throw new Error('Xtream mock port must be an integer');
    }
    const options = {
        host: environment['HOST'] ?? DEFAULT_HOST,
        port: Number(rawPort),
    };
    validateServerOptions(options);
    return options;
}

function validateServerOptions(options: XtreamMockServerOptions): void {
    if (
        !Number.isInteger(options.port) ||
        options.port < 0 ||
        options.port > 65_535
    ) {
        throw new Error('Xtream mock port must be in 0..65535');
    }
    if (!options.host) throw new Error('Xtream mock host is required');
}

function installMarketingAssetRoute(app: express.Express): void {
    app.get('/assets/marketing/:kind/:slug', (request, response) => {
        const kind = request.params['kind'] as
            'backdrop' | 'episode' | 'logo' | 'poster' | 'season';
        const slug = request.params['slug'] ?? '';
        const size =
            typeof request.query['size'] === 'string'
                ? request.query['size']
                : undefined;
        if (
            !['backdrop', 'episode', 'logo', 'poster', 'season'].includes(kind)
        ) {
            response.status(404).send('Unknown marketing asset kind');
            return;
        }
        const rasterSlug = slug.replace(/\.(svg|png)$/i, '');
        const rasterPath = join(
            marketingRasterAssetRoot,
            kind,
            `${rasterSlug}.png`
        );
        if (existsSync(rasterPath)) {
            response
                .type('image/png')
                .set('Cache-Control', 'public, max-age=3600')
                .send(readFileSync(rasterPath));
            return;
        }
        response
            .type('image/svg+xml')
            .set('Cache-Control', 'public, max-age=3600')
            .send(renderMarketingAssetSvg(kind, slug, size));
    });
}
