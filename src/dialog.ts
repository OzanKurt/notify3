import { renderIcon } from './icons';
import { afterMotion, el, nextId, on, strings, type Cleanup } from './shared';
import type { DialogControl, DialogIcon, DialogOptions, DialogResult, DismissReason, InputValue } from './types';

const ICONS: readonly DialogIcon[] = ['success', 'error', 'warning', 'info', 'question'];
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const stack: Dialog[] = [];
let inerted: Element[] = [];
let scroll: { overflow: string; padding: string } | null = null;

/** Inside an open Bootstrap modal the dialog goes into it: its focus trap would pull focus back out of the body. */
function host(): HTMLElement {
    const open = document.querySelectorAll<HTMLElement>('.modal.show');
    return open[open.length - 1] ?? document.body;
}

/** Makes everything but the top dialog inert: the siblings of the dialog and of each of its ancestors up to <body>. */
function refreshInert(): void {
    inerted.forEach((n) => n.removeAttribute('inert'));
    inerted = [];
    const top = stack[stack.length - 1];
    if (!top) return;
    let node: Element = top.root;
    while (node.parentElement && node !== document.body) {
        for (const sib of Array.from(node.parentElement.children)) {
            if (sib === node || sib.hasAttribute('inert') || (sib as HTMLElement).dataset?.notify3Keep !== undefined || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(sib.tagName)) continue;
            sib.setAttribute('inert', '');
            inerted.push(sib);
        }
        node = node.parentElement;
    }
}

/** Stops page scroll; the scrollbar's width goes into body padding so nothing shifts. */
function lockScroll(lock: boolean): void {
    const html = document.documentElement;
    const body = document.body;
    if (lock && !scroll) {
        const bar = window.innerWidth - html.clientWidth;
        scroll = { overflow: html.style.overflow, padding: body.style.paddingRight };
        if (bar > 0) body.style.paddingRight = `${(parseFloat(getComputedStyle(body).paddingRight) || 0) + bar}px`;
        html.style.overflow = 'hidden';
    } else if (!lock && scroll) {
        html.style.overflow = scroll.overflow;
        body.style.paddingRight = scroll.padding;
        scroll = null;
    }
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e ?? ''));
const isThenable = (v: unknown): v is PromiseLike<unknown> => !!v && typeof (v as PromiseLike<unknown>).then === 'function';

class Dialog implements DialogControl {
    readonly root: HTMLElement;
    readonly el: HTMLElement;
    readonly result: Promise<DialogResult>;
    private done!: (r: DialogResult) => void;
    private cleanups: Cleanup[] = [];
    private opener: HTMLElement | null;
    private field: HTMLElement | null = null;
    private error: HTMLElement;
    private buttons: Record<'confirm' | 'deny' | 'cancel', HTMLButtonElement | null> = { confirm: null, deny: null, cancel: null };
    private timer: ReturnType<typeof setTimeout> | undefined;
    private busy = false;
    private closed = false;

