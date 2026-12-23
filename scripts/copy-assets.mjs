// Types the CSS import and ships the CSS and script-tag builds into a sibling laravel-notify3 checkout (when present) so it works from Git.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

writeFileSync('dist/css.d.ts', 'export {};\n');
const list = (dir, re) => (existsSync(dir) ? readdirSync(dir).filter((f) => re.test(f)).map((f) => `${dir}/${f}`) : []);
const files = [...['src/notify3.css', 'dist/notify3.global.js'].filter((f) => existsSync(f)), ...list('src/themes', /\.css$/), ...list('dist', /^notify3\.compat\..*\.js$/)];
const laravel = process.env.NOTIFY3_LARAVEL ?? '../laravel-notify3';
if (existsSync(`${laravel}/composer.json`)) {
    mkdirSync(`${laravel}/resources/dist`, { recursive: true });
    // The maps are not shipped (the asset route serves no .map), so the Laravel copies drop the reference to them.
    for (const f of files) writeFileSync(`${laravel}/resources/dist/${f.split('/').pop()}`, readFileSync(f, 'utf8').replace(/\n?\/\/# sourceMappingURL=\S+\s*$/, '\n'));
    console.log(`assets: ok, copied ${files.length} to ${laravel}/resources/dist`);
} else console.log(`assets: ok (no ${laravel} checkout, Laravel dist not refreshed)`);
