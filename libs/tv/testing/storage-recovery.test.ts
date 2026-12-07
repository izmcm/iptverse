import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UserDataRepository } from '@iptvnator/tv/data-access';
import { hydrateUserData, initialData, type Source } from '@iptvnator/tv/util';

test('failed initial reads forbid writes until the existing snapshot is recovered', async () => {
    let saved = {
        ...initialData(),
        activeId: 'existing',
        epg: false,
    };
    let fail = true;
    let writes = 0;
    const repo = new UserDataRepository(
        {
            read: async () => {
                if (fail) throw new Error('read unavailable');
                return saved;
            },
            write: async (data) => {
                saved = data;
                writes++;
            },
        },
        () => undefined
    );
    await assert.rejects(repo.update((d) => ({ ...d, layout: 'shelf' })));
    await assert.rejects(repo.load());
    await assert.rejects(repo.update((d) => ({ ...d, layout: 'shelf' })));
    assert.equal(writes, 0);
    assert.equal(saved.activeId, 'existing');
    fail = false;
    await repo.load();
    await repo.update((d) => ({ ...d, layout: 'shelf' }));
    assert.equal(writes, 1);
    assert.equal(saved.activeId, 'existing');
    assert.equal(saved.epg, false);
});

test('pending initial reads do not admit writes based on empty defaults', async () => {
    let finish!: (value: ReturnType<typeof initialData>) => void;
    const read = new Promise<ReturnType<typeof initialData>>((resolve) => {
        finish = resolve;
    });
    let writes = 0;
    const repo = new UserDataRepository(
        {
            read: () => read,
            write: async () => {
                writes++;
            },
        },
        () => undefined
    );
    const loading = repo.load();
    await assert.rejects(repo.update((d) => d));
    finish({ ...initialData(), activeId: 'kept' });
    await loading;
    assert.equal(writes, 0);
    assert.equal(repo.data.activeId, 'kept');
});

test('saved data from removed features loads: server fields drop, Stalker sources go with their viewing data', () => {
    const stalker = {
        id: 'portal',
        name: 'Portal',
        provider: 'stalker',
        url: 'https://portal.invalid',
    } as unknown as Source;
    const xtream: Source = {
        id: 'x',
        name: 'Xtream',
        provider: 'xtream',
        url: 'https://x.invalid',
    };
    const item = (sourceId: string) => ({
        id: sourceId + ':1',
        sourceId,
        providerId: '1',
        kind: 'movie' as const,
        title: 'Film',
        raw: {},
    });
    const progress = (sourceId: string) => ({
        item: item(sourceId),
        seconds: 5,
        duration: 10,
        updated: 1,
    });
    const data = hydrateUserData({
        ...initialData(),
        backend: 'https://server.invalid',
        directMode: false,
        library: { url: 'https://server.invalid' },
        sources: [stalker, xtream],
        activeId: 'portal',
        favorites: [item('portal'), item('x')],
        history: [progress('portal'), progress('x')],
        positions: { 'portal:1': progress('portal'), 'x:1': progress('x') },
    } as never);
    assert.deepEqual(
        data.sources.map((s) => s.id),
        ['x']
    );
    assert.equal(data.activeId, '');
    assert.deepEqual(
        data.favorites.map((m) => m.sourceId),
        ['x']
    );
    assert.deepEqual(Object.keys(data.positions), ['x:1']);
    for (const key of ['backend', 'directMode', 'library'])
        assert.equal(key in data, false);
});
