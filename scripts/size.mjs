// Gzip sizes of the script-tag builds, the CSS and the adapter entries (without the shared chunks they import); run before and after core changes.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const dist = existsSync('dist') ? readdirSync('dist') : [];
// Compat layers must stay small, or the core would be better off without the split; a build over it fails.
const LIMIT = 2048;
const over = [];
const row = (name, file) => {
    const size = gzipSync(readFileSync(file)).length;
    console.log(name.padEnd(32), (size / 1024).toFixed(1) + ' KB', `(${size} B)`);
    return size;
};
for (const f of dist.filter((f) => /^notify3\.(global|compat\..*)\.js$/.test(f))) {
    const size = row(f, `dist/${f}`);
    if (f.startsWith('notify3.compat.') && size > LIMIT) over.push(`${f} ${size} B`);
}
row('notify3.css', 'src/notify3.css');
for (const f of ['vue', 'alpine', 'jquery']) {
    const file = `dist/frameworks/${f}.js`;
    if (existsSync(file)) row(`frameworks/${f}.js`, file);
}
if (over.length) {
    console.error(`size: over ${LIMIT} B gzip: ${over.join(', ')}`);
    process.exit(1);
}
