import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const background = readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
const tabId = 1;

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => { resolve = done; });

    return { promise, resolve };
}

function mockBrowser() {
    type Message = { type: string; tabId: number };
    type Listener = (message: Message) => Promise<unknown>;

    let receive!: Listener;
    let update!: (id: number, info: { status: string }) => void;
    const staleResponse = deferred<{ status: number }>();
    const staleCollection = deferred<Array<{ id: number; url: string; text: string }>>();
    const probe = vi.fn((url: string) => url.endsWith('/old') ? staleResponse.promise : Promise.resolve({ status: 200 }));
    const collect = vi.fn();
    const publish = vi.fn(async () => {});
    const sendStatus = vi.fn(async (_id: number, _msg: Message) => {});

    runInNewContext(background, {
        AbortController, clearTimeout, setTimeout, fetch: probe,
        browser: {
            runtime: {
                onMessage: { addListener: (fn: Listener) => { receive = fn; } },
                sendMessage: publish
            },
            storage: { local: { get: async () => ({}), set: async () => {} } },
            tabs: {
                onUpdated: { addListener: (fn: typeof update) => { update = fn; } },
                onRemoved: { addListener: () => {} },
                sendMessage: (id: number, msg: Message) => msg.type === 'wm-collect' ? collect() : sendStatus(id, msg)
            }
        }
    });

    return {
        collect, probe, publish, sendStatus, staleResponse, staleCollection,
        start: () => receive({ type: 'wm-check', tabId }),
        state: () => receive({ type: 'wm-get-state', tabId }),
        navigate: () => update(tabId, { status: 'loading' })
    };
}

const oldCitations = [{ id: 0, url: 'https://example.invalid/old', text: 'Old citation' }];
const newCitations = [{ id: 0, url: 'https://example.invalid/new', text: 'New citation' }];

describe('Firefox citation scan lifetime', () => {
    it('drops a collection that finishes after the tab starts navigating', async () => {
        const browser = mockBrowser();
        browser.collect.mockReturnValueOnce(browser.staleCollection.promise);
        await browser.start();
        browser.navigate();

        const published = browser.publish.mock.calls.length;
        browser.staleCollection.resolve(oldCitations);

        expect(await browser.state()).toBeNull();
        expect(browser.publish).toHaveBeenCalledTimes(published);
        expect(browser.probe).not.toHaveBeenCalled();
    });

    it('keeps the new page results when a probe from before navigation finishes last', async () => {
        const browser = mockBrowser();
        browser.collect.mockResolvedValueOnce(oldCitations).mockResolvedValueOnce(newCitations);
        await browser.start();
        await vi.waitFor(() => expect(browser.probe).toHaveBeenCalledTimes(1));
        browser.navigate();
        await browser.start();

        await vi.waitFor(async () => expect(await browser.state()).toMatchObject({
            running: false, items: [{ text: 'New citation', status: 'ok' }]
        }));
        const published = browser.publish.mock.calls.length;
        browser.staleResponse.resolve({ status: 200 });
        // Allow the completed request and cache write to settle before checking for late updates.
        await new Promise<void>((done) => { setTimeout(done, 0); });

        expect(await browser.state()).toMatchObject({ items: [{ text: 'New citation', status: 'ok' }] });
        expect(browser.publish).toHaveBeenCalledTimes(published);
        expect(browser.sendStatus).toHaveBeenCalledTimes(1);
    });
});
