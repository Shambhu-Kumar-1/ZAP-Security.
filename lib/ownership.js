import axios from 'axios';
import * as cheerio from 'cheerio';
/**
 * Fetches the HTML of the target website and verifies:
 *  1. The presence of <meta name="zap-site-verification" content="TOKEN">
 *  2. Optionally <meta name="owner-email" content="..."> matching the logged-in user's email
 */
export async function verifyDomainOwnership(siteUrl, expectedToken, loggedInEmail) {
    let html;
    try {
        const response = await axios.get(siteUrl, {
            timeout: 15000,
            maxRedirects: 5,
            headers: {
                'User-Agent': 'ZAP-Site-Verifier/1.0 (ownership-check)',
                Accept: 'text/html',
            },
            // Only read first 512KB – we only need the <head>
            maxContentLength: 512 * 1024,
            responseType: 'text',
            // Accept any 2xx/3xx so we get HTML even for custom status pages
            validateStatus: (s) => s < 400,
        });
        html = response.data;
    }
    catch (err) {
        return {
            tokenFound: false,
            emailFound: null,
            emailMatches: null,
            verified: false,
            reason: `Could not fetch website: ${err?.message || 'Network error'}`,
        };
    }
    const $ = cheerio.load(html);
    // 1. Look for verification token
    const tokenMeta = $('meta[name="zap-site-verification"]').attr('content')?.trim();
    const tokenFound = tokenMeta === expectedToken;
    if (!tokenFound) {
        return {
            tokenFound: false,
            emailFound: null,
            emailMatches: null,
            verified: false,
            reason: 'Verification token not found on the website. Make sure the meta tag is in the <head> of your homepage.',
        };
    }
    // 2. Look for owner email meta tag (optional but preferred)
    const ownerEmail = $('meta[name="owner-email"]').attr('content')?.trim().toLowerCase() ?? null;
    let emailMatches = null;
    if (ownerEmail !== null) {
        emailMatches = ownerEmail === loggedInEmail.toLowerCase().trim();
        if (!emailMatches) {
            return {
                tokenFound: true,
                emailFound: ownerEmail,
                emailMatches: false,
                verified: false,
                reason: `Owner email on site (${ownerEmail}) does not match your account email (${loggedInEmail}). Update the meta tag or use the correct account.`,
            };
        }
    }
    return {
        tokenFound: true,
        emailFound: ownerEmail,
        emailMatches,
        verified: true,
    };
}
