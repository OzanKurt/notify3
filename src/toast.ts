import { renderIcon } from './icons';
import { afterMotion, config, el, nextId, on, strings, type Cleanup } from './shared';
import type { Position, ToastHandle, ToastOptions, ToastType } from './types';

const TYPES: readonly ToastType[] = ['success', 'error', 'warning', 'info', 'loading'];
const GLOBAL_ONLY = ['maxVisible', 'newestOnTop', 'locale', 'messages'];
const DEFAULTS = { position: 'top-right' as Position, progress: true, pauseOnHover: true, pauseOnBlur: true, closeButton: true, swipe: true };

const visible: Toast[] = [];
const queue: Toast[] = [];
const regions = new Map<string, HTMLElement>();
let live: { polite: HTMLElement; assertive: HTMLElement } | null = null;
// When the regions went into the page: text written sooner is skipped by screen readers.
let liveAt = 0;
const SETTLE = 150;
let windowCleanups: Cleanup[] = [];

type Resolved = typeof DEFAULTS & ToastOptions & { duration: number };

function resolve(input: ToastOptions): Resolved {
    // Undefined values (from compat layers, or a cleared option) fall through to the defaults.
    const defined = (x: object): object => Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== undefined && !GLOBAL_ONLY.includes(k)));
    const o = { ...DEFAULTS, ...defined(config), ...defined(input) } as Resolved;
    // A loading toast waits for its update; a global duration does not apply to it.
    o.duration = input.duration ?? (o.type === 'loading' ? 0 : (config.duration ?? 5000));
    return o;
}

function region(position: Position): HTMLElement {
    let r = regions.get(position);
    if (!r || !r.isConnected) {
        r = el('section', 'notify3__region');
        r.dataset.position = position;
        r.setAttribute('aria-label', strings().region);
        // Stays reachable while a dialog makes the rest of the page inert.
        r.dataset.notify3Keep = '';
        document.body.append(r);
        regions.set(position, r);
    }
    return r;
}

/**
 * Toasts are announced through two persistent live regions: a live region added together with its text is often not
 * read. Returns true when the regions were just (re)created.
 */
function liveRegions(): boolean {
    if (live?.polite.isConnected) return false;
    const make = (mode: string): HTMLElement => {
        const n = el('div', 'notify3__sr');
        n.setAttribute('aria-live', mode);
        n.setAttribute('aria-atomic', 'false');
        n.dataset.notify3Keep = '';
        document.body.append(n);
        return n;
    };
    live = { polite: make('polite'), assertive: make('assertive') };
    liveAt = Date.now();
    return true;
}

// Created as soon as there is a body, so the first toast (often a flashed one at page load) lands in a region that
// screen readers already watch.
if (typeof document !== 'undefined') {
    if (document.body) liveRegions();
    else document.addEventListener('DOMContentLoaded', () => liveRegions(), { once: true });
}

// Messages for regions inserted less than SETTLE ms ago wait, in order, so the regions are registered before text
// goes in. This covers regions made at module load too: a flashed toast often runs in the same tick as the import.
let pending: [string, boolean][] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let run = 0;

function announce(text: string, assertive: boolean): void {
    const fresh = liveRegions();
    pending.push([text, assertive]);
    // Already waiting on the current regions; new regions restart the wait and the old timer is ignored.
    if (timer !== undefined && !fresh) return;
    const wait = liveAt + SETTLE - Date.now();
    if (wait <= 0) return flush();
    const id = ++run;
    timer = setTimeout(() => id === run && flush(), wait);
}

function flush(): void {
    timer = undefined;
    run++;
    const list = pending;
    pending = [];
    list.forEach(([t, a]) => write(t, a));
}

function write(text: string, assertive: boolean): void {
    // Each message is its own node: a second toast right after the first adds to the region instead of replacing
    // the text before it is read. Old nodes go once a screen reader has had time to read them.
    const line = el('div', undefined, text);
    (assertive ? live!.assertive : live!.polite).append(line);
    setTimeout(() => line.remove(), 7000);
}

