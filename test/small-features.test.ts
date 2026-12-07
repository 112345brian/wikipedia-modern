import { describe, expect, it } from 'vitest';
import { runBatched } from '../src/app/batch';
import { runKeyAction } from '../src/app/keyboard';
import { noOutlineControls, type OutlineControls } from '../src/app/outlineControls';
import { bannerTextMatches, isDonateControl, isRootStopTag } from '../src/core/banner';
import {
    archiveDateFromText, classifySection, dropTrailingCloser, hasMoreClosersThanOpeners, headingLevel, hostOf,
    isArchiveHost, isCitationFiller, trimLeadingPunctuation, trimTrailingPunctuation
} from '../src/core/bibliography';
import { copyButtonAriaLabel, normalizeHeadingLabel, sectionUrl } from '../src/core/headings';
import { tagKind, tagLabel } from '../src/core/inlineTags';
import { type KeyEventData, keyToAction } from '../src/core/keys';

const ev = (o: Partial<KeyEventData>): KeyEventData => ({
    key: '', shiftKey: false, metaKey: false, ctrlKey: false, altKey: false,
    defaultPrevented: false, targetEditable: false, targetInWidget: false, ...o
});

describe('headings', () => {
    it('normalises labels', () => {
        expect(normalizeHeadingLabel('  Early \n  life ')).toBe('Early life');
        expect(normalizeHeadingLabel(null)).toBe('');
    });
    it('aria label and url', () => {
        expect(copyButtonAriaLabel('Early life')).toBe('Copy link to section: Early life');
        expect(copyButtonAriaLabel('')).toBe('Copy section link');
        expect(sectionUrl('https://en.wikipedia.org', '/wiki/A', 'Early life&x')).toBe('https://en.wikipedia.org/wiki/A#Early%20life%26x');
    });
});

describe('bibliography rules', () => {
    it('classifies sections', () => {
        expect(classifySection('Further_reading')).toEqual({ skip: false, strict: true, ext: false });
        expect(classifySection('External_links')).toEqual({ skip: false, strict: false, ext: true });
        expect(classifySection('See_also').skip).toBe(true);
        expect(classifySection('Related_pages').skip).toBe(true);
        expect(classifySection('Notes')).toEqual({ skip: false, strict: false, ext: false });
    });
    it('heading level', () => {
        expect(headingLevel('mw-heading mw-heading3', 'DIV')).toBe(3);
        expect(headingLevel('', 'H4')).toBe(4);
        expect(headingLevel('', 'P')).toBe(0);
    });
    it('hosts', () => {
        expect(hostOf('https://www.example.com/x')).toBe('example.com');
        expect(hostOf('not a url')).toBe('');
        expect(isArchiveHost('web.archive.org')).toBe(true);
        expect(isArchiveHost('archive.org')).toBe(true);
        expect(isArchiveHost('notarchive.org')).toBe(false);
        expect(isArchiveHost('')).toBe(false);
    });
    it('citation filler and archive dates', () => {
        expect(isCitationFiller(' . ; ')).toBe(true);
        expect(isCitationFiller('and also')).toBe(false);
        expect(archiveDateFromText(' 3 May 2020 at the ')).toBe('3 May 2020');
        expect(archiveDateFromText('at the')).toBe(null);
    });
    it('edge trimming', () => {
        expect(trimLeadingPunctuation(' – (a')).toBe('a');
        expect(trimTrailingPunctuation('a) ,.')).toBe('a');
        expect(hasMoreClosersThanOpeners('a)')).toBe(true);
        expect(hasMoreClosersThanOpeners('(a)')).toBe(false);
        expect(dropTrailingCloser('a) ')).toBe('a');
    });
});

describe('tagKind', () => {
    it('buckets in legacy priority order', () => {
        expect(tagKind('dubious – discuss')).toBe('warn');
        expect(tagKind('page needed')).toBe('page');
        expect(tagKind('citation needed')).toBe('cite');
        expect(tagKind('clarification needed')).toBe('other');
        // "better source needed" has "source" only; "page" wins over "citation"
        expect(tagKind('page needed citation')).toBe('page');
    });
    it('label strips brackets', () => {
        expect(tagLabel('[ citation  needed ]')).toBe('citation needed');
        expect(tagLabel('[]')).toBe('');
    });
});

