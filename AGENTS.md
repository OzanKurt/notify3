# AGENTS.md

Guide for coding agents and contributors working on this repository.

Users of the library want [skills/notify3/SKILL.md](skills/notify3/SKILL.md) instead.

## What this is

`@ozankurt/notify3`: toasts and modal dialogs with zero runtime dependencies and zero third-party requests, replacing toastr and SweetAlert2, plus `ozankurt/laravel-notify3` in its own repository (`OzanKurt/laravel-notify3`, checked out next to this one as `../laravel-notify3`). Sibling of `@ozankurt/tel3`, `@ozankurt/mask3` and `@ozankurt/date3`; date3 is the reference for structure and tooling.

## Hard rules

- **Zero runtime dependencies** in the published package; nothing loads from a CDN or calls an external service. Icons are inline SVG in `src/icons.ts`.
- Messages are text. HTML only through the explicit `html` options (and custom SVG `icon` markup), documented as trusted input.
- Every DOM listener is registered through `on()` (`src/shared.ts`) and kept in the owner's `cleanups`, which run when the toast or dialog closes. Window listeners for blur pausing exist only while a toast is visible.
- Toasts never move focus. Dialogs always trap it and return it to the opener.
- CSS classes `notify3__*`, custom properties `--n3-*` fed by `--notify3-*` overrides, then host `--color-*` tokens.
- UI strings in all five locales: en, tr, de, fr, es (`src/i18n/index.ts`).
- **PHP namespace is `OzanKurt\Notify3`** (capital K).
- Size: the core global build is about 7.5 KB gzip, each compat build at most 2 KB gzip (`scripts/size.mjs` fails over it).
- Code comments and Git content in English. No AI attribution in commits. Imperative commit subjects under 72 characters. No em-dash or en-dash characters.

## Map

| Path | What |
|---|---|
| `src/index.ts` | public entry: the `notify3` object, `listen()` for `notify3` window events |
| `src/toast.ts` | toasts: regions per position, queue, dedupe by id, timers and pausing, live-region announcements, swipe |
| `src/dialog.ts` | dialogs: stack, inert background, scroll lock, focus trap, inputs, validate and preConfirm, Bootstrap modal host |
| `src/icons.ts` | the built-in SVG icons |
| `src/shared.ts` | global config, locale and strings, `el`, `on`, reduced-motion aware `afterMotion` |
| `src/compat/` | `Swal` and `toastr` on top of the core |
| `src/frameworks/` | jQuery, Vue, Alpine adapters |
| `src/global*.ts` | script-tag builds; the compat ones read the core from `window.notify3` (see `tsup.config.ts`) |
| `src/notify3.css`, `src/themes/` | styles |
| `scripts/` | asset copy to laravel-notify3, size report, README screenshots |
| `examples/` | manual check pages (`index.html` every feature, `bootstrap4.html`, `showcase.html` for screenshots) |

## Conventions

- New options: `ToastOptions` or `DialogOptions` (`src/types.ts`) with a one-line doc, the default where the option is read, the README options table, and the compat mapping if SweetAlert2 or toastr has an equivalent.
- An option left `undefined` falls through to the configured and built-in defaults (compat layers rely on it).
- Tests: behaviour tests in `tests/*.spec.ts`. jsdom has no `matchMedia`, which counts as reduced motion, so toasts and dialogs leave the DOM at once; `tests/helpers.ts` stubs `document.hasFocus()`.

## Commands

```bash
npm test                 # vitest (jsdom)
npx tsc --noEmit -p .    # typecheck
npm run build            # tsup, assets, size report; refreshes ../laravel-notify3/resources/dist when that checkout exists
npm run screenshots      # build first; served by Laragon (SCREENSHOT_BASE, default http://notify3.localhost)
cd ../laravel-notify3 && php.exe vendor/bin/pest
```

Browser checks: run `npm run build`, then `http://notify3.localhost/examples/` (Laragon vhost, docroot is the repo root); do not start an ad-hoc dev server. On Windows run PHP as `php.exe` from Git Bash.
