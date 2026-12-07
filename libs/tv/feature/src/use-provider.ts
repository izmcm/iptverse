import { useEffect, useRef, useState } from 'preact/hooks';
import { createProvider, ProviderTransport } from '@iptvnator/tv/data-access';
import type { ProviderClient, UserData } from '@iptvnator/tv/util';

export function useProvider(
    data: UserData,
    storageReady: boolean,
    retry: number,
    options: {
        reset: () => void;
        report: (message: string) => void;
    }
) {
    const [ready, setReady] = useState(0);
    const [busy, setBusy] = useState(false);
    const provider = useRef<ProviderClient>();
    const owner = useRef('');
    const callbacks = useRef(options);
    callbacks.current = options;
    const active = data.sources.find((s) => s.id === data.activeId);
    const fingerprint = active
        ? JSON.stringify([
              active.id,
              active.provider,
              active.url,
              active.username,
              active.password,
              active.userAgent,
              active.referrer,
              active.origin,
          ])
        : '';
    // The TV talks to providers itself. The Fire TV APK announces its built-in
    // server (tv-shell/tvapp/tv.js), which relays the requests its WebView
    // could not make across origins.
    const backend =
        (window as { __tvShellBackend?: string }).__tvShellBackend ?? '';
    const enabled = storageReady && !!active;
    const connectionKey = `${fingerprint}:${backend}`;
    useEffect(() => {
        setReady(0);

        callbacks.current.reset();
        provider.current?.dispose();
        if (!enabled || !active) {
            setBusy(false);
            return;
        }
        const abort = new AbortController();
        const snapshot = { ...active };
        const client = createProvider(snapshot, new ProviderTransport(backend));
        owner.current = connectionKey;
        provider.current = client;
        setBusy(true);
        callbacks.current.report('');
        client
            .connect(abort.signal)
            .then(() => {
                if (!abort.signal.aborted) {
                    callbacks.current.report('');
                    setReady(retry + 1);
                }
            })
            .catch(() => {
                if (!abort.signal.aborted)
                    callbacks.current.report(
                        'The request failed. Check your source, then retry.'
                    );
            })
            .finally(() => {
                if (!abort.signal.aborted) setBusy(false);
            });
        return () => {
            abort.abort();
            client.dispose();
        };
    }, [fingerprint, active?.m3uItems, backend, enabled, storageReady, retry]);
    return {
        provider,
        ready: owner.current === connectionKey ? ready : 0,
        busy,
        connectionKey,
        enabled,
    };
}
