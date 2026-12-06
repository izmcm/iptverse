import { useState } from 'preact/hooks';

/** What apps/tv/loader.js exposes; absent in a browser or the tests. */
interface TvLive {
    updatable: boolean;
    channel: string;
    build: number;
    revision: string;
    follow: (
        pullRequest: string,
        done: (result: 'updated' | 'current' | 'failed') => void
    ) => void;
}

/**
 * Settings > About: follow an open pull request's build instead of master, to
 * try it on this TV before it is merged. Turning it off follows master again.
 */
export function DevelopmentUpdates() {
    const live = (window as unknown as { __tvLive?: TvLive }).__tvLive;
    const [enabled, setEnabled] = useState(!!live?.channel);
    const [pullRequest, setPullRequest] = useState(live?.channel ?? '');
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);
    if (!live) return null;
    if (!live.updatable)
        return (
            <section class="source-form" aria-label="Development updates">
                <h2>Development updates</h2>
                <p class="muted">
                    Updates are not available here ({location.protocol}//
                    {location.host}); they work in the installed TV apps.
                </p>
            </section>
        );
    const follow = enabled ? pullRequest.replace(/\D/g, '') : '';
    return (
        <form
            class="source-form"
            aria-label="Development updates"
            onSubmit={(event) => {
                event.preventDefault();
                if (enabled && !follow) {
                    setStatus('Enter the pull request number.');
                    return;
                }
                setBusy(true);
                setStatus('Checking for the build…');
                live.follow(follow, (result) => {
                    setBusy(false);
                    if (result === 'updated') {
                        setStatus('Downloaded. Restarting…');
                        location.reload();
                    } else
                        setStatus(
                            result === 'current'
                                ? 'This TV already runs that build.'
                                : follow
                                  ? `No build found for pull request #${follow}. It appears a few minutes after each push.`
                                  : 'The master build could not be downloaded. Try again later.'
                        );
                });
            }}
        >
            <h2>Development updates</h2>
            <p class="muted">
                This TV follows{' '}
                {live.channel ? `pull request #${live.channel}` : 'master'}
                {live.revision ? ` · build ${live.revision.slice(0, 7)}` : ''}.
                Follow an open pull request to try it before it is merged; turn
                this off to follow master again.
            </p>
            <label class="check">
                <input
                    type="checkbox"
                    data-focus="settings:dev-updates:value"
                    checked={enabled}
                    onChange={(event) => {
                        setEnabled(event.currentTarget.checked);
                        setStatus('');
                    }}
                />
                Follow a pull request
            </label>
            {enabled ? (
                <label>
                    Pull request number
                    <input
                        inputMode="numeric"
                        data-focus="settings:dev-updates:number"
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
                data-focus="settings:dev-updates:apply"
            >
                {busy ? 'Updating…' : 'Update now'}
            </button>
            {status ? <p role="status">{status}</p> : null}
        </form>
    );
}
