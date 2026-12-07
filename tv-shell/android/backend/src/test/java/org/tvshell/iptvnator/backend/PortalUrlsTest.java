package org.tvshell.iptvnator.backend;

import static org.tvshell.iptvnator.backend.TestMain.assertEquals;
import static org.tvshell.iptvnator.backend.TestMain.assertTrue;

import java.util.LinkedHashMap;
import java.util.Map;

/** Reference values computed with the TypeScript originals (devserver/backend-logic.mjs). */
public class PortalUrlsTest {

    public void testNormalizeXtreamServerUrl() {
        assertEquals("lowercases + strips endpoint", "http://example.com/path/", PortalUrls.normalizeXtreamServerUrl("HTTP://Example.COM:80/path//player_api.php?x=1"));
        assertEquals("keeps non-default port", "https://host:8443", PortalUrls.normalizeXtreamServerUrl("https://host:8443/get.php"));
        assertEquals("trailing slash after endpoint", "http://h.com", PortalUrls.normalizeXtreamServerUrl("http://h.com/panel_api.php/"));
        assertEquals("api url", "http://h.com/player_api.php", PortalUrls.xtreamApiUrl("http://h.com"));
        assertEquals("api url with base path", "http://example.com/path/player_api.php", PortalUrls.xtreamApiUrl("http://example.com/path/"));
        try {
            PortalUrls.normalizeXtreamServerUrl("ftp://x");
            assertTrue("ftp rejected", false);
        } catch (IllegalArgumentException expected) {
            // ok
        }
        try {
            PortalUrls.normalizeXtreamServerUrl("http://user:pw@x/");
            assertTrue("credentials rejected", false);
        } catch (IllegalArgumentException expected) {
            // ok
        }
    }

    public void testEncodeURIComponentMatchesJavaScript() {
        assertEquals("spaces and reserved", "a%20b%26c%3Dd%2Fe%3F%C3%A9!'()*~_.-", PortalUrls.encodeURIComponent("a b&c=d/e?é!'()*~_.-"));
        Map<String, String> q = new LinkedHashMap<String, String>();
        q.put("username", "u s");
        q.put("password", "p&w");
        q.put("action", "get_live_streams");
        assertEquals("query", "http://h/player_api.php?username=u%20s&password=p%26w&action=get_live_streams", PortalUrls.withQuery("http://h/player_api.php", q));
    }
}
