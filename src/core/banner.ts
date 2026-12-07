// Recognising a fundraising banner from its text, against a site-supplied signature. No DOM.
import type { BannerSignature } from './siteProfile';

// Generic HTML: ancestors we never climb past or remove.
const ROOT_STOP = /^(html|body|main|header|footer)$/i;

export function bannerTextMatches(text: string, hasActionLink: boolean, sig: BannerSignature): boolean {
    if (text.length > sig.maxTextLength) {
        return false;
    }
    if (!sig.text.test(text)) {
        return false;
    }
    return sig.organisation.test(text) || hasActionLink;
}

/** A link or button that is the banner's own call to action. */
export function isCallToAction(text: string, href: string, sig: BannerSignature): boolean {
    return sig.callToActionLabel.test(text) || href.includes(sig.callToActionHref);
}

export function isRootStopTag(tagName: string): boolean {
    return ROOT_STOP.test(tagName);
}
