/**
 * SweetAlert2-style calls on top of notify3, for the common options only.
 *
 *   import { Swal } from '@ozankurt/notify3/compat/swal';
 *   const r = await Swal.fire({ title: 'Delete?', icon: 'warning', showCancelButton: true });
 *   if (r.isConfirmed) ...
 *
 * The script-tag build sets window.Swal. Options not listed in the README are ignored.
 */
import { closeDialog, dialog, hideLoading, isDialogOpen, showLoading } from '../dialog';
import { toast } from '../toast';
import type { DialogIcon, DialogOptions, DialogResult, InputType, Position, ToastType } from '../types';

export interface SwalOptions {
    title?: string;
    text?: string;
    html?: string;
    icon?: DialogIcon;
    /** SVG or HTML for the icon; trusted markup only. */
    iconHtml?: string;
    showConfirmButton?: boolean;
    showCancelButton?: boolean;
    showDenyButton?: boolean;
    showCloseButton?: boolean;
    confirmButtonText?: string;
    cancelButtonText?: string;
    denyButtonText?: string;
    input?: InputType;
    inputValue?: string | boolean;
    inputLabel?: string;
    inputPlaceholder?: string;
    inputOptions?: Record<string, string>;
    inputAttributes?: Record<string, string>;
    inputValidator?: (value: string | boolean) => string | null | undefined | void | Promise<string | null | undefined | void>;
    preConfirm?: (value: unknown) => unknown;
    timer?: number;
    timerProgressBar?: boolean;
    allowOutsideClick?: boolean;
    allowEscapeKey?: boolean;
    focusCancel?: boolean;
    didOpen?: (popup: HTMLElement) => void;
    /** Shows a notify3 toast instead of a dialog. */
    toast?: boolean;
    position?: string;
}

// SweetAlert2's positions; "end" is the right side in left-to-right pages.
const POSITIONS: Record<string, Position> = {
    top: 'top-center',
    'top-start': 'top-left',
    'top-end': 'top-right',
    center: 'top-center',
    bottom: 'bottom-center',
    'bottom-start': 'bottom-left',
    'bottom-end': 'bottom-right',
};

export function toOptions(o: SwalOptions): DialogOptions {
    return {
        title: o.title,
        text: o.text,
        html: o.html,
        icon: o.icon ?? false,
        iconHtml: o.iconHtml,
        showConfirm: o.showConfirmButton,
        showCancel: o.showCancelButton,
        showDeny: o.showDenyButton,
        showClose: o.showCloseButton,
        confirmText: o.confirmButtonText,
        cancelText: o.cancelButtonText,
        denyText: o.denyButtonText,
        input: o.input,
        inputValue: o.inputValue,
        inputLabel: o.inputLabel,
        inputPlaceholder: o.inputPlaceholder,
        inputOptions: o.inputOptions,
        inputAttributes: o.inputAttributes,
        validate: o.inputValidator,
        preConfirm: o.preConfirm,
        timer: o.timer,
        timerProgress: o.timerProgressBar,
        closeOnBackdrop: o.allowOutsideClick,
        closeOnEscape: o.allowEscapeKey,
        focus: o.focusCancel ? 'cancel' : undefined,
        onOpen: o.didOpen && ((d) => o.didOpen!(d.el)),
    };
}

function fire(first?: SwalOptions | string, text?: string, icon?: DialogIcon): Promise<DialogResult> {
    const o: SwalOptions = typeof first === 'string' || first === undefined ? { title: first, text, icon } : first;
    if (o.toast) {
        const t = toast({
            type: o.icon && o.icon !== 'question' ? (o.icon as ToastType) : undefined,
            icon: o.icon === 'question' ? false : undefined,
            title: o.title,
            message: o.text,
            html: o.html,
            position: POSITIONS[o.position ?? 'top-end'] ?? 'top-right',
            duration: o.timer ?? 0,
            progress: !!o.timerProgressBar,
        });
        return t.promise.then(() => ({ isConfirmed: false, isDenied: false, isDismissed: true, dismiss: 'timer' as const }));
    }
    // SweetAlert2 resolves value true on confirm and false on deny when there is no other value.
    return dialog(toOptions(o)).then((r) => (r.isDenied ? { ...r, value: false } : r.isConfirmed && r.value === undefined ? { ...r, value: true } : r));
}

export const Swal = {
    fire,
    /** A copy whose fire() merges `defaults` under the call's options. */
    mixin(defaults: SwalOptions) {
        return { ...Swal, fire: (o: SwalOptions | string = {}, text?: string, icon?: DialogIcon) => fire({ ...defaults, ...(typeof o === 'string' ? { title: o, text, icon } : o) }) };
    },
    close: () => closeDialog(),
    showLoading,
    hideLoading,
    isVisible: isDialogOpen,
    DismissReason: { cancel: 'cancel', backdrop: 'backdrop', close: 'close', esc: 'escape', timer: 'timer' } as const,
};

export default Swal;
