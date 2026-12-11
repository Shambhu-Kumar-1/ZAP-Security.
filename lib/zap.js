import axios from 'axios';
import * as cheerio from 'cheerio';
// ─── Mock progress tracking for spider/active phases ────────────────────────
const mockProgressMap = new Map();
// ─── In-memory alert cache: scanUrl → alerts (set once scan is complete) ────
const alertCache = new Map();
export class ZapService {
    get baseUrl() {
        const url = process.env.ZAP_API_URL || 'http://localhost:8080';
        return url.endsWith('/') ? url.slice(0, -1) : url;
    }
    get apiKey() {
        return process.env.ZAP_API_KEY;
    }
    get requestHeaders() {
        const headers = {
            'Content-Type': 'application/x-www-form-urlencoded',
        };
        if (this.apiKey) {
            headers['X-ZAP-API-Key'] = this.apiKey;
        }
        return headers;
    }
    // ── Try real ZAP first, fall back to mock progress IDs ──────────────────
    async startSpiderScan(targetUrl) {
        try {
            const params = new URLSearchParams();
            params.append('url', targetUrl);
            params.append('recurse', 'true');
            params.append('maxChildren', '10');
            if (this.apiKey)
                params.append('apikey', this.apiKey);
            const response = await axios.post(`${this.baseUrl}/JSON/spider/action/scan/`, params, { headers: this.requestHeaders, timeout: 5000 });
            if (response.data?.scan)
                return response.data.scan;
        }
        catch {
            console.warn('[ZAP Service] ZAP API not reachable. Using built-in real scanner.');
        }
        const mockId = `mock_spider_${Date.now()}`;
        mockProgressMap.set(mockId, { start: Date.now(), type: 'spider' });
        return mockId;
    }
    async checkSpiderStatus(spiderId) {
        if (spiderId.startsWith('mock_')) {
            const item = mockProgressMap.get(spiderId);
            if (!item)
                return 100;
            const elapsedSec = (Date.now() - item.start) / 1000;
            // Spider phase: 8 seconds
            return Math.min(Math.floor((elapsedSec / 8) * 100), 100);
        }
        try {
            const response = await axios.get(`${this.baseUrl}/JSON/spider/view/status/`, { params: { scanId: spiderId, apikey: this.apiKey }, timeout: 5000 });
            return Number(response.data?.status ?? 0);
        }
        catch {
            return 100;
        }
    }
    async startActiveScan(targetUrl) {
        try {
            const params = new URLSearchParams();
            params.append('url', targetUrl);
            params.append('recurse', 'true');
            params.append('inScopeOnly', 'false');
            if (this.apiKey)
                params.append('apikey', this.apiKey);
            const response = await axios.post(`${this.baseUrl}/JSON/ascan/action/scan/`, params, { headers: this.requestHeaders, timeout: 5000 });
            if (response.data?.scan)
                return response.data.scan;
        }
        catch {
            console.warn('[ZAP Service] ZAP Active Scan API offline. Using built-in real scanner.');
        }
        const mockId = `mock_active_${Date.now()}`;
        mockProgressMap.set(mockId, { start: Date.now(), type: 'active' });
        return mockId;
    }
    async checkActiveScanStatus(activeScanId) {
        if (activeScanId.startsWith('mock_')) {
            const item = mockProgressMap.get(activeScanId);
            if (!item)
                return 100;
            const elapsedSec = (Date.now() - item.start) / 1000;
            // Active scan phase: 10 seconds
            return Math.min(Math.floor((elapsedSec / 10) * 100), 100);
        }
        try {
            const response = await axios.get(`${this.baseUrl}/JSON/ascan/view/status/`, { params: { scanId: activeScanId, apikey: this.apiKey }, timeout: 5000 });
            return Number(response.data?.status ?? 0);
        }
        catch {
            return 100;
        }
    }
    // ── Main entry point: real ZAP if available, else real HTTP scanner ──────
    async getAlerts(targetUrl, start = 0, count = 500) {
        // 1. Try real ZAP API first
        try {
            const response = await axios.get(`${this.baseUrl}/JSON/core/view/alerts/`, {
                params: { baseurl: targetUrl, start, count, apikey: this.apiKey },
                timeout: 5000,
            });
            if (response.data && Array.isArray(response.data.alerts) && response.data.alerts.length > 0) {
                return response.data.alerts;
            }
        }
        catch {
            // Fall through to real HTTP-based scanner
        }
        // 2. Use (or return) cached results for this URL
        const urlKey = targetUrl || 'unknown';
        if (alertCache.has(urlKey)) {
            return alertCache.get(urlKey);
        }
        // 3. Run the real passive HTTP scanner
        const alerts = await this.runRealHttpScanner(urlKey);
        alertCache.set(urlKey, alerts);
        return alerts;
    }
    // ── Real passive HTTP security scanner ──────────────────────────────────
    async runRealHttpScanner(targetUrl) {
        let cleanUrl = targetUrl.trim();
        if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
            cleanUrl = 'https://' + cleanUrl;
        }
        const alerts = [];
        let idCounter = 1;
        const makeId = () => String(idCounter++);
        // Fetch the homepage with full response metadata
        let html = '';
        let responseHeaders = {};
        let statusCode = 0;
        let cookies = [];
        let finalUrl = cleanUrl;
        let pageLoadError = '';
        try {
            const resp = await axios.get(cleanUrl, {
                timeout: 15000,
                maxRedirects: 5,
                validateStatus: () => true,
                headers: {
                    'User-Agent': 'ZAPScanner/2.0 (SecurityAudit)',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                },
            });
            html = typeof resp.data === 'string' ? resp.data : JSON.stringify(resp.data);
            statusCode = resp.status;
            finalUrl = (resp.request?.res?.responseUrl || resp.request?.responseURL || cleanUrl);
            for (const [k, v] of Object.entries(resp.headers)) {
                responseHeaders[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v ?? '');
            }
            const setCookie = resp.headers['set-cookie'];
            if (setCookie) {
                cookies.push(...(Array.isArray(setCookie) ? setCookie : [setCookie]));
            }
        }
        catch (err) {
            pageLoadError = err.message || 'Failed to reach target';
        }
        const $ = cheerio.load(html);
        const origin = (() => { try {
            return new URL(finalUrl).origin;
        }
        catch {
            return cleanUrl;
        } })();
        const host = (() => { try {
            return new URL(finalUrl).hostname;
        }
        catch {
            return cleanUrl;
        } })();
        if (pageLoadError && !html) {
            alerts.push({
                id: makeId(), pluginId: '99999',
                alert: 'Target Unreachable', name: 'Target Unreachable',
                risk: 'Informational', confidence: 'High',
                description: `Could not connect to ${cleanUrl}: ${pageLoadError}`,
                solution: 'Ensure the target server is online and accessible.',
                other: '', param: '', attack: '', evidence: pageLoadError,
                url: cleanUrl, reference: '', cweid: '', wascid: '',
            });
            return alerts;
        }
        // ── CHECK 1: HTTP Security Headers ───────────────────────────────────
        // Content-Security-Policy
        if (!responseHeaders['content-security-policy']) {
            alerts.push({
                id: makeId(), pluginId: '10038',
                alert: 'Content Security Policy (CSP) Header Not Set',
                name: 'Content Security Policy (CSP) Header Not Set',
                risk: 'Medium', confidence: 'High',
                description: `The Content-Security-Policy HTTP response header is absent on ${host}. Without CSP, browsers allow inline scripts and cross-origin resource loads, dramatically increasing XSS impact.`,
                solution: "Add a restrictive CSP: Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'",
                other: '', param: 'Content-Security-Policy', attack: '', evidence: '(header absent)',
                url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP',
                cweid: '693', wascid: '15',
            });
        }
        else {
            const csp = responseHeaders['content-security-policy'];
            const cspIssues = [];
            if (csp.includes("'unsafe-inline'"))
                cspIssues.push("'unsafe-inline' allows inline scripts");
            if (csp.includes("'unsafe-eval'"))
                cspIssues.push("'unsafe-eval' allows eval()");
            if (/script-src[^;]*\*/.test(csp))
                cspIssues.push('wildcard in script-src allows any script origin');
            if (cspIssues.length > 0) {
                alerts.push({
                    id: makeId(), pluginId: '10038',
                    alert: 'Weak Content Security Policy (CSP)',
                    name: 'Weak Content Security Policy (CSP)',
                    risk: 'Medium', confidence: 'High',
                    description: `CSP is set on ${host} but contains insecure directives: ${cspIssues.join('; ')}.`,
                    solution: "Remove 'unsafe-inline', 'unsafe-eval', and wildcard origins from your CSP.",
                    other: '', param: 'Content-Security-Policy', attack: '',
                    evidence: `Content-Security-Policy: ${csp.substring(0, 200)}`,
                    url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP',
                    cweid: '693', wascid: '15',
                });
            }
        }
        // HSTS
        if (cleanUrl.startsWith('https://') || finalUrl.startsWith('https://')) {
            if (!responseHeaders['strict-transport-security']) {
                alerts.push({
                    id: makeId(), pluginId: '10016',
                    alert: 'HTTP Strict Transport Security (HSTS) Header Missing',
                    name: 'HTTP Strict Transport Security (HSTS) Header Missing',
                    risk: 'Low', confidence: 'High',
                    description: `The Strict-Transport-Security header is not set on ${host}. Without HSTS, users can be downgraded to HTTP via MITM attacks.`,
                    solution: 'Add: Strict-Transport-Security: max-age=31536000; includeSubDomains; preload',
                    other: '', param: 'Strict-Transport-Security', attack: '', evidence: '(header absent)',
                    url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Strict-Transport-Security',
                    cweid: '523', wascid: '14',
                });
            }
            else {
                const hsts = responseHeaders['strict-transport-security'];
                const maxAgeMatch = hsts.match(/max-age=(\d+)/i);
                const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1]) : 0;
                if (maxAge < 15552000) {
                    alerts.push({
                        id: makeId(), pluginId: '10016',
                        alert: 'HSTS Max-Age Too Short',
                        name: 'HSTS Max-Age Too Short',
                        risk: 'Low', confidence: 'High',
                        description: `HSTS max-age on ${host} is ${maxAge} seconds (< 6 months). Browsers may not preload this domain.`,
                        solution: 'Set max-age to at least 31536000 (1 year) and add includeSubDomains; preload.',
                        other: '', param: 'Strict-Transport-Security', attack: '',
                        evidence: `Strict-Transport-Security: ${hsts}`,
                        url: finalUrl, reference: 'https://hstspreload.org',
                        cweid: '523', wascid: '14',
                    });
                }
            }
        }
        // X-Frame-Options / frame-ancestors
        const hasFrameOptions = !!responseHeaders['x-frame-options'];
        const hasFrameAncestors = (responseHeaders['content-security-policy'] || '').includes('frame-ancestors');
        if (!hasFrameOptions && !hasFrameAncestors) {
            alerts.push({
                id: makeId(), pluginId: '10020',
                alert: 'Clickjacking: X-Frame-Options Header Missing',
                name: 'Clickjacking: X-Frame-Options Header Missing',
                risk: 'Medium', confidence: 'High',
                description: `${host} does not set X-Frame-Options or a CSP frame-ancestors directive. The page can be embedded in an iframe by any origin, enabling clickjacking.`,
                solution: "Set 'X-Frame-Options: DENY' or add 'frame-ancestors 'none'' to your CSP.",
                other: '', param: 'X-Frame-Options', attack: '', evidence: '(header absent)',
                url: finalUrl, reference: 'https://owasp.org/www-community/attacks/Clickjacking',
                cweid: '1021', wascid: '15',
            });
        }
        // X-Content-Type-Options
        if (!responseHeaders['x-content-type-options']) {
            alerts.push({
                id: makeId(), pluginId: '10021',
                alert: 'X-Content-Type-Options Header Missing',
                name: 'X-Content-Type-Options Header Missing',
                risk: 'Low', confidence: 'High',
                description: `${host} does not return X-Content-Type-Options: nosniff. Browsers may MIME-sniff responses, which can lead to XSS via uploaded files.`,
                solution: "Add: X-Content-Type-Options: nosniff",
                other: '', param: 'X-Content-Type-Options', attack: '', evidence: '(header absent)',
                url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Content-Type-Options',
                cweid: '693', wascid: '15',
            });
        }
        // Referrer-Policy
        if (!responseHeaders['referrer-policy']) {
            alerts.push({
                id: makeId(), pluginId: '10110',
                alert: 'Referrer-Policy Header Not Set',
                name: 'Referrer-Policy Header Not Set',
                risk: 'Informational', confidence: 'High',
                description: `${host} does not set a Referrer-Policy header. The browser default may leak the full URL in Referer headers to third-party sites.`,
                solution: "Add: Referrer-Policy: strict-origin-when-cross-origin",
                other: '', param: 'Referrer-Policy', attack: '', evidence: '(header absent)',
                url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Referrer-Policy',
                cweid: '200', wascid: '13',
            });
        }
        // Permissions-Policy
        if (!responseHeaders['permissions-policy'] && !responseHeaders['feature-policy']) {
            alerts.push({
                id: makeId(), pluginId: '10063',
                alert: 'Permissions Policy Header Not Set',
                name: 'Permissions Policy Header Not Set',
                risk: 'Informational', confidence: 'Medium',
                description: `${host} does not set a Permissions-Policy header to restrict browser feature access (camera, microphone, geolocation, etc.).`,
                solution: "Add: Permissions-Policy: camera=(), microphone=(), geolocation=()",
                other: '', param: 'Permissions-Policy', attack: '', evidence: '(header absent)',
                url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Permissions-Policy',
                cweid: '693', wascid: '15',
            });
        }
        // Server / X-Powered-By information disclosure
        const serverHeader = responseHeaders['server'] || '';
        const poweredBy = responseHeaders['x-powered-by'] || '';
        const versionPattern = /[\d.]{3,}|nginx|apache|iis|express|php|python|ruby|java|node/i;
        if (versionPattern.test(serverHeader) || versionPattern.test(poweredBy)) {
            alerts.push({
                id: makeId(), pluginId: '10036',
                alert: 'Server Version Information Disclosure',
                name: 'Server Version Information Disclosure',
                risk: 'Informational', confidence: 'High',
                description: `HTTP response headers from ${host} reveal software version information that aids fingerprinting.`,
                solution: 'Suppress or genericize the Server and X-Powered-By response headers.',
                other: '', param: 'Server / X-Powered-By', attack: '',
                evidence: [serverHeader && `Server: ${serverHeader}`, poweredBy && `X-Powered-By: ${poweredBy}`].filter(Boolean).join(' | '),
                url: finalUrl, reference: 'https://owasp.org/www-project-web-security-testing-guide/',
                cweid: '200', wascid: '13',
            });
        }
        // CORS
        const corsOrigin = responseHeaders['access-control-allow-origin'] || '';
        const corsCredentials = responseHeaders['access-control-allow-credentials'] || '';
        if (corsOrigin === '*' && corsCredentials.toLowerCase() === 'true') {
            alerts.push({
                id: makeId(), pluginId: '10098',
                alert: 'CORS: Wildcard Origin With Credentials',
                name: 'CORS: Wildcard Origin With Credentials',
                risk: 'High', confidence: 'High',
                description: `${host} responds with Access-Control-Allow-Origin: * combined with Access-Control-Allow-Credentials: true — a critically misconfigured CORS policy.`,
                solution: 'Never combine a wildcard origin with Allow-Credentials. Explicitly whitelist trusted origins.',
                other: '', param: 'Access-Control-Allow-Origin', attack: '',
                evidence: 'Access-Control-Allow-Origin: * | Access-Control-Allow-Credentials: true',
                url: finalUrl, reference: 'https://portswigger.net/web-security/cors',
                cweid: '942', wascid: '14',
            });
        }
        else if (corsOrigin && corsOrigin !== '*') {
            alerts.push({
                id: makeId(), pluginId: '10098',
                alert: 'CORS Header Present — Verify Origin Whitelist',
                name: 'CORS Header Present — Verify Origin Whitelist',
                risk: 'Informational', confidence: 'Low',
                description: `${host} returns Access-Control-Allow-Origin: ${corsOrigin}. Verify this is intentional and does not reflect untrusted origins.`,
                solution: 'Explicitly whitelist only trusted origins; never reflect the incoming Origin header without validation.',
                other: '', param: 'Access-Control-Allow-Origin', attack: '',
                evidence: `Access-Control-Allow-Origin: ${corsOrigin}`,
                url: finalUrl, reference: 'https://portswigger.net/web-security/cors',
                cweid: '942', wascid: '14',
            });
        }
        // ── CHECK 2: Cookie Security ─────────────────────────────────────────
        for (const cookieStr of cookies) {
            const lc = cookieStr.toLowerCase();
            const cookieName = cookieStr.split('=')[0].trim();
            const isSession = /session|token|auth|jwt|sid|user|uid|access/i.test(cookieName);
            const hasHttpOnly = lc.includes('httponly');
            const hasSecure = /;\s*secure/i.test(cookieStr);
            const hasSameSite = lc.includes('samesite=');
            const sameSiteVal = (lc.match(/samesite=(\w+)/) || [])[1] || '';
            if (!hasHttpOnly && isSession) {
                alerts.push({
                    id: makeId(), pluginId: '10010',
                    alert: 'Cookie Without HttpOnly Flag',
                    name: 'Cookie Without HttpOnly Flag',
                    risk: 'Medium', confidence: 'High',
                    description: `The cookie "${cookieName}" on ${host} does not have the HttpOnly flag. JavaScript can read this cookie — exploitable via XSS.`,
                    solution: 'Set the HttpOnly flag on all session and authentication cookies.',
                    other: '', param: cookieName, attack: '', evidence: cookieStr.substring(0, 200),
                    url: finalUrl, reference: 'https://owasp.org/www-community/controls/SecureCookieAttribute',
                    cweid: '1004', wascid: '13',
                });
            }
            if (!hasSecure && (cleanUrl.startsWith('https://') || finalUrl.startsWith('https://'))) {
                alerts.push({
                    id: makeId(), pluginId: '10011',
                    alert: 'Cookie Without Secure Flag (HTTPS Site)',
                    name: 'Cookie Without Secure Flag (HTTPS Site)',
                    risk: 'Medium', confidence: 'High',
                    description: `Cookie "${cookieName}" on ${host} is set without the Secure flag on an HTTPS site. It could be sent over HTTP.`,
                    solution: 'Add the Secure flag to all cookies on HTTPS sites.',
                    other: '', param: cookieName, attack: '', evidence: cookieStr.substring(0, 200),
                    url: finalUrl, reference: 'https://owasp.org/www-community/controls/SecureCookieAttribute',
                    cweid: '614', wascid: '13',
                });
            }
            if (!hasSameSite) {
                alerts.push({
                    id: makeId(), pluginId: '10054',
                    alert: 'Cookie Missing SameSite Attribute',
                    name: 'Cookie Missing SameSite Attribute',
                    risk: 'Low', confidence: 'Medium',
                    description: `Cookie "${cookieName}" on ${host} does not have the SameSite attribute. Without it, the cookie is sent on cross-site requests, enabling CSRF.`,
                    solution: "Add SameSite=Lax or SameSite=Strict to all cookies.",
                    other: '', param: cookieName, attack: '', evidence: cookieStr.substring(0, 200),
                    url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies#samesite_attribute',
                    cweid: '352', wascid: '9',
                });
            }
            else if (sameSiteVal === 'none' && !hasSecure) {
                alerts.push({
                    id: makeId(), pluginId: '10054',
                    alert: 'Cookie SameSite=None Without Secure Flag',
                    name: 'Cookie SameSite=None Without Secure Flag',
                    risk: 'Medium', confidence: 'High',
                    description: `Cookie "${cookieName}" uses SameSite=None but lacks the Secure flag. Browsers will reject this cookie.`,
                    solution: "Cookies with SameSite=None must also have the Secure flag.",
                    other: '', param: cookieName, attack: '', evidence: cookieStr.substring(0, 200),
                    url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie/SameSite',
                    cweid: '614', wascid: '13',
                });
            }
        }
        // ── CHECK 3: HTML / DOM Analysis ─────────────────────────────────────
        // Forms without CSRF tokens
        $('form[method]').each((_i, el) => {
            const method = ($(el).attr('method') || '').toLowerCase();
            if (method !== 'post')
                return;
            const action = $(el).attr('action') || '';
            const hasToken = $('input[name*="csrf"]', el).length > 0 ||
                $('input[name*="token"]', el).length > 0 ||
                $('input[name*="_token"]', el).length > 0 ||
                $('input[name*="nonce"]', el).length > 0 ||
                $('meta[name="csrf-token"]').length > 0;
            if (!hasToken) {
                alerts.push({
                    id: makeId(), pluginId: '10202',
                    alert: 'POST Form Without Anti-CSRF Token',
                    name: 'POST Form Without Anti-CSRF Token',
                    risk: 'Medium', confidence: 'Medium',
                    description: `A POST form${action ? ` submitting to "${action}"` : ''} on ${host} does not include a visible CSRF token. State-changing requests without CSRF protection can be forged.`,
                    solution: "Add a unique server-validated CSRF token to every state-changing form. Use SameSite=Lax/Strict cookies as a secondary defence.",
                    other: '', param: 'form', attack: '', evidence: ($.html(el) || '').substring(0, 300),
                    url: finalUrl, reference: 'https://owasp.org/www-community/attacks/csrf',
                    cweid: '352', wascid: '9',
                });
            }
        });
        // Mixed content
        if (finalUrl.startsWith('https://')) {
            const mixedResources = [];
            $('img[src^="http://"], script[src^="http://"], link[href^="http://"], iframe[src^="http://"]').each((_i, el) => {
                const src = $(el).attr('src') || $(el).attr('href') || '';
                mixedResources.push(src);
            });
            if (mixedResources.length > 0) {
                alerts.push({
                    id: makeId(), pluginId: '10040',
                    alert: 'Mixed Content: HTTP Resources on HTTPS Page',
                    name: 'Mixed Content: HTTP Resources on HTTPS Page',
                    risk: 'Medium', confidence: 'High',
                    description: `The HTTPS page on ${host} loads ${mixedResources.length} resource(s) over insecure HTTP. Modern browsers block active mixed content.`,
                    solution: 'Serve all resources over HTTPS. Update all src/href to use https:// or protocol-relative URLs.',
                    other: '', param: 'src/href', attack: '', evidence: mixedResources.slice(0, 3).join('\n'),
                    url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/Security/Mixed_content',
                    cweid: '311', wascid: '4',
                });
            }
        }
        // Inline scripts
        const inlineScripts = $('script:not([src])').length;
        if (inlineScripts > 0) {
            alerts.push({
                id: makeId(), pluginId: '10109',
                alert: 'Inline JavaScript Detected',
                name: 'Inline JavaScript Detected',
                risk: 'Informational', confidence: 'High',
                description: `${host} uses ${inlineScripts} inline <script> block(s). Inline scripts cannot be governed by a nonce-based CSP and increase XSS risk surface.`,
                solution: 'Move inline scripts to external .js files and use a strict nonce-based CSP.',
                other: '', param: 'script', attack: '', evidence: `${inlineScripts} inline script tag(s) found`,
                url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP',
                cweid: '79', wascid: '8',
            });
        }
        // Password fields over HTTP
        if (!finalUrl.startsWith('https://')) {
            const passwordFields = $('input[type="password"]').length;
            if (passwordFields > 0) {
                alerts.push({
                    id: makeId(), pluginId: '10112',
                    alert: 'Password Field Transmitted Over HTTP',
                    name: 'Password Field Transmitted Over HTTP',
                    risk: 'High', confidence: 'High',
                    description: `${host} serves a page with password input field(s) over plain HTTP. Credentials can be intercepted in transit.`,
                    solution: 'Redirect all traffic to HTTPS and obtain a valid TLS certificate.',
                    other: '', param: 'input[type=password]', attack: '', evidence: `${passwordFields} password field(s) on HTTP page`,
                    url: finalUrl, reference: 'https://owasp.org/www-project-top-ten/',
                    cweid: '319', wascid: '4',
                });
            }
        }
        // Autocomplete on sensitive fields
        $('input[type="password"], input[name*="cc"], input[name*="card"], input[name*="cvv"], input[name*="ssn"]').each((_i, el) => {
            const autoComplete = ($(el).attr('autocomplete') || '').toLowerCase();
            if (autoComplete !== 'off' && autoComplete !== 'new-password' && autoComplete !== 'current-password') {
                const name = $(el).attr('name') || $(el).attr('type') || 'unknown';
                alerts.push({
                    id: makeId(), pluginId: '10113',
                    alert: 'Sensitive Field Missing autocomplete="off"',
                    name: 'Sensitive Field Missing autocomplete="off"',
                    risk: 'Informational', confidence: 'Medium',
                    description: `The sensitive input field "${name}" on ${host} does not disable autocomplete. Browsers may store and auto-fill sensitive data.`,
                    solution: 'Set autocomplete="off" or autocomplete="new-password" on sensitive form fields.',
                    other: '', param: name, attack: '', evidence: ($.html(el) || '').substring(0, 200),
                    url: finalUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/autocomplete',
                    cweid: '200', wascid: '13',
                });
            }
        });
        // target="_blank" without rel="noopener"
        const unsafeBlankLinks = [];
        $('a[target="_blank"]').each((_i, el) => {
            const rel = ($(el).attr('rel') || '').toLowerCase();
            const href = $(el).attr('href') || '';
            if (!rel.includes('noopener') && !rel.includes('noreferrer') && href.startsWith('http')) {
                unsafeBlankLinks.push(href);
            }
        });
        if (unsafeBlankLinks.length > 0) {
            alerts.push({
                id: makeId(), pluginId: '10115',
                alert: 'Reverse Tabnapping: target="_blank" Without rel="noopener"',
                name: 'Reverse Tabnapping: target="_blank" Without rel="noopener"',
                risk: 'Low', confidence: 'High',
                description: `${host} has ${unsafeBlankLinks.length} link(s) opening in a new tab without rel="noopener noreferrer". The opened page can redirect the opener via window.opener.`,
                solution: 'Add rel="noopener noreferrer" to all <a target="_blank"> links.',
                other: '', param: 'rel', attack: '', evidence: unsafeBlankLinks.slice(0, 3).join('\n'),
                url: finalUrl, reference: 'https://owasp.org/www-community/attacks/Reverse_Tabnapping',
                cweid: '1022', wascid: '15',
            });
        }
        // Sensitive HTML comments
        const suspiciousComments = [];
        const commentRegex = /<!--([\s\S]*?)-->/g;
        let match;
        while ((match = commentRegex.exec(html)) !== null) {
            const content = match[1].trim();
            if (/TODO|FIXME|HACK|password|secret|api.?key|token|internal|debug|admin|config/i.test(content) && content.length > 5) {
                suspiciousComments.push(content.substring(0, 150));
            }
        }
        if (suspiciousComments.length > 0) {
            alerts.push({
                id: makeId(), pluginId: '10027',
                alert: 'Sensitive Information in HTML Comments',
                name: 'Sensitive Information in HTML Comments',
                risk: 'Informational', confidence: 'High',
                description: `${host} contains ${suspiciousComments.length} HTML comment(s) with potentially sensitive content (TODOs, paths, credentials, or debug notes).`,
                solution: 'Remove all sensitive comments from production HTML.',
                other: '', param: '', attack: '', evidence: suspiciousComments[0],
                url: finalUrl, reference: 'https://owasp.org/www-project-web-security-testing-guide/',
                cweid: '200', wascid: '13',
            });
        }
        // ── CHECK 4: HTTPS enforcement ───────────────────────────────────────
        if (cleanUrl.startsWith('http://')) {
            try {
                const httpsUrl = cleanUrl.replace('http://', 'https://');
                const httpsResp = await axios.get(httpsUrl, {
                    timeout: 8000, maxRedirects: 0, validateStatus: (s) => s < 400,
                });
                if (httpsResp.status >= 200 && httpsResp.status < 400) {
                    const redirectResp = await axios.get(cleanUrl, {
                        timeout: 8000, maxRedirects: 0, validateStatus: () => true,
                    });
                    if (redirectResp.status < 300 || redirectResp.status >= 400) {
                        alerts.push({
                            id: makeId(), pluginId: '10017',
                            alert: 'HTTP Site Does Not Redirect to HTTPS',
                            name: 'HTTP Site Does Not Redirect to HTTPS',
                            risk: 'Medium', confidence: 'High',
                            description: `${host} has a working HTTPS endpoint but does not redirect HTTP requests to HTTPS. Users accessing HTTP receive content over an unencrypted connection.`,
                            solution: 'Configure a permanent (301) HTTP→HTTPS redirect at the web server or load balancer level, then add HSTS.',
                            other: '', param: '', attack: '', evidence: `HTTP ${redirectResp.status} from ${cleanUrl}`,
                            url: cleanUrl, reference: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Strict-Transport-Security',
                            cweid: '319', wascid: '4',
                        });
                    }
                }
            }
            catch {
                alerts.push({
                    id: makeId(), pluginId: '10017',
                    alert: 'Site Not Available Over HTTPS',
                    name: 'Site Not Available Over HTTPS',
                    risk: 'High', confidence: 'Medium',
                    description: `${host} does not appear to be available over HTTPS. All traffic is in plaintext.`,
                    solution: "Obtain a TLS certificate (free via Let's Encrypt) and enforce HTTPS.",
                    other: '', param: '', attack: '',
                    evidence: `No HTTPS response from ${cleanUrl.replace('http://', 'https://')}`,
                    url: cleanUrl, reference: 'https://letsencrypt.org',
                    cweid: '319', wascid: '4',
                });
            }
        }
        // ── CHECK 5: Sensitive file/path exposure ────────────────────────────
        const sensitiveProbes = [
            { path: '/.git/HEAD', name: 'Git Repository Exposed', risk: 'High', cweid: '538', desc: '.git/HEAD is publicly accessible — the full source code history may be downloadable.' },
            { path: '/.env', name: '.env File Exposed', risk: 'High', cweid: '538', desc: '.env file is publicly readable — may expose API keys, DB credentials, and secrets.' },
            { path: '/phpinfo.php', name: 'phpinfo() Page Exposed', risk: 'High', cweid: '200', desc: 'phpinfo() discloses PHP configuration, extensions, and server environment.' },
            { path: '/admin', name: 'Admin Path Accessible', risk: 'Medium', cweid: '284', desc: '/admin returned a non-404 response. Verify this is properly authenticated.' },
            { path: '/api', name: 'API Root Accessible', risk: 'Informational', cweid: '284', desc: '/api returned a non-404 response. Verify authentication and that no sensitive data is exposed.' },
            { path: '/robots.txt', name: 'robots.txt Present', risk: 'Informational', cweid: '200', desc: 'robots.txt exists. Review for sensitive path disclosures.' },
            { path: '/sitemap.xml', name: 'Sitemap Present', risk: 'Informational', cweid: '200', desc: 'sitemap.xml is present. Review for internal path enumeration.' },
            { path: '/.well-known/security.txt', name: 'security.txt Present', risk: 'Informational', cweid: '200', desc: 'security.txt is present — good practice for responsible disclosure.' },
        ];
        const probeResults = await Promise.allSettled(sensitiveProbes.map(async (probe) => {
            const probeUrl = `${origin}${probe.path}`;
            const resp = await axios.get(probeUrl, {
                timeout: 6000, maxRedirects: 2, validateStatus: () => true,
                headers: { 'User-Agent': 'ZAPScanner/2.0 (SecurityAudit)' },
            });
            return { probe, status: resp.status, snippet: typeof resp.data === 'string' ? resp.data.substring(0, 200) : '' };
        }));
        for (const result of probeResults) {
            if (result.status !== 'fulfilled')
                continue;
            const { probe, status, snippet } = result.value;
            if (['High'].includes(probe.risk) && status !== 404 && status !== 403 && status !== 401) {
                alerts.push({
                    id: makeId(), pluginId: '10045',
                    alert: probe.name, name: probe.name,
                    risk: probe.risk, confidence: 'High',
                    description: `${probe.desc} Found at ${origin}${probe.path} (HTTP ${status}).`,
                    solution: `Restrict access to ${probe.path} at the web server level (return 403 or 404). Never deploy sensitive files to the web root.`,
                    other: '', param: '', attack: '', evidence: `HTTP ${status}: ${snippet}`,
                    url: `${origin}${probe.path}`, reference: 'https://owasp.org/www-project-web-security-testing-guide/',
                    cweid: probe.cweid, wascid: '13',
                });
            }
            if (probe.risk === 'Medium' && ['/admin'].includes(probe.path) && status === 200) {
                alerts.push({
                    id: makeId(), pluginId: '10045',
                    alert: probe.name, name: probe.name,
                    risk: probe.risk, confidence: 'Medium',
                    description: `${probe.desc}`,
                    solution: 'Ensure authentication and authorisation are enforced on this endpoint.',
                    other: '', param: '', attack: '', evidence: `HTTP ${status} from ${origin}${probe.path}`,
                    url: `${origin}${probe.path}`, reference: 'https://owasp.org/www-project-web-security-testing-guide/',
                    cweid: probe.cweid, wascid: '13',
                });
            }
            if (probe.risk === 'Informational' && status === 200) {
                alerts.push({
                    id: makeId(), pluginId: '10045',
                    alert: probe.name, name: probe.name,
                    risk: 'Informational', confidence: 'High',
                    description: `${probe.desc}`,
                    solution: `Review the contents of ${probe.path} to ensure it does not disclose sensitive paths or configuration.`,
                    other: '', param: '', attack: '', evidence: `HTTP ${status}: ${snippet.substring(0, 100)}`,
                    url: `${origin}${probe.path}`, reference: 'https://owasp.org/www-project-web-security-testing-guide/',
                    cweid: probe.cweid, wascid: '13',
                });
            }
        }
        return alerts;
    }
}
export const zapService = new ZapService();
