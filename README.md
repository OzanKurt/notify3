# notify3

Toasts and modal dialogs in one small library. Zero runtime dependencies, no icon font, no third-party requests: one script replaces toastr and SweetAlert2.

- **Toasts**: success, error, warning, info and loading; six positions; a progress bar that pauses on hover, on focus and while the window is in the background; actions; dedupe by `id`; a queue beyond `maxVisible`; swipe to dismiss; one toast that follows a promise from loading to success or error.
- **Dialogs**: `alert`, `confirm`, `prompt` (text, email, number, password, textarea, select, checkbox, radio) and `dialog` with confirm, deny and cancel; inline validation; async `preConfirm` with a loading button; destructive confirms; timers; stacked dialogs; works inside Bootstrap 4 and 5 modals.
- **Accessible**: toasts are announced through live regions (assertive for errors) and never take focus; dialogs are real modals with a focus trap, `inert` background, Escape, scroll lock without layout shift and focus returned to the opener. Reduced motion and forced colors are handled.
- **Drop-in compat** for `Swal.fire({...})` and `toastr.success(msg, title)` as separate small scripts, so the core does not pay for them.
- **Own icons**: inline SVG with one stroke style that draws itself in, coloured from tokens.
- **Every stack**: plain JS, script tag, jQuery, Vue, Alpine, Laravel and Livewire.
- **Agent friendly**: see [skills/notify3/SKILL.md](skills/notify3/SKILL.md).

![A stack of five toasts in the top right corner: Exporting CSV with a spinner, Project saved with a green check, New comment with a blue info icon, Storage almost full with an amber exclamation mark and Upload failed with a red cross, each with a title, a muted message, a close button and a coloured progress bar.](docs/images/toasts.png)

Every image in this README is captured from `examples/showcase.html` with `npm run screenshots`.

## Install

```bash
npm i @ozankurt/notify3
```

```js
import { notify3 } from '@ozankurt/notify3';
import '@ozankurt/notify3/css';
import '@ozankurt/notify3/themes/bootstrap5'; // optional: bootstrap4, bootstrap5

notify3.success('Profile saved');
if (await notify3.confirm({ title: 'Delete this project?', danger: true, confirmText: 'Delete' })) remove();
```

Without a bundler, serve `dist/notify3.global.js` and `src/notify3.css` from your own domain (no CDN). The script exposes `window.notify3`, installs `$.notify3` when jQuery is loaded before it, and shows a toast for every `notify3` event on `window`:

```html
<link rel="stylesheet" href="/vendor/notify3/notify3.css">
<script src="/vendor/notify3/notify3.global.js" defer></script>
<script>
    addEventListener('DOMContentLoaded', () => notify3.info('Welcome back'));
</script>
```

## Toasts

```js
const t = notify3.success('Saved', { title: 'Profile' });   // also error, warning, info, loading
notify3.toast({ type: 'info', title: 'Export', message: 'Ready', actions: [{ label: 'Download', onClick: download }] });

t.update({ message: 'Saved again' });
t.close();
await t.promise;                                             // resolves after it has closed

notify3.promise(save(), {
    loading: 'Saving...',
    success: (result) => `Saved ${result.name}`,
    error: (e) => ({ title: 'Could not save', message: e.message }),
});                                                          // returns the same promise

notify3.configure({ position: 'bottom-right', duration: 4000, maxVisible: 3 });
notify3.clear();
```

| Option | Default | |
|---|---|---|
| `type` | | `success`, `error`, `warning`, `info`, `loading`: icon, colour and live region |
| `title`, `message` | | plain text |
| `html` | | HTML instead of `message`; only for markup you trust, it is not sanitised |
| `icon` | the type's icon | a built-in name, `false`, or an element |
| `iconHtml` | | SVG markup for the icon, inserted as HTML: only markup from your code |
| `position` | `top-right` | `top-left`, `top-center`, `top-right`, `bottom-left`, `bottom-center`, `bottom-right` |
| `duration` | `5000`; `0` for `loading` | milliseconds; `0` stays until closed |
| `progress` | `true` | bar that shrinks with the timer |
| `pauseOnHover`, `pauseOnBlur` | `true` | pause while hovered, or while the window is not focused (focus inside a toast always pauses) |
| `closeButton` | `true` | |
| `actions` | | `[{ label, onClick(toast, event), variant: 'primary' \| 'danger' \| 'success' \| 'default', closes: true }]` |
| `id` | | a toast with the same id updates the visible (or queued) one instead of stacking |
| `onClick`, `onClose` | | `onClick(toast, event)` for a click outside the buttons |
| `swipe` | `true` | swipe sideways to dismiss on touch |
| `className` | | extra classes |

