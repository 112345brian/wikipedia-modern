// DOI enrichment, orchestrated against injected ports: a cache that survives page loads,
// a queue of at most four requests started a little apart, retries for throttling, and a
// "stop asking" switch for offline/blocked. No DOM, no fetch here — adapters supply those.
import {
    DOI_CACHE_KEY,
    doiCacheEntry,
    doiRetryDelay,
    loadDoiCache,
    nextDoiStart,
    type DoiCache,
    type DoiRecord
} from '../core/doi';

export interface DoiFetchOutcome {
    rec: DoiRecord | null;
    missing: boolean; // the service has no record: remember that (for a day)
    retry?: boolean; // throttled / server hiccup: try again later
    off?: boolean; // offline or blocked: stop asking on this page
}

export interface DoiPorts<T> {
    now(): number;
    setTimer(fn: () => void, ms: number): void;
    fetchDoi(doi: string): Promise<DoiFetchOutcome>;
    readCache(): string | null; // raw localStorage value of wm-doi-cache
    writeCache(raw: string): void;
    apply(target: T, rec: DoiRecord): void;
}

export interface DoiService<T> {
    isCached(doi: string): boolean;
    want(target: T, doi: string): void;
}

export const DOI_CACHE_STORAGE_KEY = DOI_CACHE_KEY;

export function createDoiService<T>(ports: DoiPorts<T>): DoiService<T> {
    let store: DoiCache | null = null;
    const waiting: Record<string, T[]> = {};
    const queue: string[] = [];
    const tries: Record<string, number> = {};
    let active = 0;
    let off = false;
    let lastStart = 0;

    function load(): DoiCache {
        return (store = store || loadDoiCache(ports.readCache(), ports.now()));
    }

    function remember(doi: string, rec: DoiRecord | null): void {
        load()[doi] = doiCacheEntry(rec, ports.now());
        ports.writeCache(JSON.stringify(store));
    }

    function finish(doi: string, outcome: DoiFetchOutcome): void {
        active--;

        if (outcome.off) {
            off = true;
        }

        const delay = outcome.retry ? doiRetryDelay(tries[doi] ?? 0) : null;

        if (outcome.retry && delay !== null) {
            // rate limited or a server hiccup: once more, later
            ports.setTimer(() => {
                queue.push(doi);
                pump();
            }, delay);
            pump();
            return;
        }

        if (outcome.rec || outcome.missing) {
            remember(doi, outcome.rec);
        }

        (waiting[doi] || []).forEach((target) => {
            if (outcome.rec) {
                ports.apply(target, outcome.rec);
            }
        });
        delete waiting[doi];
        pump();
    }

    function pump(): void {
        const next = nextDoiStart({ active, queued: queue.length, off, lastStart }, ports.now());

        if (next === 'idle') {
            return;
        }

        if (next !== 'start') {
            ports.setTimer(pump, next.waitMs);
            return;
        }

        const doi = queue.shift() as string;

        active++;
        lastStart = ports.now();
        tries[doi] = (tries[doi] || 0) + 1;

        ports.fetchDoi(doi).then(
            (outcome) => finish(doi, outcome),
            () => finish(doi, { rec: null, missing: false, off: true })
        );
        pump();
    }

    return {
        isCached: (doi) => !!load()[doi],
        want(target, doi) {
            const hit = load()[doi];

            if (hit) {
                if (hit.v) {
                    ports.apply(target, hit.v);
                }

                return;
            }

            if (off) {
                return;
            }

            const list = waiting[doi];

            if (list) {
                list.push(target);
                return;
            }

            waiting[doi] = [target];
            queue.push(doi);
            pump();
        }
    };
}