// Content fields: a new type or a new toast with the same id replaces them instead of keeping the old ones.
const CONTENT = { title: undefined, message: undefined, html: undefined, icon: undefined, iconHtml: undefined };
// Where focus was before it entered a toast, to return it when that toast closes.
let returnFocus: HTMLElement | null = null;

function bindWindow(): void {
    if (windowCleanups.length) return;
    windowCleanups = [on(window, 'blur', () => visible.forEach((t) => t.opts.pauseOnBlur && t.pause('blur'))), on(window, 'focus', () => visible.forEach((t) => t.resume('blur')))];
}

function pump(): void {
    const max = config.maxVisible ?? 5;
    while (queue.length && visible.filter((t) => !t.closing).length < max) queue.shift()!.show();
    if (!visible.length) {
        windowCleanups.forEach((c) => c());
        windowCleanups = [];
    }
}

class Toast implements ToastHandle {
    readonly id: string;
    el: HTMLElement | null = null;
    opts: Resolved;
    closing = false;
    readonly promise: Promise<void>;
    private input: ToastOptions;
    private done!: () => void;
    private cleanups: Cleanup[] = [];
    private timer: ReturnType<typeof setTimeout> | undefined;
    private remaining = 0;
    private startedAt = 0;
    private pauses = new Set<string>();

    constructor(input: ToastOptions) {
        this.input = { ...input };
        this.opts = resolve(this.input);
        this.id = input.id ?? nextId('toast');
        this.promise = new Promise((r) => (this.done = r));
    }

    show(): void {
        const root = el('div');
        // A user id can hold anything and can be reused while the old toast is still leaving: keep it out of the DOM id.
        root.id = this.input.id ? nextId('toast') : this.id;
        root.dataset.notify3Id = this.id;
        this.el = root;
        visible.push(this);
        this.place();
        this.paint();
        this.bind(root);
        bindWindow();
        if (this.opts.pauseOnBlur && !document.hasFocus()) this.pause('blur');
        this.startTimer();
        this.announce();
    }

    update(options: Partial<ToastOptions>): ToastHandle {
        if (this.closing) return this;
        // A new type without a duration takes that type's default (a finished loading toast starts its timer).
        // A new type with new content replaces all of it; a bare type change keeps the text.
        const retyped = options.type && options.type !== this.input.type && Object.keys(CONTENT).some((k) => k in options);
        if (retyped && !('duration' in options)) delete this.input.duration;
        const moved = options.position && options.position !== this.opts.position;
        Object.assign(this.input, retyped ? CONTENT : {}, options);
        this.opts = resolve(this.input);
        if (!this.el) return this;
        if (moved) this.place();
        this.paint();
        this.startTimer();
        this.announce();
        return this;
    }

    close(): void {
        if (this.closing) return;
        this.closing = true;
        clearTimeout(this.timer);
        const queued = queue.indexOf(this);
        if (queued >= 0) {
            queue.splice(queued, 1);
            return this.finish();
        }
        this.cleanups.forEach((c) => c());
        this.cleanups = [];
        const root = this.el;
        if (!root) return this.finish();
        if (root.contains(document.activeElement)) {
            // Keyboard users stay in the stack: the next toast's first button, else where they came from.
            const next = visible.find((t) => t !== this && !t.closing && t.el)?.el?.querySelector<HTMLElement>('button');
            (next ?? (returnFocus?.isConnected ? returnFocus : null))?.focus({ preventScroll: true });
        }
        // Fix the height so the leaving transition can collapse it and the stack slides up smoothly.
        root.style.height = `${root.offsetHeight}px`;
        void root.offsetHeight;
        root.classList.add('is-leaving');
        pump();
        afterMotion(root, () => {
            const r = root.parentElement;
            root.remove();
            if (r && !r.children.length) r.remove();
            visible.splice(visible.indexOf(this), 1);
            this.finish();
            pump();
        });
    }

    pause(reason: string): void {
        this.pauses.add(reason);
        this.el?.classList.add('is-paused');
        if (this.timer === undefined) return;
        clearTimeout(this.timer);
        this.timer = undefined;
        this.remaining -= Date.now() - this.startedAt;
    }

