import { useEffect, useState } from 'preact/hooks';

interface LiveBuild {
    build: number;
    revision: string;
}

/** What apps/tv/loader.js exposes; absent when the app runs without it. */
interface TvLive extends LiveBuild {
    updatable: boolean;
    auto: boolean;
    channel: string;
    setAuto: (on: boolean) => void;
    latest: (
        pullRequest: string,
        done: (remote: LiveBuild | null) => void
    ) => void;
    follow: (
        pullRequest: string,
        done: (result: 'updated' | 'current' | 'failed') => void
    ) => void;
}

function version({ build, revision }: LiveBuild) {
    const date = build
        ? new Date(build * 1000).toLocaleString(undefined, {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '';
    return (
        [revision.slice(0, 7), date].filter(Boolean).join(' · ') || 'unknown'
    );
}

/**
 * Settings > About: the version this TV runs, the newest one available,
 * automatic updates, Update now, and (for development) following an open
 * pull request's build instead of master.
 */
export function Updates() {
    const live = (window as unknown as { __tvLive?: TvLive }).__tvLive;
    const [auto, setAuto] = useState(live?.auto ?? true);
    const [enabled, setEnabled] = useState(!!live?.channel);
    const [pullRequest, setPullRequest] = useState(live?.channel ?? '');
    const [latest, setLatest] = useState<LiveBuild | null | undefined>();
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);
    const follow = enabled ? pullRequest.replace(/\D/g, '') : '';
    useEffect(() => {
        if (!live?.updatable || (enabled && !follow)) return;
        let current = true;
        setLatest(undefined);
        live.latest(follow, (remote) => current && setLatest(remote));
        return () => {
            current = false;
        };
    }, [follow, enabled]);
    if (!live) return null;
    const running = (
        <p class="muted">
            This TV runs {version(live)}
            {live.channel ? ` from pull request #${live.channel}` : ''}.
        </p>
    );
    if (!live.updatable)
        return (
            <section class="source-form" aria-label="Updates">
                <h2>Updates</h2>
                {running}
                <p class="muted">
                    Updates are off in development and test builds.
                </p>
            </section>
        );
    const target = follow ? `pull request #${follow}` : 'master';
    const current =
        latest && follow === live.channel && latest.build === live.build;
    return (
        <form
            class="source-form"
            aria-label="Updates"
            onSubmit={(event) => {
                event.preventDefault();
                if (enabled && !follow) {
                    setStatus('Enter the pull request number.');
                    return;
                }
                setBusy(true);
                setStatus('Downloading…');
                live.follow(follow, (result) => {
                    setBusy(false);
                    if (result === 'updated') {
                        setStatus('Downloaded. Restarting…');
                        location.reload();
                    } else
                        setStatus(
                            result === 'current'
                                ? 'This TV already runs the latest version.'
                                : `No version found for ${target}. Try again in a few minutes.`
                        );
                });
            }}
        >
            <h2>Updates</h2>
            {running}
            <p class="muted">
                Latest for {target}:{' '}
                {latest === undefined
                    ? 'checking…'
                    : latest
                      ? `${version(latest)}${current ? ' (this one)' : ''}`
                      : 'not available'}
            </p>
            <label class="check">
                <input
                    type="checkbox"
                    data-focus="settings:updates:auto"
                    checked={auto}
                    onChange={(event) => {
                        const on = event.currentTarget.checked;
                        live.setAuto(on);
                        setAuto(on);
                    }}
                />
                Automatic updates
            </label>
            <p class="muted">
                {auto
                    ? 'New versions download in the background and apply the next time the app opens.'
                    : 'This TV keeps its version until you choose Update now.'}
            </p>
            <label class="check">
                <input
                    type="checkbox"
                    data-focus="settings:updates:follow"
                    checked={enabled}
                    onChange={(event) => {
                        setEnabled(event.currentTarget.checked);
                        setStatus('');
                    }}
                />
                Follow a pull request (development)
            </label>
            {enabled ? (
                <label>
                    Pull request number
                    <input
                        inputMode="numeric"
                        data-focus="settings:updates:number"
                        value={pullRequest}
                        onInput={(event) =>
                            setPullRequest(event.currentTarget.value)
                        }
                    />
                </label>
            ) : null}
            <button
                class="primary"
                disabled={busy}
                data-focus="settings:updates:apply"
            >
                {busy ? 'Updating…' : 'Update now'}
            </button>
            {status ? <p role="status">{status}</p> : null}
        </form>
    );
}
