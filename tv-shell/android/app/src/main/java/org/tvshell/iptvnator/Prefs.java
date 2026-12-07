package org.tvshell.iptvnator;

import android.content.Context;
import android.content.SharedPreferences;

/** The shell's few settings. */
public class Prefs {

    public static final String NAME = "tvshell";
    public static final String KEY_LAYOUT_WIDTH = "layoutWidth";
    public static final String KEY_SERVER_PORT = "serverPort";
    public static final String KEY_DEBUG = "webDebug";

    public static final int DEFAULT_LAYOUT_WIDTH = 1280;

    private final SharedPreferences prefs;

    public Prefs(Context context) {
        prefs = context.getApplicationContext().getSharedPreferences(NAME, Context.MODE_PRIVATE);
    }

    /** CSS layout width of the web app (960 = big, 1280 = default, 1600 = dense). */
    public int layoutWidth() {
        return prefs.getInt(KEY_LAYOUT_WIDTH, DEFAULT_LAYOUT_WIDTH);
    }

    public void setLayoutWidth(int width) {
        prefs.edit().putInt(KEY_LAYOUT_WIDTH, width).apply();
    }

    public int serverPort() {
        return prefs.getInt(KEY_SERVER_PORT, BASE_PORT);
    }

    /**
     * First loopback port the app tries. The web app's storage belongs to this
     * origin, so it never changes: installed TVs keep their sources and history.
     */
    public static final int BASE_PORT = 43340;

    /** False until the first server start persisted the port the web app's storage belongs to. */
    public boolean hasServerPort() {
        return prefs.contains(KEY_SERVER_PORT);
    }

    public void setServerPort(int port) {
        prefs.edit().putInt(KEY_SERVER_PORT, port).apply();
    }

    /** Remote debugging of the WebView (chrome://inspect over ADB). */
    public boolean webDebug() {
        return prefs.getBoolean(KEY_DEBUG, false);
    }

    public void setWebDebug(boolean value) {
        prefs.edit().putBoolean(KEY_DEBUG, value).apply();
    }
}
