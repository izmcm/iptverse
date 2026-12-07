import { Media, Source, seriesForEpisode } from '@iptvnator/tv/util';

/** Prefer exact current/saved series covers. */
export function storedMediaPoster(
    item: Media,
    source?: Source,
    parents: Media[] = []
): string | undefined {
    const parent = seriesForEpisode(item, parents);
    if (parent) {
        const saved = seriesForEpisode(item);
        return (
            storedMediaPoster(parent, source) ||
            (saved && saved !== parent
                ? storedMediaPoster(saved, source)
                : undefined)
        );
    }
    return item.poster;
}