`configure()` also takes `maxVisible` (5; the rest wait in a queue), `newestOnTop` (`true`), `locale` and `messages`.

A `loading` toast stays until it is updated or closed; `update({ type: 'success' })` without a duration starts the success timer and keeps the text; a new type together with new content (`update({ type: 'success', message: 'Done' })`) replaces title, message, html and icon. Escape closes the focused toast; focus then moves to the next toast, or back to where it was before. Every toast is announced, also several in a row.

## Dialogs

```js
await notify3.alert({ title: 'Payment received', icon: 'success' });            // true, or false when dismissed
const ok = await notify3.confirm('Publish this post?');                          // true or false
const name = await notify3.prompt({ title: 'Name your board', validate: (v) => (v.trim() ? null : 'Please enter a name') }); // value or null

const r = await notify3.dialog({ title: 'Save changes?', showDeny: true, showCancel: true, confirmText: 'Save', denyText: "Don't save" });
// { isConfirmed, isDenied, isDismissed, value, dismiss: 'cancel' | 'backdrop' | 'escape' | 'close' | 'timer' | 'programmatic' }
```

A string argument is the title. `prompt` resolves the input's value (a string; `checkbox` gives `true` or `false`) or `null`.

![A dialog over a dimmed project dashboard: an amber exclamation mark in a circle, the title Delete "Website relaunch"?, a muted line saying the project, its 48 tasks and all files are removed and this cannot be undone, and a Cancel button next to a red Delete project button.](docs/images/confirm.png)

| Option | Default | |
|---|---|---|
| `title`, `text` | | plain text |
| `html` | | HTML instead of `text`; only for markup you trust |
| `icon` | none; `question` for `confirm`, `warning` for `danger` | `success`, `error`, `warning`, `info`, `question`, `false`, or an element |
| `iconHtml` | | SVG markup for the icon; only markup from your code |
| `confirmText`, `denyText`, `cancelText` | localized OK / Confirm, No, Cancel | |
| `showConfirm`, `showDeny`, `showCancel` | `true`, `false`, `false` (`confirm` and `prompt` show Cancel) | |
| `confirmVariant`, `denyVariant`, `cancelVariant` | `primary`, `default`, `default` | `primary`, `danger`, `success`, `default` |
| `danger` | | destructive: danger button, warning icon, focus on Cancel |
| `focus` | the input, else Cancel for `danger`, else Confirm | `confirm`, `deny`, `cancel` |
| `closeOnBackdrop`, `closeOnEscape` | `true` | |
| `showClose` | | a close button in the corner |
| `timer`, `timerProgress` | | closes after the milliseconds (dismiss `timer`), with a bar |
| `input` | `text` for `prompt` | `text`, `email`, `number`, `password`, `textarea`, `select`, `checkbox`, `radio` |
| `inputValue`, `inputLabel`, `inputPlaceholder` | | the placeholder is the label of a `checkbox` and the empty first option of a `select` |
| `inputOptions` | | `select` and `radio`: `{ value: label }` or `[value, label][]` |
| `inputAttributes` | | e.g. `{ min: '1', maxlength: '40' }` (`on*` attributes are dropped) |
| `validate(value)` | | returns an error message (or a promise of one) shown under the input; nothing when valid |
| `preConfirm(value)` | | runs on Confirm with a loading button; return `false` to stay open, throw to show the error's message, or return the value to resolve with |
| `role` | `alertdialog`; `dialog` with an input | |
| `onOpen(dialog)` | | `dialog.el`, `close(result)`, `showLoading()`, `hideLoading()`, `setError(message)` |
| `locale`, `className` | | |

`notify3.showLoading()`, `notify3.hideLoading()`, `notify3.closeDialog(result?)` and `notify3.isDialogOpen()` act on the top dialog.

![A prompt titled Invite a teammate with a blue info icon, an Email address field holding grace@example outlined in red, the message Enter a full email address, like name@company.com in red below it, and Cancel and Send invite buttons.](docs/images/prompt.png)

