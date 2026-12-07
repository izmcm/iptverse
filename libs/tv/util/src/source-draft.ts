import { httpUrl, Source } from './index';
export type SourceDraft = Omit<Source, 'id'>;
/** Narrow incoming phone data; transport/session fields never cross this boundary. */
export function parseSourceDraft(value: unknown): SourceDraft {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new Error('Enter source details.');
    const raw = value as Record<string, unknown>;
    const field = (key: string, trim = true) => {
        const value = raw[key];
        if (value !== undefined && typeof value !== 'string')
            throw new Error('Invalid source field.');
        const text = typeof value === 'string' ? value : '';
        if (text.length > (key === 'url' ? 4096 : 512))
            throw new Error('Source field is too long.');
        return trim ? text.trim() : text;
    };
    const provider = field('provider');
    if (!['xtream', 'm3u'].includes(provider))
        throw new Error('Choose a source type.');
    const name = field('name');
    if (!name || name.length > 100)
        throw new Error('Enter a name (up to 100 characters).');
    const source: SourceDraft = {
        name,
        provider: provider as Source['provider'],
        url: httpUrl(field('url')),
    };
    if (provider === 'xtream') {
        source.username = field('username');
        source.password = field('password');
        if (!source.username || !source.password)
            throw new Error('Enter the Xtream username and password.');
    }
    return source;
}
