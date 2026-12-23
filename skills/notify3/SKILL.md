---
name: notify3
description: Use when adding toasts, notifications, alerts, confirm dialogs or prompts with @ozankurt/notify3 or ozankurt/laravel-notify3 - in plain JS, script tags, jQuery, Vue, Alpine, React, Laravel Blade or Livewire - or when replacing toastr or SweetAlert2 (Swal.fire), flashing messages from a Laravel controller, or showing validation errors as a toast.
---

# notify3

Toasts and modal dialogs, one dependency-free library. Pick the shortest form that does the job.

## Decide

| Need | Use |
|---|---|
| Short feedback after an action | `notify3.success('Saved')` (also `error`, `warning`, `info`) |
| Something that takes a while | `notify3.promise(p, { loading, success, error })`, or `loading()` + `update()` |
| Yes or no before a destructive action | `await notify3.confirm({ title, danger: true, confirmText: 'Delete' })` |
| Ask for a value | `await notify3.prompt({ title, input, validate })` (resolves `null` when cancelled) |
| Three outcomes, async work before closing | `notify3.dialog({ showDeny, showCancel, preConfirm })` |
| Page already calls `Swal.fire()` or `toastr.*` | load `notify3.global.js`, then `notify3.compat.swal.js` / `notify3.compat.toastr.js`; keep the calls |
| Laravel controller | `Notify3::success('Saved')` or `notify3('Saved')`, then redirect; `@notify3Scripts` in the layout |
| Livewire component | `$this->dispatch('notify3', type: 'success', message: 'Saved')` |

## Options that matter

- Toasts: `title`, `message`, `type`, `duration` (ms, `0` sticky; `loading` is sticky by default), `position` (`top-left|center|right`, `bottom-left|center|right`), `id` (same id updates instead of stacking), `actions: [{ label, onClick, closes }]`, `progress`, `closeButton`, `onClick`.
- Global: `notify3.configure({ position, duration, maxVisible, newestOnTop, locale, messages })`, `notify3.clear()`.
- Dialogs: `title`, `text`, `icon` (`success|error|warning|info|question`), `confirmText`, `cancelText`, `denyText`, `danger`, `input` (`text|email|number|password|textarea|select|checkbox|radio`), `inputOptions`, `inputValue`, `inputLabel`, `validate(v)` returning a message, `preConfirm(v)` (return `false` to stay open, throw to show an error), `timer`, `closeOnBackdrop`, `closeOnEscape`.

## Gotchas

- `message` and `text` are plain text. `html` renders markup unsanitised: never pass user input to it.
- `notify3.promise()` returns the original promise; handle its rejection yourself.
- `prompt` resolves a string (checkbox: boolean), not a number, for `input: 'number'`.
- Dialog results: `dialog()` resolves `{ isConfirmed, isDenied, isDismissed, value, dismiss }`; `alert` and `confirm` resolve booleans.
- Inside a Bootstrap modal it just works (the dialog goes into the modal and Escape does not close the modal). Do not move the dialog yourself.
- Script order: jQuery (if used), `notify3.global.js`, then compat scripts. The global build installs `$.notify3` only if jQuery came first.
- toastr compat: messages are text unless `toastr.options.escapeHtml = false`.
- Do not load notify3 from a CDN; serve it from the app (KVKK/GDPR).

## Laravel

```blade
@notify3Scripts                              {{-- or @notify3Scripts('bootstrap5'), @notify3Scripts('bootstrap5', ['swal', 'toastr']) --}}
```

```php
Notify3::success('Profile saved');
Notify3::error('Upload failed', 'Avatar', ['duration' => 0]);
notify3('Saved');
return back();
```

- Toasts are flashed and shown once on the next page with `@notify3Scripts`.
- `config('notify3.validation_errors')`: `false`, `'first'` or `'all'` turns redirect-back errors into an error toast.
- `config('notify3.defaults')` goes to `notify3.configure()` on every page.
