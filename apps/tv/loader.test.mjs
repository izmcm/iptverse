import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

const loader = (updates) =>
    readFileSync(new URL('./loader.js', import.meta.url), 'utf8')
        .split('__BUNDLED_SRC__')
        .join('"./assets/app.js"')
        .split('__BUNDLED_BUILD__')
        .join('100')
        .split('__BUNDLED_REVISION__')
        .join('"packaged"')
        .split('__TV_UPDATES__')
        .join(String(updates));
const ROOT = 'https://raw.githubusercontent.com/izmcm/iptvnator/';
const app = (label) =>
    `document.getElementById('app').textContent = ''; ` +
    `document.getElementById('app').appendChild(document.createElement('main')).id = '${label}';` +
    ' '.repeat(10000);

/** Starts the loader in a file:// page with fake timers and network. */
function launch(storage = {}, remote = {}, updates = true) {
    const reloads = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', (error) => {
        if (/navigation/.test(error.message)) reloads.push(error);
        else throw error;
    });
    const dom = new JSDOM('<!doctype html><div id="app"></div>', {
        url: 'file:///tv/index.html',
        runScripts: 'outside-only',
        virtualConsole,
    });
    const { window } = dom;
    // jsdom has no storage on file://; the TVs do.
    const data = new Map(Object.entries(storage));
    Object.defineProperty(window, 'localStorage', {
        value: {
            getItem: (key) => (data.has(key) ? data.get(key) : null),
            setItem: (key, value) => data.set(key, String(value)),
            removeItem: (key) => data.delete(key),
        },
    });
    // Each tick is 500 ms: intervals repeat, timeouts run once.
    const intervals = new Map();
    const timeouts = [];
    const requests = [];
    window.setInterval = (fn) => {
        const id = intervals.size + 1;
        intervals.set(id, fn);
        return id;
    };
    window.clearInterval = (id) => intervals.delete(id);
    window.setTimeout = (fn) => timeouts.push(fn);
    window.XMLHttpRequest = class {
        open(method, url) {
            this.url = url;
        }
        send() {
            const name = this.url.slice(ROOT.length).split('?')[0];
            requests.push(name);
            this.status = name in remote ? 200 : 404;
            this.responseText = remote[name] ?? '';
            this.onload();
        }
    };
    window.eval(loader(updates));
    const script = window.document.head.querySelector('script');
    const tick = () => {
        [...intervals.values()].forEach((fn) => fn());
        timeouts.splice(0).forEach((fn) => fn());
    };
    return { window, script, tick, requests, reloads };
}

const stored = (build, label) =>
    JSON.stringify({ build, revision: 'r', code: app(label) });

test('without a download the packaged bundle runs and nothing is fetched until it shows', () => {
    const tv = launch();
    assert.equal(tv.script.getAttribute('src'), './assets/app.js');
    tv.tick();
    assert.deepEqual(tv.requests, []);
});

test('a newer remote build is downloaded once the app shows, and used from the next launch', () => {
    const remote = {
        'tv-live/version.json': JSON.stringify({ build: 200, revision: 'abc' }),
        'tv-live/app.js': app('v200'),
    };
    const first = launch({}, remote);
    first.window.document
        .getElementById('app')
        .append(first.window.document.createElement('main'));
    first.tick(); // the app shows
    first.tick(); // the update check runs
    assert.equal(first.requests.length, 2);
    const saved = first.window.localStorage.getItem('iptvnator-tv-live');
    assert.equal(JSON.parse(saved).build, 200);

    const next = launch({ 'iptvnator-tv-live': saved }, remote);
    next.script.ownerDocument.defaultView.eval(next.script.text);
    assert.ok(next.window.document.getElementById('v200'));
    next.tick();
    next.tick();
    // Same build remotely: only version.json is read, app.js is not downloaded again.
    assert.deepEqual(next.requests, ['tv-live/version.json']);
    assert.equal(
        next.window.localStorage.getItem('iptvnator-tv-live-trial'),
        null
    );
});

test('a downloaded build that shows nothing falls back to the packaged one and is never fetched again', () => {
    const tv = launch({ 'iptvnator-tv-live': stored(200, 'v200') });
    assert.equal(tv.script.getAttribute('src'), null);
    for (let i = 0; i < 30; i++) tv.tick(); // 15 s with an empty #app
    assert.equal(tv.reloads.length, 1);
    assert.equal(tv.window.localStorage.getItem('iptvnator-tv-live'), null);
    assert.equal(
        tv.window.localStorage.getItem('iptvnator-tv-live-bad'),
        '200'
    );

    const again = launch(
        { 'iptvnator-tv-live-bad': '200' },
        {
            'tv-live/version.json': JSON.stringify({ build: 200 }),
            'tv-live/app.js': app('x'),
        }
    );
    again.window.document
        .getElementById('app')
        .append(again.window.document.createElement('main'));
    again.tick();
    again.tick();
    assert.equal(again.requests.length, 1);
});

