import { alert, closeDialog, confirm, dialog, hideLoading, isDialogOpen, prompt, showLoading } from './dialog';
import { configure, on } from './shared';
import { clearToasts, promise, shortcut, toast } from './toast';
import type { ToastOptions } from './types';

/**
 * Shows a toast for every `notify3` event on window: `{ type, message, title, ...toast options }`. Livewire's
 * `$this->dispatch('notify3', type: 'success', message: 'Saved')` sends exactly that. Event payloads may carry user
 * data, so `html` and `iconHtml` are dropped unless `allowHtml` is set. Returns a stop function.
 */
export function listen(target: EventTarget = window, name = 'notify3', { allowHtml = false } = {}): () => void {
    return on(target, name, (e) => {
        const detail = (e as CustomEvent).detail;
        // Livewire 2 and positional Livewire 3 params arrive as an array.
        const payload = (Array.isArray(detail) ? detail[0] : detail) as ToastOptions | string | undefined;
        if (!payload) return;
        if (typeof payload === 'string' || allowHtml) return void toast(payload);
        const { html: _h, iconHtml: _i, ...safe } = payload;
        toast(safe);
    });
}

export const notify3 = {
    toast,
    success: shortcut('success'),
    error: shortcut('error'),
    warning: shortcut('warning'),
    info: shortcut('info'),
    loading: shortcut('loading'),
    promise,
    clear: clearToasts,
    configure,
    listen,
    dialog,
    alert,
    confirm,
    prompt,
    closeDialog,
    showLoading,
    hideLoading,
    isDialogOpen,
};

export default notify3;
export { configure, toast, promise, clearToasts as clear, dialog, alert, confirm, prompt, closeDialog, showLoading, hideLoading, isDialogOpen };
export { MESSAGES, type Messages } from './i18n';
export type * from './types';
export type { PromiseMessages } from './toast';
