import { describe, expect, it } from 'vitest';
import { fitScale } from '../src/core/fit';

describe('fitScale', () => {
    it('leaves what fits alone', () => {
        expect(fitScale(672, 400)).toBe(1);
        expect(fitScale(672, 673)).toBe(1);
    });
    it('shrinks what does not, never past the room', () => {
        const k = fitScale(672, 1732);

        expect(k * 1732).toBeLessThanOrEqual(672);
        expect(k * 1732).toBeGreaterThan(669);
    });
    it('ignores unmeasured boxes', () => {
        expect(fitScale(0, 500)).toBe(1);
        expect(fitScale(672, 0)).toBe(1);
        expect(fitScale(NaN, 900)).toBe(1);
    });
});
