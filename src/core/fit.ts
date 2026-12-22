// Anything wider than the room it has is shrunk to it: the page never scrolls sideways.

/** The factor that makes `natural` fit `room`; 1 when it already does, or nothing was measured. */
export function fitScale(room: number, natural: number): number {
    if (!(room > 0 && natural > 0) || natural <= room + 1) {
        return 1;
    }

    // rounded down, so the result is never a hair too wide
    return Math.floor((room / natural) * 1000) / 1000;
}
