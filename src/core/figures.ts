// Which pictures are main content: they break the text instead of hanging in the margin.
// Sizes are the ones the article asks for, so an editor's enlargement is the signal.

export interface Picture {
    width: number;
    height: number;
    /** Centred or unaligned by the editor: already placed in the run of the text. */
    inFlow: boolean;
}

const LARGE = 420;
const WIDE = 350;
const WIDE_RATIO = 2;
const PLACED = 300;

export function isMajorPicture({ width, height, inFlow }: Picture): boolean {
    if (!(width > 0 && height > 0)) {
        return false;
    }

    return width >= LARGE || (width >= WIDE && width / height >= WIDE_RATIO) || (inFlow && width >= PLACED);
}

/** The same thumbnail at 960px (one of Wikimedia's served sizes), or null to leave it alone. */
export function largerThumb(src: string, fileWidth: number): string | null {
    const m = /\/(\d+)px-[^/]+$/.exec(src);
    const vector = /\.svg\//i.test(src);

    if (!m || Number(m[1]) >= 960 || !(vector || fileWidth > 960)) {
        return null;
    }

    return src.slice(0, m.index) + src.slice(m.index).replace(/^\/\d+px-/, '/960px-');
}
