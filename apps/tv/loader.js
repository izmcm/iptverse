/*
 * IPTVnator TV loader (Samsung, LG and the Fire TV APK). It runs the newest
 * app this TV has: the build packaged with the app, or a newer one it
 * downloaded earlier.
 *
 * - After the app shows, it reads a tiny version.json from the fork's
 *   `tv-live` branch (published from master only) and downloads app.js only
 *   when that build is newer. The download is used from the next launch on.
 * - A downloaded build that shows nothing within 15 s, or that did not show
 *   last time, is marked bad: the TV reloads with the packaged build and never
 *   downloads that build again.
 *
 * vite.config.ts fills in the bundle path and build number (the commit time).
 * Packages (file://) and the APK (tvshell/tv.js sets __tvShellBackend first)
 * update; a browser or the tests load the bundle.
 * ponytail: a new build that needs a new local file (icon, worker) still
 * needs a reinstall; this only replaces the JavaScript bundle.
 */
(function () {
    var LIVE = 'https://raw.githubusercontent.com/izmcm/iptvnator/tv-live/';
    var BUNDLED = { src: __BUNDLED_SRC__, build: __BUNDLED_BUILD__ };
    var KEY = 'iptvnator-tv-live';
    var BAD = 'iptvnator-tv-live-bad';
    var TRIAL = 'iptvnator-tv-live-trial';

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

    var updatable = location.protocol === 'file:' || !!window.__tvShellBackend;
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
        (!updatable || live.build <= BUNDLED.build || live.build === bad)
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
    if (!updatable) return;

    var waited = 0;
    var watch = setInterval(function () {
        var root = document.getElementById('app');
        if (root && root.childElementCount) {
            clearInterval(watch);
            set(TRIAL, null);
            setTimeout(check, 5000);
        } else if ((waited += 500) >= 15000) {
            clearInterval(watch);
            if (!live) return;
            set(BAD, String(live.build));
            set(TRIAL, null);
            set(KEY, null);
            location.reload();
        }
    }, 500);

    function load(url, done) {
        var request = new XMLHttpRequest();
        request.open('GET', url);
        request.timeout = 60000;
        request.onload = function () {
            if (request.status === 200) done(request.responseText);
        };
        request.send();
    }
    function check() {
        load(LIVE + 'version.json?t=' + Date.now(), function (text) {
            var remote;
            try {
                remote = JSON.parse(text);
            } catch (e) {
                return;
            }
            if (!(remote.build > running) || remote.build === bad) return;
            load(LIVE + 'app.js?build=' + remote.build, function (code) {
                if (code.length < 10000) return;
                var saved = set(
                    KEY,
                    JSON.stringify({
                        build: remote.build,
                        revision: remote.revision,
                        code: code,
                    })
                );
                if (!saved) set(KEY, null);
            });
        });
    }
})();