    constructor(private o: DialogOptions) {
        const m = strings(o.locale);
        const id = nextId('dialog');
        this.opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
        this.result = new Promise((r) => (this.done = r));

        this.root = el('div', `notify3__dialog${o.className ? ` ${o.className}` : ''}`);
        const backdrop = el('div', 'notify3__backdrop');
        const panel = (this.el = el('div', 'notify3__panel'));
        panel.setAttribute('role', o.role ?? (o.input ? 'dialog' : 'alertdialog'));
        panel.setAttribute('aria-modal', 'true');
        panel.tabIndex = -1;
        this.root.append(backdrop, panel);

        if (o.showClose) {
            const x = el('button', 'notify3__dialog-close');
            x.type = 'button';
            x.setAttribute('aria-label', m.close);
            x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
            x.dataset.dismiss = 'close';
            panel.append(x);
        }
        const iconName = o.icon === undefined ? (o.danger ? 'warning' : false) : o.icon;
        const icon = el('div', `notify3__dialog-icon notify3__dialog-icon--${!o.iconHtml && typeof iconName === 'string' && ICONS.includes(iconName as DialogIcon) ? iconName : 'custom'}`);
        if (renderIcon(icon, iconName, ICONS, o.iconHtml)) panel.append(icon);
        if (o.title) {
            const title = el('h2', 'notify3__dialog-title', o.title);
            title.id = `${id}-title`;
            panel.setAttribute('aria-labelledby', title.id);
            panel.append(title);
        }
        if (o.html != null || o.text) {
            const text = el('div', 'notify3__dialog-text');
            if (o.html != null) text.innerHTML = o.html;
            else text.textContent = o.text!;
            text.id = `${id}-text`;
            // Without a title the text names the dialog; describing it with the same text would read it twice.
            panel.setAttribute(o.title ? 'aria-describedby' : 'aria-labelledby', text.id);
            panel.append(text);
        }
        // Every dialog needs a name: the title, the text, the input's label, or a localised default.
        if (!panel.hasAttribute('aria-labelledby')) panel.setAttribute('aria-label', o.inputLabel ?? (panel.getAttribute('role') === 'alertdialog' ? m.alert : m.dialog));
        if (o.input) panel.append(this.buildField(`${id}-input`));
        this.error = el('div', 'notify3__error');
        this.error.id = `${id}-error`;
        this.error.hidden = true;
        panel.append(this.error);

        const actions = el('div', 'notify3__buttons');
        const add = (kind: 'confirm' | 'deny' | 'cancel', show: boolean | undefined, label: string, variant: string): void => {
            if (!show) return;
            const b = el('button', `notify3__btn notify3__btn--${variant} notify3__${kind}`);
            b.type = 'button';
            b.append(el('span', 'notify3__btn-label', label));
            b.dataset.kind = kind;
            this.buttons[kind] = b;
            actions.append(b);
        };
        add('cancel', o.showCancel, o.cancelText ?? m.cancel, o.cancelVariant ?? 'default');
        add('deny', o.showDeny, o.denyText ?? m.deny, o.denyVariant ?? 'default');
        add('confirm', o.showConfirm !== false, o.confirmText ?? m.ok, o.confirmVariant ?? (o.danger ? 'danger' : 'primary'));
        if (actions.children.length) panel.append(actions);

        if (o.timer) {
            panel.style.setProperty('--n3-duration', `${o.timer}ms`);
            if (o.timerProgress) {
                const bar = el('div', 'notify3__timer');
                bar.setAttribute('aria-hidden', 'true');
                bar.append(el('span'));
                panel.append(bar);
            }
        }

        const parent = host();
        parent.append(this.root);
        stack.push(this);
        refreshInert();
        lockScroll(true);
        this.bind(backdrop, panel);
        if (parent !== document.body) this.watchModal(parent);
        this.initialFocus().focus({ preventScroll: true });
        if (o.timer) this.startTimer(o.timer);
        o.onOpen?.(this);
    }

    close(result: Partial<DialogResult> = {}): void {
        const settled = !!(result.isConfirmed || result.isDenied);
        this.finish({ isConfirmed: false, isDenied: false, isDismissed: !settled, ...(settled ? {} : { dismiss: 'programmatic' as DismissReason }), ...result });
    }

    showLoading(): void {
        this.setBusy(true);
    }

    hideLoading(): void {
        this.setBusy(false);
    }

    setError(message: string): void {
        this.error.textContent = message;
        this.error.hidden = !message;
        // role=alert only while a message shows, so the empty element is never announced.
        if (message) this.error.setAttribute('role', 'alert');
        else this.error.removeAttribute('role');
        const input = this.control();
        if (!input) return;
        // A radio group is marked as a whole; focus goes to its checked (or first) radio.
        const marked = this.o.input === 'radio' ? this.field! : input;
        if (message) {
            marked.setAttribute('aria-invalid', 'true');
            marked.setAttribute('aria-describedby', this.error.id);
            input.focus({ preventScroll: true });
        } else {
            marked.removeAttribute('aria-invalid');
            marked.removeAttribute('aria-describedby');
        }
    }