### How dialogs behave

- The panel is `role="alertdialog"` (or `dialog`) with `aria-modal`, `aria-labelledby` (title) and `aria-describedby` (text). Without a title the text names it, else the input's label, else a localized "Alert" or "Dialog". Focus moves into it (the input, Cancel for `danger`, otherwise Confirm), Tab and Shift+Tab cycle inside it, and focus returns to the element that opened it.
- Everything else on the page gets `inert`, except notify3's toasts, which stay readable and clickable. Page scroll is locked, and the scrollbar's width goes into body padding so nothing shifts.
- Escape and a click on the backdrop dismiss it (configurable); Enter in a single-line input confirms. While `validate` or `preConfirm` runs, the buttons are `aria-disabled` and dismissing is blocked.
- Dialogs stack: the one below becomes inert, Escape closes only the top one, and closing it returns focus to the one below.
- Inside an open Bootstrap 4 or 5 modal the dialog is placed in the modal, so Bootstrap's focus trap leaves it alone, and Escape stops at the dialog instead of closing the modal too. When code hides that modal (`hide.bs.modal` that no listener cancels, `hidden.bs.modal`, or the modal losing `.show`), the dialog is dismissed with `dismiss: 'programmatic'` and the page is unlocked.
- A `timer` waits while notify3 runs `validate` or `preConfirm`; `showLoading()` leaves it running, as in SweetAlert2.
- Validation messages appear under the input with `role="alert"`, `aria-invalid` and `aria-describedby`.

## Migrating from SweetAlert2 and toastr

Remove the old script and CSS, load `notify3.global.js` first and the compat script after it:

```html
<script src="/vendor/notify3/notify3.global.js"></script>
<script src="/vendor/notify3/notify3.compat.swal.js"></script>   <!-- window.Swal -->
<script src="/vendor/notify3/notify3.compat.toastr.js"></script> <!-- window.toastr -->
```

With a bundler: `import { Swal } from '@ozankurt/notify3/compat/swal'` and `import { toastr } from '@ozankurt/notify3/compat/toastr'`.

| Layer | Supported |
|---|---|
| `Swal` | `fire(options)` and `fire(title, text, icon)`, resolving `{ isConfirmed, isDenied, isDismissed, value, dismiss }`; `title`, `text`, `html`, `icon`, `showConfirmButton`, `showCancelButton`, `showDenyButton`, `showCloseButton`, `confirmButtonText`, `cancelButtonText`, `denyButtonText`, `input`, `inputValue`, `inputLabel`, `inputPlaceholder`, `inputOptions`, `inputAttributes`, `inputValidator`, `preConfirm`, `timer`, `timerProgressBar`, `allowOutsideClick`, `allowEscapeKey`, `focusCancel`, `didOpen`, `toast` with `position`; `mixin()`, `close()`, `showLoading()`, `hideLoading()`, `isVisible()`, `DismissReason` |
| `toastr` | `success`, `error`, `warning`, `info` as `(message, title, options)`, `clear(toast?)`, `remove(toast?)`, and `toastr.options` with `positionClass`, `timeOut`, `closeButton`, `progressBar`, `newestOnTop`, `preventDuplicates`, `tapToDismiss`, `escapeHtml`, `onclick`, `onHidden` |

Known differences:

- `Swal.fire` resolves `value: true` on confirm and `value: false` on deny when there is no input or `preConfirm` value, as SweetAlert2 does.
- `title` and `text` are text; SweetAlert2 rendered `title` as HTML. Pass `html` for markup. `iconHtml` is supported.
- Other SweetAlert2 options (`customClass`, `buttonsStyling`, `reverseButtons`, `confirmButtonColor`, `backdrop`, `grow`...) are ignored, and `toast: true` resolves when the toast closes with `dismiss: 'timer'`.
- toastr messages are text unless `escapeHtml: false` is set explicitly; old toastr rendered HTML by default. As in toastr, there is no close button or progress bar unless `closeButton` or `progressBar` is set, and `preventDuplicates` ignores a toast already on screen. `extendedTimeOut` is ignored: notify3 pauses while hovered and resumes where it stopped.
- toastr functions return a notify3 toast handle, not a jQuery object.

## Frameworks

