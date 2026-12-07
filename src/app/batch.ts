// Work through a queue a few items at a time, handing the rest to an idle scheduler.

export function runBatched<T>(queue: T[], size: number, process: (item: T) => void, whenIdle: (fn: () => void) => void): void {
    function step(): void {
        let n = 0;

        while (queue.length && n < size) {
            const item = queue.shift() as T;

            try {
                process(item);
            } catch {
                // an odd item stays as plain text
            }
            n++;
        }

        if (queue.length) {
            whenIdle(step);
        }
    }

    if (queue.length) {
        // the first screenful straight away, the rest when idle
        step();
    }
}
