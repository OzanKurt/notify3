/**
 * toastr-style calls on top of notify3.
 *
 *   import { toastr } from '@ozankurt/notify3/compat/toastr';
 *   toastr.options.positionClass = 'toast-bottom-right';
 *   toastr.success('Saved', 'Profile', { timeOut: 3000 });
 *
 * The script-tag build sets window.toastr. Messages are text unless `escapeHtml: false` is set explicitly
 * (old toastr rendered HTML by default).
 */
import { configure } from '../shared';
import { clearToasts, toast } from '../toast';
import type { Position, ToastHandle, ToastType } from '../types';

export interface ToastrOptions {
    positionClass?: string;
    timeOut?: number;
    /** Ignored: notify3 pauses on hover and restarts nothing. */
    extendedTimeOut?: number;
    closeButton?: boolean;
    progressBar?: boolean;
    newestOnTop?: boolean;
    preventDuplicates?: boolean;
    tapToDismiss?: boolean;
    escapeHtml?: boolean;
    onclick?: (event: MouseEvent) => void;
    onHidden?: () => void;
}

const POSITIONS: Record<string, Position> = {
    'toast-top-left': 'top-left',
    'toast-top-center': 'top-center',
    'toast-top-full-width': 'top-center',
    'toast-top-right': 'top-right',
    'toast-bottom-left': 'bottom-left',
    'toast-bottom-center': 'bottom-center',
    'toast-bottom-full-width': 'bottom-center',
    'toast-bottom-right': 'bottom-right',
};

function show(type: Exclude<ToastType, 'loading'>, message: string, title?: string, override: ToastrOptions = {}): ToastHandle {
    const o = { ...toastr.options, ...override };
    if (o.newestOnTop !== undefined) configure({ newestOnTop: o.newestOnTop });
    const html = o.escapeHtml === false;
    // toastr ignores a duplicate of a toast on screen; it neither stacks nor refreshes it.
    const key = `${type}\n${title ?? ''}\n${message}`;
    // A toast that is closing (after clear(), during its leave animation) is no longer a duplicate.
    const dup = o.preventDuplicates ? shown.get(key) : undefined;
    if (dup && !(dup as { closing?: boolean }).closing) return dup;
    const t = toast({
        type,
        title,
        message: html ? undefined : message,
        html: html ? message : undefined,
        position: o.positionClass ? POSITIONS[o.positionClass] : undefined,
        duration: o.timeOut,
        // toastr's own defaults: no close button, no progress bar.
        closeButton: o.closeButton ?? false,
        progress: o.progressBar ?? false,
        // toastr closes on any click by default (tapToDismiss).
        onClick: (t, e) => {
            o.onclick?.(e);
            if (o.tapToDismiss !== false) t.close();
        },
        onClose: () => {
            if (shown.get(key) === t) shown.delete(key);
            o.onHidden?.();
        },
    });
    shown.set(key, t);
    return t;
}

const shown = new Map<string, ToastHandle>();

type Show = (message: string, title?: string, options?: ToastrOptions) => ToastHandle;

export const toastr = {
    options: {} as ToastrOptions,
    success: ((m, t, o) => show('success', m, t, o)) as Show,
    error: ((m, t, o) => show('error', m, t, o)) as Show,
    warning: ((m, t, o) => show('warning', m, t, o)) as Show,
    info: ((m, t, o) => show('info', m, t, o)) as Show,
    /** Closes one toast, or all of them. */
    clear(t?: ToastHandle): void {
        if (t) t.close();
        else clearToasts();
    },
    remove(t?: ToastHandle): void {
        toastr.clear(t);
    },
};

export default toastr;