    resume(reason: string): void {
        this.pauses.delete(reason);
        if (this.pauses.size || this.closing) return;
        this.el?.classList.remove('is-paused');
        this.run();
    }

    private finish(): void {
        this.opts.onClose?.(this);
        this.done();
    }

    private place(): void {
        const r = region(this.opts.position);
        const newestOnTop = config.newestOnTop ?? true;
        const old = this.el!.parentElement;
        if (newestOnTop) r.prepend(this.el!);
        else r.append(this.el!);
        if (old && old !== r && !old.children.length) old.remove();
    }

    private startTimer(): void {
        clearTimeout(this.timer);
        this.timer = undefined;
        this.remaining = this.opts.duration;
        this.run();
    }

    private run(): void {
        if (!this.remaining || this.pauses.size || this.closing || this.timer !== undefined) return;
        this.startedAt = Date.now();
        this.timer = setTimeout(() => this.close(), Math.max(0, this.remaining));
    }

    private announce(): void {
        const o = this.opts;
        const body = o.html != null ? this.el!.querySelector('.notify3__message')?.textContent : o.message;
        const text = [o.title, body].filter(Boolean).join('. ');
        if (text) announce(text, o.type === 'error');
    }

    /** Builds the content from the options; listeners live on the root, so repainting keeps them. */
    private paint(): void {
        const o = this.opts;
        const m = strings();
        const root = this.el!;
        root.className = `notify3${o.type ? ` notify3--${o.type}` : ''}${o.className ? ` ${o.className}` : ''}`;
        root.classList.toggle('is-paused', this.pauses.size > 0);
        root.classList.toggle('is-clickable', !!o.onClick);
        root.style.setProperty('--n3-duration', `${o.duration}ms`);
        root.textContent = '';

        const icon = el('div', 'notify3__icon');
        if (renderIcon(icon, o.icon === undefined ? o.type : o.icon, TYPES, o.iconHtml)) root.append(icon);
        const content = el('div', 'notify3__content');
        if (o.title) content.append(el('div', 'notify3__title', o.title));
        if (o.html != null || o.message) {
            const msg = el('div', 'notify3__message');
            if (o.html != null) msg.innerHTML = o.html;
            else msg.textContent = o.message!;
            content.append(msg);
        }
        if (o.type === 'loading') root.setAttribute('aria-busy', 'true');
        else root.removeAttribute('aria-busy');
        if (o.actions?.length) {
            const bar = el('div', 'notify3__actions');
            o.actions.forEach((a, i) => {
                const b = el('button', `notify3__btn notify3__btn--${a.variant ?? 'default'}`, a.label);
                b.type = 'button';
                b.dataset.action = String(i);
                bar.append(b);
            });
            content.append(bar);
        }
        root.append(content);
        if (o.closeButton) {
            const x = el('button', 'notify3__close');
            x.type = 'button';
            x.setAttribute('aria-label', m.closeToast);
            x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
            root.append(x);
        }
        if (o.progress && o.duration > 0) {
            const bar = el('div', 'notify3__progress');
            bar.setAttribute('aria-hidden', 'true');
            bar.append(el('span'));
            root.append(bar);
        }
    }

    private bind(root: HTMLElement): void {
        const add = (target: EventTarget, type: string, fn: (e: Event) => void): void => void this.cleanups.push(on(target, type, fn));
        add(root, 'click', (e) => {
            const b = (e.target as Element).closest('button');
            if (b?.classList.contains('notify3__close')) return this.close();
            if (b?.dataset.action) {
                const a = this.opts.actions?.[Number(b.dataset.action)];
                a?.onClick?.(this, e as MouseEvent);
                if (a?.closes !== false) this.close();
                return;
            }
            if (!b && !this.swiped) this.opts.onClick?.(this, e as MouseEvent);
        });
        add(root, 'mouseenter', () => this.opts.pauseOnHover && this.pause('hover'));
        add(root, 'mouseleave', () => this.resume('hover'));
        // Keyboard users get the same time as mouse users: the timer stops while focus is inside.
        add(root, 'focusin', (e) => {
            const from = (e as FocusEvent).relatedTarget as HTMLElement | null;
            if (from && !from.closest('.notify3__region')) returnFocus = from;
            this.pause('focus');
        });
        add(root, 'focusout', (e) => !root.contains((e as FocusEvent).relatedTarget as Node | null) && this.resume('focus'));
        add(root, 'keydown', (e) => {
            if ((e as KeyboardEvent).key !== 'Escape') return;
            e.stopPropagation();
            this.close();
        });
        this.bindSwipe(root, add);
    }