```js
// jQuery: installs on window.jQuery, or call the default export of '@ozankurt/notify3/jquery' with your $
$.notify3.success('Saved');
$('#delete').notify3Confirm({ title: 'Delete?', danger: true }, function () { this.form.submit(); });
```

```js
// Vue 3
import { notify3Plugin, useNotify3 } from '@ozankurt/notify3/vue';
app.use(notify3Plugin, { position: 'bottom-right' });   // this.$notify3 in templates, useNotify3() in setup
```

```html
<!-- Alpine: Alpine.plugin(notify3Plugin) from '@ozankurt/notify3/alpine' -->
<button @click="$notify3.success('Saved')">Save</button>
<form method="post" x-notify3-confirm="{ title: 'Delete this project?', danger: true }">...</form>
```

React, Svelte and other frameworks need no adapter: toasts and dialogs live outside the app's DOM, so import `notify3` and call it from event handlers or effects.

## Laravel and Livewire

[`ozankurt/laravel-notify3`](https://github.com/OzanKurt/laravel-notify3) adds `Notify3::success('Saved')` and a `notify3()` helper that flash toasts to the session, `@notify3Scripts` that serves the assets from your own domain and shows the flashed toasts on the next page, and validation errors as an error toast (opt-in).

Livewire needs nothing extra: the global build shows a toast for every `notify3` browser event.

```php
$this->dispatch('notify3', type: 'success', message: 'Saved');   // Livewire 3
```

The payload is `{ type, message, title, ...toast options }`; an array whose first item is that object works too. Event payloads can carry user data, so `html` and `iconHtml` are dropped; `notify3.listen(window, 'notify3', { allowHtml: true })` keeps them. In a bundled app call `notify3.listen()` once to get the same listener (it returns a stop function).

## i18n

Built-in strings (OK, Confirm, Cancel, No, Close, the close button and region labels, Loading, and the Alert and Dialog fallback names) come in English, Turkish, German, French and Spanish. The locale is `configure({ locale })` or a dialog's `locale`, then `<html lang>`, then `navigator.language`. `configure({ messages: { cancel: 'Back' } })` overrides single strings; `MESSAGES` is exported.

## Theming

Themes `bootstrap4` and `bootstrap5` load after the base CSS; `bootstrap5` follows `data-bs-theme="dark"`. Without one, notify3 follows the host's `--color-*` tokens (`--color-surface`, `--color-content`, `--color-muted`, `--color-border`, `--color-primary-500`, `--color-success-500`, `--color-danger-500`, `--color-warning-500`, `--color-info-500`) and the page's `color-scheme`, so a dark page gets dark toasts and dialogs. `--notify3-surface`, `--notify3-primary`, `--notify3-success`, `--notify3-radius`, `--notify3-backdrop` and friends override single values. Classes are `notify3__*`.

![The project dashboard in a dark scheme set only through the --color-* tokens: two dark toasts in the top right corner and a dark dialog asking Publish the release notes? with a lavender question mark, Cancel and a blue Publish button.](docs/images/dark.png)

Animations (toasts sliding in and collapsing out, dialogs scaling in, icons drawing themselves) are dropped under `prefers-reduced-motion: reduce`; spinners keep turning, slower. In forced colors mode borders, buttons and progress bars use system colours.

## Browser support

Current Chrome, Edge, Firefox and Safari (2023 and later: `inert`, `color-mix()`, `:focus-visible`). The dark fallbacks use `light-dark()` where available.

## Size

Gzip, from `npm run build`:

| File | Size |
|---|---|
| `notify3.global.js` (toasts, dialogs, icons, i18n, jQuery hook) | 8.1 KB |
| `notify3.css` | 3.6 KB |
| `notify3.compat.swal.js` | 0.8 KB |
| `notify3.compat.toastr.js` | 0.6 KB |

## Privacy

No CDN, no external service, no request of any kind from the library. Serve its files from your own domain.

## Development

```bash
npm test             # vitest (jsdom)
npm run typecheck
npm run build        # tsup, assets, size report; also refreshes ../laravel-notify3/resources/dist if checked out there
npm run screenshots  # recapture docs/images/ from the showcase (build first)
```

Examples: build, then open `http://notify3.localhost/examples/` (a local vhost whose docroot is the repository root).

## License

MIT
