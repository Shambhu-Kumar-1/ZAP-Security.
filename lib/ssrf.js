import { URL } from 'url';
import net from 'net';
/**
 * Validates a target URL to ensure it is safe to scan and does not target internal subnets (SSRF protection).
 */
export function validateScanTargetUrl(inputUrl) {
    try {
        let rawUrl = inputUrl.trim();
        if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
            rawUrl = 'https://' + rawUrl;
        }
        const parsed = new URL(rawUrl);
        const hostname = parsed.hostname.toLowerCase();
        // Check for localhost / loopback aliases
        if (hostname === 'localhost' ||
            hostname === '127.0.0.1' ||
            hostname === '::1' ||
            hostname === '0.0.0.0' ||
            hostname.endsWith('.localhost') ||
            hostname.endsWith('.local')) {
            return { valid: false, reason: 'Scanning local loopback addresses (localhost/127.0.0.1) is blocked for security.' };
        }
        // If hostname is an IP address, check for private/reserved IP ranges
        if (net.isIP(hostname)) {
            if (isPrivateOrReservedIP(hostname)) {
                return { valid: false, reason: `Scanning private network IP addresses (${hostname}) is blocked.` };
            }
        }
        return { valid: true, normalizedUrl: parsed.toString() };
    }
    catch (err) {
        return { valid: false, reason: 'Invalid URL format provided.' };
    }
}
/**
 * Checks if an IP is in private RFC1918, RFC3927, or cloud metadata ranges.
 */
function isPrivateOrReservedIP(ipStr) {
    if (net.isIPv4(ipStr)) {
        const parts = ipStr.split('.').map(Number);
        // 10.0.0.0/8
        if (parts[0] === 10)
            return true;
        // 172.16.0.0/12
        if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
            return true;
        // 192.168.0.0/16
        if (parts[0] === 192 && parts[1] === 168)
            return true;
        // 127.0.0.0/8
        if (parts[0] === 127)
            return true;
        // 169.254.0.0/16 (Link-local / Cloud metadata)
        if (parts[0] === 169 && parts[1] === 254)
            return true;
        // 0.0.0.0/8
        if (parts[0] === 0)
            return true;
    }
    return false;
}
