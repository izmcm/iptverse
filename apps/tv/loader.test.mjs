import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

const source = readFileSync(new URL('./loader.js', import.meta.url), 'utf8')
    .split('__BUNDLED_SRC__')
    .join('"./assets/app.js"')
    .split('__BUNDLED_BUILD__')
    .join('100');
const LIVE = 'https://raw.githubusercontent.com/izmcm/iptvnator/tv-live/';
const app = (label) =>
    `document.getElementById('app').textContent = ''; ` +
    `document.getElementById('app').appendChild(document.createElement('main')).id = '${label}';` +
    ' '.repeat(10000);

/** Starts the loader in a file:// page with fake timers and network. */
function launch(storage = {}, remote = {}) {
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
            requests.push(this.url);
            const name = this.url.slice(LIVE.length).split('?')[0];
            if (!(name in remote)) return;
            this.status = 200;
            this.responseText = remote[name];
            this.onload();
        }
    };
    window.eval(source);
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
        'version.json': JSON.stringify({ build: 200, revision: 'abc' }),
        'app.js': app('v200'),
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
    assert.deepEqual(
        next.requests.map((url) => url.slice(LIVE.length).split('?')[0]),
        ['version.json']
    );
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
        { 'version.json': JSON.stringify({ build: 200 }), 'app.js': app('x') }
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
