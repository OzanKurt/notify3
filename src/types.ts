import type { Messages } from './i18n';

export type ToastType = 'success' | 'error' | 'warning' | 'info' | 'loading';
export type DialogIcon = 'success' | 'error' | 'warning' | 'info' | 'question';
export type Position = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
export type Variant = 'primary' | 'danger' | 'success' | 'default';

/** A built-in icon name, `false` for none, or an element. Markup goes through `iconHtml`. */
export type IconOption<T extends string> = T | false | Element;

export interface ToastAction {
    label: string;
    onClick?: (toast: ToastHandle, event: MouseEvent) => void;
    variant?: Variant;
    /** Close the toast after the click. Default `true`. */
    closes?: boolean;
}

export interface ToastOptions {
    /** Picks the icon, the colour and the live region (errors are assertive). */
    type?: ToastType;
    title?: string;
    /** Plain text. */
    message?: string;
    /** HTML instead of `message`. Only for markup you trust: it is not sanitised. */
    html?: string;
    /** Defaults to the type's icon. */
    icon?: IconOption<ToastType>;
    /** SVG markup for the icon, inserted as HTML: only markup from your code, never user input. */
    iconHtml?: string;
    position?: Position;
    /** Milliseconds until it closes; `0` keeps it open. Default 5000, loading 0. */
    duration?: number;
    /** Bar that shrinks while the timer runs. Default `true`. */
    progress?: boolean;
    /** Default `true`. */
    pauseOnHover?: boolean;
    /** Pause while the window is not focused. Default `true`. */
    pauseOnBlur?: boolean;
    /** Default `true`. */
    closeButton?: boolean;
    actions?: ToastAction[];
    /** A toast with the same id updates the existing one instead of stacking. */
    id?: string;
    /** Clicking the toast body (not a button). */
    onClick?: (toast: ToastHandle, event: MouseEvent) => void;
    onClose?: (toast: ToastHandle) => void;
    /** Swipe sideways to dismiss on touch. Default `true`. */
    swipe?: boolean;
    /** Extra classes on the toast element. */
    className?: string;
}

export interface ToastHandle {
    readonly id: string;
    /** The toast element, `null` while it waits in the queue. */
    readonly el: HTMLElement | null;
    update(options: Partial<ToastOptions>): ToastHandle;
    close(): void;
    /** Resolves after the toast has closed. */
    readonly promise: Promise<void>;
}

export interface GlobalOptions extends ToastOptions {
    /** Toasts shown at once, across all positions; the rest wait in a queue. Default 5. */
    maxVisible?: number;
    /** Default `true`. */
    newestOnTop?: boolean;
    /** Language of the built-in strings; default `<html lang>`, then `navigator.language`. */
    locale?: string;
    /** Override single strings. */
    messages?: Partial<Messages>;
}

export type InputType = 'text' | 'email' | 'number' | 'password' | 'textarea' | 'select' | 'checkbox' | 'radio';
export type DismissReason = 'cancel' | 'backdrop' | 'escape' | 'close' | 'timer' | 'programmatic';
export type InputValue = string | boolean;

export interface DialogOptions {
    title?: string;
    /** Plain text. */
    text?: string;
    /** HTML instead of `text`. Only for markup you trust: it is not sanitised. */
    html?: string;
    icon?: IconOption<DialogIcon>;
    /** SVG markup for the icon, inserted as HTML: only markup from your code, never user input. */
    iconHtml?: string;
    confirmText?: string;
    denyText?: string;
    cancelText?: string;
    /** Default `true`. */
    showConfirm?: boolean;
    showDeny?: boolean;
    showCancel?: boolean;
    confirmVariant?: Variant;
    denyVariant?: Variant;
    cancelVariant?: Variant;
    /** Destructive action: a danger confirm button, focus on Cancel, the warning icon by default. */
    danger?: boolean;
    /** Initial focus. Default: the input, else Cancel for `danger`, else Confirm. */
    focus?: 'confirm' | 'deny' | 'cancel';
    /** Default `true`. */
    closeOnBackdrop?: boolean;
    /** Default `true`. */
    closeOnEscape?: boolean;
    /** A close (x) button in the corner. */
    showClose?: boolean;
    /** Milliseconds until it closes by itself (dismiss: `timer`). */
    timer?: number;
    timerProgress?: boolean;
    input?: InputType;
    inputValue?: InputValue;
    inputLabel?: string;
    inputPlaceholder?: string;
    /** For `select` and `radio`: `{ value: label }` or `[value, label][]`. */
    inputOptions?: Record<string, string> | [string, string][];
    inputAttributes?: Record<string, string>;
    /** Returns an error message to show under the input, or nothing when the value is fine. */
    validate?: (value: InputValue) => string | null | undefined | void | Promise<string | null | undefined | void>;
    /**
     * Runs on Confirm with a loading button. Return `false` to stay open, throw to show the error's message, or
     * return a value to resolve with it.
     */
    preConfirm?: (value: InputValue | undefined) => unknown;
    /** `alertdialog` (default without input) or `dialog`. */
    role?: 'dialog' | 'alertdialog';
    className?: string;
    onOpen?: (dialog: DialogControl) => void;
    /** Language of the built-in strings for this dialog. */
    locale?: string;
}

export interface DialogResult<V = unknown> {
    isConfirmed: boolean;
    isDenied: boolean;
    isDismissed: boolean;
    value?: V;
    dismiss?: DismissReason;
}

export interface DialogControl {
    readonly el: HTMLElement;
    close(result?: Partial<DialogResult>): void;
    showLoading(): void;
    hideLoading(): void;
    /** Shows a message under the input (or the text); empty clears it. */
    setError(message: string): void;
}
