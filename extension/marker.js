// Handshake: tell on-wiki scripts that the extension is already supplying the CSS.
// An attribute on <html> because <body> does not exist yet at document_start.
// Deliberately NOT the same flag as the on-wiki JS guard (data-wikipedia-modern-js).
// Skipped under ?safemode=1 so safe mode still shows the unstyled page.
if (!/[?&]safemode=1\b/.test(location.search)) {
    document.documentElement.dataset.wikipediaModernExt = '0.0.1';
}