    /**
     * A Bootstrap modal hidden by code would leave this dialog open inside a hidden element, with the page inert and
     * locked. Its hide events (native in BS5, jQuery-only in BS4) and, as a fallback, losing `.show` dismiss it.
     */
    private watchModal(modal: HTMLElement): void {
        const gone = (): void => this.dismiss('programmatic');
        // hide.bs.modal can be cancelled by a later listener (an unsaved-changes guard): decide after all have run.
        const hiding = (e?: { defaultPrevented?: boolean; isDefaultPrevented?: () => boolean }): void =>
            void setTimeout(() => !(e?.defaultPrevented || e?.isDefaultPrevented?.()) && gone());
        this.cleanups.push(on(modal, 'hide.bs.modal', hiding), on(modal, 'hidden.bs.modal', gone));
        type Handler = (e?: object) => void;
        const jq = (window as unknown as { jQuery?: (el: Element) => { on(t: string, fn: Handler): unknown; off(t: string, fn: Handler): unknown } }).jQuery;
        if (jq) {
            jq(modal).on('hide.bs.modal', hiding);
            jq(modal).on('hidden.bs.modal', gone);
            this.cleanups.push(() => (jq(modal).off('hide.bs.modal', hiding), jq(modal).off('hidden.bs.modal', gone)));
        }
        const observer = new MutationObserver(() => (!modal.classList.contains('show') || !this.root.isConnected) && gone());
        observer.observe(modal, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
        this.cleanups.push(() => observer.disconnect());
    }

    private timerEnd = 0;

    private startTimer(ms: number): void {
        this.timerEnd = Date.now() + ms;
        this.timer = setTimeout(() => this.dismiss('timer'), ms);
    }

    private buildField(id: string): HTMLElement {
        const o = this.o;
        const wrap = el('div', `notify3__field notify3__field--${o.input}`);
        const label = o.inputLabel ? el('label', 'notify3__label', o.inputLabel) : null;
        const choices: [string, string][] = Array.isArray(o.inputOptions) ? o.inputOptions : Object.entries(o.inputOptions ?? {});
        const attrs = (n: HTMLElement): void => {
            for (const [k, v] of Object.entries(o.inputAttributes ?? {})) if (!/^on/i.test(k)) n.setAttribute(k, v);
        };
        if (o.input === 'checkbox' || o.input === 'radio') {
            const group = el('div', 'notify3__choices');
            const list: [string, string][] = o.input === 'checkbox' ? [['1', o.inputPlaceholder ?? o.inputLabel ?? '']] : choices;
            if (o.input === 'radio') {
                group.setAttribute('role', 'radiogroup');
                if (label) {
                    label.id = `${id}-label`;
                    group.setAttribute('aria-labelledby', label.id);
                    wrap.append(label);
                }
            }
            list.forEach(([value, text], i) => {
                const row = el('label', 'notify3__choice');
                const input = el('input', 'notify3__check');
                input.type = o.input!;
                input.name = id;
                input.value = value;
                input.id = `${id}-${i}`;
                input.checked = o.input === 'checkbox' ? o.inputValue === true || o.inputValue === '1' : o.inputValue === value;
                attrs(input);
                row.append(input, el('span', undefined, text));
                group.append(row);
            });
            wrap.append(group);
            this.field = group;
            return wrap;
        }
        let control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
        if (o.input === 'select') {
            control = el('select', 'notify3__input');
            if (o.inputPlaceholder) {
                const ph = el('option', undefined, o.inputPlaceholder);
                ph.value = '';
                ph.disabled = true;
                control.append(ph);
            }
            for (const [value, text] of choices) {
                const opt = el('option', undefined, text);
                opt.value = value;
                control.append(opt);
            }
            control.value = o.inputValue != null ? String(o.inputValue) : '';
        } else {
            control = o.input === 'textarea' ? el('textarea', 'notify3__input') : el('input', 'notify3__input');
            if (control instanceof HTMLInputElement) control.type = o.input!;
            if (o.inputPlaceholder) control.placeholder = o.inputPlaceholder;
            control.value = o.inputValue != null ? String(o.inputValue) : '';
        }
        control.id = id;
        attrs(control);
        if (label) {
            label.htmlFor = id;
            wrap.append(label);
        } else if (o.title) control.setAttribute('aria-labelledby', this.el.getAttribute('aria-labelledby')!);
        wrap.append(control);
        this.field = control;
        return wrap;
    }

    private control(): HTMLElement | null {
        if (!this.field) return null;
        return this.field.matches('input, select, textarea') ? this.field : this.field.querySelector<HTMLElement>('input:checked, input');
    }

    private value(): InputValue | undefined {
        const f = this.field;
        if (!f) return undefined;
        if (this.o.input === 'checkbox') return (f.querySelector('input') as HTMLInputElement).checked;
        if (this.o.input === 'radio') return f.querySelector<HTMLInputElement>('input:checked')?.value ?? '';
        return (f as HTMLInputElement).value;
    }

    private initialFocus(): HTMLElement {
        const o = this.o;
        const input = this.control();
        if (input) return input;
        const b = this.buttons;
        return (o.focus && b[o.focus]) || (o.danger && b.cancel) || b.confirm || b.cancel || b.deny || this.el;
    }

    private timerPaused = false;

    /**
     * `own` marks notify3's own validate/preConfirm work: the timer waits for it, so its result is not lost to a
     * timeout. showLoading() leaves the timer running, as in SweetAlert2 (an auto-closing loader).
     */
    private setBusy(on: boolean, own = false): void {
        if (own && this.o.timer && !this.closed && on !== this.timerPaused) {
            this.timerPaused = on;
            if (on) {
                clearTimeout(this.timer);
                this.timerEnd -= Date.now();
            } else this.startTimer(Math.max(0, this.timerEnd));
        }
        this.busy = on;
        this.el.setAttribute('aria-busy', String(on));
        // aria-disabled, not disabled: a disabled button would drop the focus to <body>.
        for (const b of this.el.querySelectorAll('button')) b.setAttribute('aria-disabled', String(on));
        const c = this.buttons.confirm;
        if (!c) return;
        c.classList.toggle('is-loading', on);
        c.querySelector('.notify3__spinner')?.remove();
        if (on) {
            const s = el('span', 'notify3__spinner');
            s.setAttribute('role', 'status');
            s.setAttribute('aria-label', strings(this.o.locale).loading);
            c.prepend(s);
        }
    }

    private async confirm(): Promise<void> {
        const o = this.o;
        let value = this.value();
        try {
            if (o.input && o.validate) {
                const check = o.validate(value!);
                if (isThenable(check)) this.setBusy(true, true);
                const message = await check;
                this.setBusy(false, true);
                if (message) return this.setError(message);
            }
            this.setError('');
            if (o.preConfirm) {
                const r = o.preConfirm(value);
                if (isThenable(r)) this.setBusy(true, true);
                const out = await r;
                this.setBusy(false, true);
                if (out === false) return;
                if (out !== undefined) value = out as InputValue;
            }
        } catch (e) {
            this.setBusy(false, true);
            return this.setError(errorText(e));
        }
        this.finish({ isConfirmed: true, isDenied: false, isDismissed: false, value });
    }

    private dismiss(reason: DismissReason): void {
        this.finish({ isConfirmed: false, isDenied: false, isDismissed: true, dismiss: reason });
    }

    private bind(backdrop: HTMLElement, panel: HTMLElement): void {
        const add = (t: EventTarget, type: string, fn: (e: Event) => void, opts?: boolean): void => void this.cleanups.push(on(t, type, fn, opts));
        add(panel, 'click', (e) => {
            const b = (e.target as Element).closest<HTMLButtonElement>('button[data-kind], button[data-dismiss]');
            if (!b || this.busy) return;
            if (b.dataset.dismiss) return this.dismiss('close');
            if (b.dataset.kind === 'cancel') this.dismiss('cancel');
            else if (b.dataset.kind === 'deny') this.finish({ isConfirmed: false, isDenied: true, isDismissed: false, value: this.value() });
            else void this.confirm();
        });
        // Only a press that starts and ends on the backdrop closes: dragging a text selection out of the panel does not.
        let down = false;
        add(backdrop, 'mousedown', () => (down = true));
        add(this.root, 'mouseup', (e) => {
            const hit = down && e.target === backdrop;
            down = false;
            if (hit && this.o.closeOnBackdrop !== false && !this.busy) this.dismiss('backdrop');
        });
        add(this.root, 'keydown', (e) => {
            const k = e as KeyboardEvent;
            if (k.key === 'Escape') {
                // An enclosing Bootstrap modal (or a dialog below) must not close too.
                k.stopPropagation();
                k.preventDefault();
                if (this.o.closeOnEscape !== false && !this.busy) this.dismiss('escape');
            } else if (k.key === 'Enter' && this.buttons.confirm && (k.target as HTMLElement).matches('input:not([type=checkbox]):not([type=radio])')) {
                k.preventDefault();
                if (!this.busy) void this.confirm();
            } else if (k.key === 'Tab') this.trapTab(k);
        });
        // Focus that leaves the top dialog some other way (a script, a click on a kept toast) comes back.
        add(document, 'focusin', (e) => {
            if (stack[stack.length - 1] === this && !panel.contains(e.target as Node) && !(e.target as Element).closest?.('[data-notify3-keep]')) this.initialFocus().focus({ preventScroll: true });
        });
    }

    private trapTab(k: KeyboardEvent): void {
        const list = Array.from(this.el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => !(n as HTMLInputElement).disabled && !n.closest('[hidden]'));
        // A radio group is one tab stop: keep only the checked radio, or the first one.
        const tabbable = list.filter((n) => !(n instanceof HTMLInputElement && n.type === 'radio') || n.checked || !list.some((r) => r !== n && r instanceof HTMLInputElement && r.name === n.name && (r.checked || list.indexOf(r) < list.indexOf(n))));
        if (!tabbable.length) return k.preventDefault();
        const first = tabbable[0]!;
        const last = tabbable[tabbable.length - 1]!;
        const active = document.activeElement;
        if (k.shiftKey && (active === first || active === this.el)) {
            k.preventDefault();
            last.focus();
        } else if (!k.shiftKey && active === last) {
            k.preventDefault();
            first.focus();
        }
    }

    private finish(result: DialogResult): void {
        if (this.closed) return;
        this.closed = true;
        clearTimeout(this.timer);
        this.cleanups.forEach((c) => c());
        this.cleanups = [];
        stack.splice(stack.indexOf(this), 1);
        refreshInert();
        if (!stack.length) lockScroll(false);
        const root = this.root;
        root.classList.add('is-leaving');
        // Back to the element that opened it, unless that is gone or under another open dialog.
        const top = stack[stack.length - 1];
        if (this.opener?.isConnected && !this.opener.closest('.modal:not(.show)') && (!top || top.el.contains(this.opener))) this.opener.focus({ preventScroll: true });
        else if (top) top.initialFocus().focus({ preventScroll: true });
        afterMotion(this.el, () => root.remove(), 300);
        this.done(result);
    }
}

export function dialog<V = unknown>(options: DialogOptions | string): Promise<DialogResult<V>> {
    const o = typeof options === 'string' ? { title: options } : options;
    return new Dialog(o).result as Promise<DialogResult<V>>;
}

const opts = (o: DialogOptions | string): DialogOptions => (typeof o === 'string' ? { title: o } : o);

/** One OK button; resolves `true` when it is pressed, `false` when dismissed. */
export const alert = (o: DialogOptions | string): Promise<boolean> => dialog({ showCancel: false, ...opts(o) }).then((r) => r.isConfirmed);

/** Confirm and Cancel; resolves `true` or `false`. */
export function confirm(o: DialogOptions | string): Promise<boolean> {
    const op = opts(o);
    return dialog({ icon: op.danger ? 'warning' : 'question', showCancel: true, confirmText: strings(op.locale).confirm, ...op }).then((r) => r.isConfirmed);
}

/** An input with Confirm and Cancel; resolves the value, or `null` when dismissed. */
export function prompt(o: DialogOptions | string): Promise<InputValue | null> {
    const op = opts(o);
    return dialog<InputValue>({ input: 'text', showCancel: true, ...op }).then((r) => (r.isConfirmed ? (r.value ?? '') : null));
}

const top = (): Dialog | undefined => stack[stack.length - 1];
/** Closes the top dialog (dismiss: `programmatic` unless the result says otherwise). */
export const closeDialog = (result?: Partial<DialogResult>): void => top()?.close(result);
export const showLoading = (): void => top()?.showLoading();
export const hideLoading = (): void => top()?.hideLoading();
export const isDialogOpen = (): boolean => stack.length > 0;
