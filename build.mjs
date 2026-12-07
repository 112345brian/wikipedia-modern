// Bundles src/main.ts into ONE self-contained script you paste into User:YourName/common.js.
import { build } from 'esbuild';

await build({
    entryPoints: ['src/main.ts'],
    bundle: true,
    format: 'iife',
    target: 'es2017',
    outfile: process.env.WM_OUT || 'dist/wikipedia-modern.js',
    legalComments: 'none',
    logLevel: 'info'
});
