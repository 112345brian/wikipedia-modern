// An invented site, so core tests prove the algorithms and not Wikipedia's wording.
import type { SiteProfile } from '../../src/core/siteProfile';

export const acme: SiteProfile = {
    notes: {
        groupAttribute: 'data-set',
        groups: /^(asides)$/i,
        marker: /^(\*+|aside ?\d+)$/i,
        prefix: /^aside ?/i
    },
    sourceCopySkipSelector: '.back',
    backMatter: {
        strong: /^(endnotes|sources_list|more_links)$/i,
        weak: /^(extras|goodies)$/i
    },
    banner: {
        text: /pledge today|remind me|fund us/i,
        organisation: /acme society|pledge\.acme\.test/i,
        callToActionLabel: /^\s*pledge today\b/i,
        callToActionHref: 'pledge.acme.test',
        maxTextLength: 200
    },
    bibliography: {
        skip: /^(also|related)$/i,
        works: /^(readings)$/i,
        externalLinks: /^(links)$/i
    },
    archiveHosts: /(^|\.)(vault\.test)$/,
    identifierLinks: [
        [/(^|\.)ids\.test$/, 'id'],
        [/(^|\.)papers\.test$/, 'Papers'],
        [/(^|\.)vault\.test$/, 'archive']
    ],
    bibliographySkipSelector: 'table'
};
