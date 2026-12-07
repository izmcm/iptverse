import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { resolve } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tvBuildInfo } from './build-info';
const workspace = process.cwd();
const paths = JSON.parse(readFileSync('tsconfig.base.json', 'utf8'))
    .compilerOptions.paths as Record<string, string[]>;
export default defineConfig({
    root: resolve(workspace, 'apps/tv'),
    base: './',
    define: { __TV_BUILD_INFO__: JSON.stringify(tvBuildInfo(workspace)) },
    plugins: [
        preact({ devToolsEnabled: false }),
        {
            name: 'tv-runtime-contract',
            apply: 'build',
            generateBundle() {
                for (const id of this.getModuleIds()) {
                    if (
                        /^(?:node:|electron$)/.test(id) ||
                        id.includes('__vite-browser-external')
                    )
                        this.error('TV output contains a non-browser module');
                    if (
                        /node_modules\/(?:@angular|@ngrx|electron|rxjs)\//.test(
                            id
                        )
                    )
                        this.error(
                            'TV output contains a forbidden runtime dependency'
                        );
                }
            },
            closeBundle() {
                const file = resolve(workspace, 'dist/apps/tv/index.html');
                // Packaged file:// pages need a classic script, not a CORS module fetch.
                const html = readFileSync(file, 'utf8')
                    .replace(/ type="module"/g, ' defer')
                    .replace(/ crossorigin/g, '');
                // apps/tv/loader.js picks this bundle or a newer downloaded
                // one; the build number is the commit time.
                const bundle =
                    /<script defer src="(\.\/assets\/[^"]+\.js)"><\/script>/;
                const src = html.match(bundle)?.[1];
                if (!src) throw new Error('TV index.html has no bundle script');
                let build = 0;
                let revision = '';
                try {
                    const [time, hash] = execFileSync(
                        'git',
                        ['log', '-1', '--format=%ct %H'],
                        { cwd: workspace, encoding: 'utf8' }
                    )
                        .trim()
                        .split(' ');
                    build = Number(time);
                    revision = hash;
                } catch {
                    // No git: never newer than a downloaded build.
                }
                writeFileSync(
                    resolve(workspace, 'dist/apps/tv/tv-loader.js'),
                    readFileSync(
                        resolve(workspace, 'apps/tv/loader.js'),
                        'utf8'
                    )
                        .split('__BUNDLED_SRC__')
                        .join(JSON.stringify(src))
                        .split('__BUNDLED_BUILD__')
                        .join(String(build || 0))
                        .split('__BUNDLED_REVISION__')
                        .join(JSON.stringify(revision))
                        // Only CI's package builds update themselves.
                        .split('__TV_UPDATES__')
                        .join(String(process.env.TV_UPDATES === 'on'))
                );
                writeFileSync(
                    file,
                    html.replace(
                        bundle,
                        '<script defer src="./tv-loader.js"></script>'
                    )
                );
            },
        },
    ],
    resolve: {
        alias: Object.keys(paths)
            .filter((k) => k.startsWith('@iptvnator/'))
            // Vite matches the first prefix: a sub-entrypoint must precede
            // its parent barrel, regardless of tsconfig declaration order.
            .sort((a, b) => b.length - a.length)
            .map((find) => ({
                find,
                replacement: resolve(workspace, paths[find][0]),
            })),
    },
    server: { port: 4310, strictPort: true },
    build: {
        outDir: '../../dist/apps/tv',
        emptyOutDir: true,
        target: ['chrome68', 'es2018'],
        cssTarget: 'chrome68',
        modulePreload: false,
        rollupOptions: {
            output: { format: 'iife' },
        },
    },
});
