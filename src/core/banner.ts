// Recognising the fundraising banner by what it says. No DOM.

export const BANNER_TEXT_RE = /donate now|maybe later|already donated|give \$[\d.,]+|contribute now/i;
export const BANNER_ORG_RE = /wikimedia foundation|donate\.wikimedia\.org|\bwikipedia\b.*\b(donat|reader|attempts to reach)/i;
export const BANNER_ROOT_STOP = /^(html|body|main|header|footer)$/i;
export const BANNER_MAX_TEXT = 4000;

export function bannerTextMatches(text: string, hasDonateLink: boolean): boolean {
    if (text.length > BANNER_MAX_TEXT) {
        return false;
    }
    if (!BANNER_TEXT_RE.test(text)) {
        return false;
    }
    return BANNER_ORG_RE.test(text) || hasDonateLink;
}

/** A link or button that is the banner's own call to action. */
export function isDonateControl(text: string, href: string): boolean {
    return /^\s*donate now\b/i.test(text) || href.includes('donate.wikimedia.org');
}

export function isRootStopTag(tagName: string): boolean {
    return BANNER_ROOT_STOP.test(tagName);
}