test('a build that did not show last launch is skipped; an older download is dropped', () => {
    const crashed = launch({
        'iptvnator-tv-live': stored(200, 'v200'),
        'iptvnator-tv-live-trial': '200',
    });
    assert.equal(crashed.script.getAttribute('src'), './assets/app.js');
    assert.equal(
        crashed.window.localStorage.getItem('iptvnator-tv-live-bad'),
        '200'
    );
    const older = launch({ 'iptvnator-tv-live': stored(50, 'v50') });
    assert.equal(older.script.getAttribute('src'), './assets/app.js');
    assert.equal(older.window.localStorage.getItem('iptvnator-tv-live'), null);
});

test('following a pull request downloads its build even when older, and turning it off follows master', () => {
    const remote = {
        'tv-live-pr-7/version.json': JSON.stringify({
            build: 50,
            revision: 'pr7',
        }),
        'tv-live-pr-7/app.js': app('pr7'),
    };
    const tv = launch({}, remote);
    const results = [];
    tv.window.__tvLive.follow('7', (result) => results.push(result));
    assert.deepEqual(results, ['updated']);
    assert.equal(
        tv.window.localStorage.getItem('iptvnator-tv-live-channel'),
        '7'
    );

    const next = launch(
        {
            'iptvnator-tv-live':
                tv.window.localStorage.getItem('iptvnator-tv-live'),
            'iptvnator-tv-live-channel': '7',
        },
        remote
    );
    assert.equal(next.script.getAttribute('src'), null);
    assert.equal(next.window.__tvLive.channel, '7');
    assert.equal(next.window.__tvLive.revision, 'pr7');
    next.window.__tvLive.follow('7', (result) => results.push(result));
    assert.equal(results.at(-1), 'current');
    next.window.__tvLive.follow('8', (result) => results.push(result));
    assert.equal(results.at(-1), 'failed');

    next.window.__tvLive.follow('', (result) => results.push(result));
    assert.equal(
        next.window.localStorage.getItem('iptvnator-tv-live-channel'),
        null
    );
    // The pull request build is dropped on the next launch: master runs.
    const master = launch({
        'iptvnator-tv-live':
            next.window.localStorage.getItem('iptvnator-tv-live'),
    });
    assert.equal(master.script.getAttribute('src'), './assets/app.js');
});

test('automatic updates off: nothing downloads until Update now; latest only reads the version', () => {
    const remote = {
        'tv-live/version.json': JSON.stringify({ build: 200, revision: 'new' }),
        'tv-live/app.js': app('v200'),
    };
    const tv = launch({ 'iptvnator-tv-live-auto': 'off' }, remote);
    assert.equal(tv.window.__tvLive.auto, false);
    assert.equal(tv.window.__tvLive.revision, 'packaged');
    tv.window.document
        .getElementById('app')
        .append(tv.window.document.createElement('main'));
    tv.tick();
    tv.tick();
    assert.deepEqual(tv.requests, []);
    let seen;
    tv.window.__tvLive.latest('', (remote) => (seen = remote));
    assert.equal(seen.revision, 'new');
    assert.deepEqual(tv.requests, ['tv-live/version.json']);
    const results = [];
    tv.window.__tvLive.follow('', (result) => results.push(result));
    assert.deepEqual(results, ['updated']);
    tv.window.__tvLive.setAuto(true);
    assert.equal(
        tv.window.localStorage.getItem('iptvnator-tv-live-auto'),
        null
    );
});

test('development and test builds always run their own bundle and never fetch', () => {
    const tv = launch({ 'iptvnator-tv-live': stored(200, 'v200') }, {}, false);
    assert.equal(tv.script.getAttribute('src'), './assets/app.js');
    assert.equal(tv.window.__tvLive.updatable, false);
    tv.window.document
        .getElementById('app')
        .append(tv.window.document.createElement('main'));
    tv.tick();
    tv.tick();
    let seen = 'unset';
    tv.window.__tvLive.latest('', (remote) => (seen = remote));
    assert.equal(seen, null);
    assert.deepEqual(tv.requests, []);
});
