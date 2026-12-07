import { PlaylistRecentlyViewedItem } from './playlist-recently-viewed.interface';

/**
 * An interface that describe the possible states of the playlist update/refresh process
 */
export enum PlaylistUpdateState {
    UPDATED,
    IN_PROGRESS,
    NOT_UPDATED,
}

/**
 * Describes playlist interface
 */
export interface Playlist {
    /** Portable uploaded M3U; a file path never crosses devices. */
    sourceRawM3u?: string;
    /** Last accepted server definition, retained across local activity writes. */
    sourceSyncBase?: import('./source-sync.interface').SourceDefinition;
    sourceSyncRevision?: string;
    /** Retry an accepted URL definition whose local channel download failed. */
    sourceSyncPending?: boolean;
    _id: string;
    title: string;
    filename?: string;
    playlist?: any;
    importDate: string;
    lastUsage: string;
    /** Favorite channel URLs. */
    favorites?: string[];
    items?: unknown[];
    header?: unknown;
    count: number;
    url?: string;
    userAgent?: string;
    referrer?: string;
    origin?: string;
    filePath?: string;
    /** M3U-scoped EPG source URLs enabled for automatic import and lookup. */
    epgUrls?: string[];
    /** All M3U EPG source URLs detected from the playlist header. */
    detectedEpgUrls?: string[];
    /** Playlist-local EPG source URLs explicitly enabled by the user. */
    manualEpgUrls?: string[];
    /** Detected playlist EPG source URLs explicitly disabled by the user. */
    disabledEpgUrls?: string[];
    /** Auto-enable newly detected M3U EPG sources. Absent means enabled; manual selections remain explicit. */
    autoImportEpg?: boolean;
    autoRefresh: boolean;
    updateDate?: number;
    updateState?: PlaylistUpdateState;
    position?: number;
    isTemporary?: boolean;
    serverUrl?: string;
    username?: string;
    password?: string;
    recentlyViewed?: PlaylistRecentlyViewedItem[];
    /**
     * The Xtream panel's own timezone, learned from `server_info` of the
     * account-info response and normalized by `resolveXtreamServerTimezone`
     * (an IANA name, or a clock-derived `UTC±HH:MM`). Persisted on the row so
     * every catch-up URL builder — the Live TV layout AND the Favorites /
     * Recent resolver, which reads the stored row — renders programme start
     * times in the clock the panel's `strtotime()` expects (issue #1562).
     */
    serverTimezone?: string;
    /** Desktop Xtream catalogs to load. Missing means all; [] means none. */
    xtreamContentTypes?: import('./xtream-content-selection').XtreamContentType[];
    /** Hidden M3U group titles for the groups view */
    hiddenGroupTitles?: string[];
}