describe('banner text', () => {
    it('needs call-to-action text and an org or donate link', () => {
        expect(bannerTextMatches('Please donate now to Wikimedia Foundation', false)).toBe(true);
        expect(bannerTextMatches('Maybe later', false)).toBe(false);
        expect(bannerTextMatches('Maybe later', true)).toBe(true);
        expect(bannerTextMatches('Wikimedia Foundation', true)).toBe(false);
        expect(bannerTextMatches('donate now wikimedia foundation ' + 'x'.repeat(4000), true)).toBe(false);
        expect(bannerTextMatches('Wikipedia readers: give $3 and donate', false)).toBe(true);
    });
    it('donate controls and root stops', () => {
        expect(isDonateControl('  Donate now', '')).toBe(true);
        expect(isDonateControl('Help', 'https://donate.wikimedia.org/x')).toBe(true);
        expect(isDonateControl('Donate nowhere', '')).toBe(false);
        expect(isRootStopTag('BODY')).toBe(true);
        expect(isRootStopTag('DIV')).toBe(false);
    });
});

describe('keyToAction', () => {
    it('maps keys', () => {
        expect(keyToAction(ev({ key: '/' }))).toBe('search');
        expect(keyToAction(ev({ key: 't' }))).toBe('toggleOutline');
        expect(keyToAction(ev({ key: '[' }))).toBe('prevSection');
        expect(keyToAction(ev({ key: ']' }))).toBe('nextSection');
        expect(keyToAction(ev({ key: 'Home' }))).toBe('home');
        expect(keyToAction(ev({ key: '?', shiftKey: true }))).toBe('help');
        expect(keyToAction(ev({ key: 'x' }))).toBe(null);
    });
    it('ignores modified, handled and editable events', () => {
        for (const o of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }, { defaultPrevented: true }, { targetEditable: true }]) {
            expect(keyToAction(ev({ key: 't', ...o }))).toBe(null);
        }
        expect(keyToAction(ev({ key: 'Home', shiftKey: true }))).toBe(null);
    });
    it('widgets keep their keys except ?', () => {
        expect(keyToAction(ev({ key: 't', targetInWidget: true }))).toBe(null);
        expect(keyToAction(ev({ key: '?', targetInWidget: true }))).toBe('help');
    });
});

describe('runKeyAction', () => {
    const calls: string[] = [];
    const ui = { focusSearch: () => calls.push('search'), toggleHelp: () => calls.push('help') };
    const live: OutlineControls = {
        toggle: () => (calls.push('toggle'), true),
        step: (d) => (calls.push('step' + d), true),
        goHome: () => (calls.push('home'), true),
        hasSections: () => true
    };
    it('drives the outline and ui', () => {
        calls.length = 0;
        expect(runKeyAction('toggleOutline', live, ui)).toBe(true);
        expect(runKeyAction('prevSection', live, ui)).toBe(true);
        expect(runKeyAction('nextSection', live, ui)).toBe(true);
        expect(runKeyAction('home', live, ui)).toBe(true);
        expect(runKeyAction('search', live, ui)).toBe(true);
        expect(runKeyAction('help', live, ui)).toBe(true);
        expect(calls).toEqual(['toggle', 'step-1', 'step1', 'home', 'search', 'help']);
    });
    it('no-op outline leaves outline keys unhandled but not search/help', () => {
        expect(runKeyAction('toggleOutline', noOutlineControls, ui)).toBe(false);
        expect(runKeyAction('nextSection', noOutlineControls, ui)).toBe(false);
        expect(runKeyAction('home', noOutlineControls, ui)).toBe(false);
        expect(runKeyAction('search', noOutlineControls, ui)).toBe(true);
    });
});

describe('runBatched', () => {
    it('does one batch now, the rest when idle, and survives a throwing item', () => {
        const queue = [1, 2, 3, 4, 5];
        const seen: number[] = [];
        const idle: Array<() => void> = [];

        runBatched(queue, 2, (n) => {
            if (n === 2) throw new Error('odd');
            seen.push(n);
        }, (fn) => idle.push(fn));

        expect(seen).toEqual([1]);
        expect(idle).toHaveLength(1);
        idle.shift()!();
        idle.shift()!();
        expect(seen).toEqual([1, 3, 4, 5]);
        expect(idle).toHaveLength(0);
    });
    it('does nothing for an empty queue', () => {
        const idle: Array<() => void> = [];
        runBatched([], 2, () => { throw new Error('no'); }, (fn) => idle.push(fn));
        expect(idle).toHaveLength(0);
    });
});
