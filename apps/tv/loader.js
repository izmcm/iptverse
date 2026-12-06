/*
 * IPTVnator TV loader (Samsung, LG and the Fire TV APK). It runs the newest
 * app this TV has: the build packaged with the app, or one it downloaded.
 *
 * - With automatic updates on (the default), after the app shows it reads a
 *   tiny version.json from the fork and downloads app.js only when that build
 *   differs: newer on `tv-live` (published from master), any other build on
 *   `tv-live-pr-<n>` when Settings > About > Updates follows pull request n.
 *   A download runs from the next launch, or at once with Update now.
 * - A downloaded build that shows nothing within 15 s, or that did not show
 *   last time, is marked bad: the TV reloads with the packaged build and never
 *   downloads that build again.
 *
 * vite.config.ts fills in the bundle path, its revision and build number (the
 * commit time), and whether updates are on: only production builds (CI sets
 * TV_UPDATES=on for the packages) update; development and test builds always
 * run their own bundle.
 * ponytail: a new build that needs a new local file (icon, worker) still
 * needs a reinstall; this only replaces the JavaScript bundle.
 */
(function () {
    var ROOT = 'https://raw.githubusercontent.com/izmcm/iptvnator/';
    var BUNDLED = {
        src: __BUNDLED_SRC__,
        build: __BUNDLED_BUILD__,
        revision: __BUNDLED_REVISION__,
    };
    var KEY = 'iptvnator-tv-live';
    var BAD = 'iptvnator-tv-live-bad';
    var TRIAL = 'iptvnator-tv-live-trial';
    /** '' follows master; a pull request number follows that PR. */
    var CHANNEL = 'iptvnator-tv-live-channel';
    /** 'off' when automatic updates are turned off. */
    var AUTO = 'iptvnator-tv-live-auto';

    function get(key) {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }
    function set(key, value) {
        try {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
            return true;
        } catch (e) {
            return false;
        }
    }

    var updatable = __TV_UPDATES__;
    var channel = get(CHANNEL) || '';
    var trial = get(TRIAL);
    if (trial) {
        // The previous launch ran this build and it never showed.
        set(BAD, trial);
        set(TRIAL, null);
    }
    var bad = Number(get(BAD)) || 0;
    var live = null;
    try {
        live = JSON.parse(get(KEY) || 'null');
    } catch (e) {
        live = null;
    }
    if (
        live &&
        (!updatable ||
            (live.channel || '') !== channel ||
            live.build === bad ||
            (!channel && live.build <= BUNDLED.build))
    ) {
        set(KEY, null);
        live = null;
    }
    var running = live ? live.build : BUNDLED.build;

    var script = document.createElement('script');
    if (live) {
        set(TRIAL, String(live.build));
        script.text = live.code;
    } else {
        script.src = BUNDLED.src;
    }
    document.head.appendChild(script);

    function load(url, done) {
        var request = new XMLHttpRequest();
        request.open('GET', url);
        request.timeout = 60000;
        request.onload = function () {
            done(request.status === 200 ? request.responseText : null);
        };
        request.onerror = request.ontimeout = function () {
            done(null);
        };
        request.send();
    }
    /**
     * Downloads the build `follow` points at when this TV should switch to it;
     * done('updated' | 'current' | 'failed').
     */
    function base(follow) {
        return ROOT + (follow ? 'tv-live-pr-' + follow : 'tv-live') + '/';
    }
    /** The build `follow` points at, or null. */
    function latest(follow, done) {
        load(base(follow) + 'version.json?t=' + Date.now(), function (text) {
            var remote;
            try {
                remote = JSON.parse(text);
            } catch (e) {
                remote = null;
            }
            done(remote && typeof remote.build === 'number' ? remote : null);
        });
    }
    function check(follow, done) {
        latest(follow, function (remote) {
            if (!remote) return done('failed');
            var wanted =
                follow !== channel
                    ? true
                    : follow
                      ? remote.build !== running
                      : remote.build > running;
            if (!wanted || remote.build === bad) return done('current');
            load(
                base(follow) + 'app.js?build=' + remote.build,
                function (code) {
                    if (!code || code.length < 10000) return done('failed');
                    var saved = set(
                        KEY,
                        JSON.stringify({
                            build: remote.build,
                            revision: remote.revision,
                            channel: follow,
                            code: code,
                        })
                    );
                    if (!saved) set(KEY, null);
                    done(saved ? 'updated' : 'failed');
                }
            );
        });
    }

    /** Read by Settings > About > Updates. */
    window.__tvLive = {
        updatable: updatable,
        auto: get(AUTO) !== 'off',
        channel: channel,
        build: running,
        revision: live ? live.revision : BUNDLED.revision,
        setAuto: function (on) {
            set(AUTO, on ? null : 'off');
            window.__tvLive.auto = on;
        },
        /** The newest build of `follow` ('' for master), without downloading it. */
        latest: function (follow, done) {
            if (!updatable) return done(null);
            latest(follow || '', done);
        },
        /** Follows pull request `follow` ('' for master) and downloads its build. */
        follow: function (follow, done) {
            if (!updatable) return done('failed');
            set(CHANNEL, follow || null);
            check(follow || '', done);
        },
    };
    if (!updatable) return;

    var waited = 0;
    var watch = setInterval(function () {
        var root = document.getElementById('app');
        if (root && root.childElementCount) {
            clearInterval(watch);
            set(TRIAL, null);
            if (window.__tvLive.auto)
                setTimeout(function () {
                    check(channel, function () {});
                }, 5000);
        } else if ((waited += 500) >= 15000) {
            clearInterval(watch);
            if (!live) return;
            set(BAD, String(live.build));
            set(TRIAL, null);
            set(KEY, null);
            location.reload();
        }
    }, 500);
})();