    private swiped = false;

    private bindSwipe(root: HTMLElement, add: (t: EventTarget, type: string, fn: (e: Event) => void) => void): void {
        let start: { id: number; x: number } | null = null;
        let dx = 0;
        add(root, 'pointerdown', (e) => {
            const p = e as PointerEvent;
            this.swiped = false;
            if (!this.opts.swipe || p.pointerType === 'mouse' || (p.target as Element).closest('button')) return;
            start = { id: p.pointerId, x: p.clientX };
            dx = 0;
            root.setPointerCapture?.(p.pointerId);
            root.classList.add('is-dragging');
        });
        add(root, 'pointermove', (e) => {
            const p = e as PointerEvent;
            if (!start || p.pointerId !== start.id) return;
            dx = p.clientX - start.x;
            root.style.transform = `translateX(${dx}px)`;
            root.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / (root.offsetWidth || 300)));
        });
        const end = (e: Event): void => {
            const p = e as PointerEvent;
            if (!start || p.pointerId !== start.id) return;
            start = null;
            root.classList.remove('is-dragging');
            if (Math.abs(dx) > Math.min(100, (root.offsetWidth || 300) * 0.4)) {
                this.swiped = true;
                root.style.setProperty('--n3-swipe', `${dx > 0 ? 100 : -100}%`);
                root.classList.add('is-swiped');
                this.close();
            } else {
                this.swiped = Math.abs(dx) > 6;
                root.style.transform = '';
                root.style.opacity = '';
            }
        };
        add(root, 'pointerup', end);
        add(root, 'pointercancel', end);
    }
}

function find(id: string): Toast | undefined {
    return [...visible, ...queue].find((t) => t.id === id && !t.closing);
}

export function toast(options: ToastOptions | string): ToastHandle {
    const o = typeof options === 'string' ? { message: options } : options;
    const existing = o.id ? find(o.id) : undefined;
    if (existing) return existing.update({ ...CONTENT, ...o });
    const t = new Toast(o);
    queue.push(t);
    pump();
    return t;
}

export type Shortcut = (message: string, options?: ToastOptions) => ToastHandle;
export const shortcut =
    (type: ToastType): Shortcut =>
    (message, options) =>
        toast({ ...options, type, message });

type Message<T> = string | ToastOptions | ((value: T) => string | ToastOptions);
export interface PromiseMessages<T> {
    loading: string | ToastOptions;
    success?: Message<T>;
    error?: Message<unknown>;
}

const toOptions = <T>(m: Message<T>, v: T): ToastOptions => {
    const r = typeof m === 'function' ? m(v) : m;
    return typeof r === 'string' ? { message: r } : r;
};

/** One toast that shows `loading`, then turns into `success` or `error` when the promise settles. Returns the promise. */
export function promise<T>(p: Promise<T>, msgs: PromiseMessages<T>, options: ToastOptions = {}): Promise<T> {
    const t = toast({ ...options, ...toOptions(msgs.loading, undefined), type: 'loading', duration: 0 });
    const settle = (type: 'success' | 'error', m: Message<never> | undefined, v: unknown): void => {
        if (m === undefined) t.close();
        // The loading text and icon never carry over; the shared options do.
        else t.update({ ...CONTENT, title: options.title, message: options.message, html: options.html, icon: options.icon, iconHtml: options.iconHtml, duration: options.duration, ...toOptions(m as Message<unknown>, v), type });
    };
    p.then(
        (v) => settle('success', msgs.success as Message<never>, v),
        (e) => settle('error', msgs.error as Message<never>, e),
    );
    return p;
}

/** Closes every toast and empties the queue. */
export function clearToasts(): void {
    queue.slice().forEach((t) => t.close());
    visible.slice().forEach((t) => t.close());
}
