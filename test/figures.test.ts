import { describe, expect, it } from 'vitest';
import { isMajorPicture, largerThumb } from '../src/core/figures';

const pic = (width: number, height: number, inFlow = false) => isMajorPicture({ width, height, inFlow });

describe('isMajorPicture', () => {
    it('leaves default and slightly enlarged thumbnails in the margin', () => {
        expect(pic(250, 180)).toBe(false);
        expect(pic(250, 110)).toBe(false);
        expect(pic(380, 380)).toBe(false);
    });
    it('takes large, enlarged-wide and editor-placed pictures', () => {
        expect(pic(450, 312)).toBe(true);
        expect(pic(380, 136)).toBe(true);
        expect(pic(300, 250, true)).toBe(true);
        expect(pic(200, 60, true)).toBe(false);
    });
    it('ignores a picture without a size', () => {
        expect(pic(0, 0)).toBe(false);
        expect(pic(500, 0)).toBe(false);
        expect(pic(NaN, NaN)).toBe(false);
    });
});

describe('largerThumb', () => {
    const jpg = '//upload.example/thumb/a/ab/Name.jpg/500px-Name.jpg?utm=1';

    it('asks for 960px when the file has it', () => {
        expect(largerThumb(jpg, 3000)).toBe('//upload.example/thumb/a/ab/Name.jpg/960px-Name.jpg?utm=1');
        expect(largerThumb('//u/thumb/x/Map.svg/500px-Map.svg.png', 512)).toContain('/960px-Map.svg.png');
    });
    it('leaves small files, originals and big thumbnails alone', () => {
        expect(largerThumb(jpg, 850)).toBeNull();
        expect(largerThumb('//u/a/ab/Name.jpg', 3000)).toBeNull();
        expect(largerThumb('//u/thumb/Name.jpg/1280px-Name.jpg', 3000)).toBeNull();
        expect(largerThumb('', 0)).toBeNull();
    });
});
