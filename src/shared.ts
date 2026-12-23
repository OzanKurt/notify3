import { messages as builtIn, type Messages } from './i18n';
import type { GlobalOptions } from './types';

export const config: GlobalOptions = {};

/** Defaults for every later toast (and the locale and messages of dialogs). Merges into the current ones. */
export function configure(options: GlobalOptions): void {
    Object.assign(config, options);
}

export function localeOf(locale?: string): string {
    return locale ?? config.locale ?? (document.documentElement.lang || navigator.language || 'en');
}

export function strings(locale?: string): Messages {
    return { ...builtIn(localeOf(locale)), ...config.messages };
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
}

export type Cleanup = () => void;

/** addEventListener that returns its own removal, so every owner can drop all of its listeners at once. */
export function on(target: EventTarget, type: string, fn: (e: Event) => void, opts?: AddEventListenerOptions | boolean): Cleanup {
    target.addEventListener(type, fn, opts);
    return () => target.removeEventListener(type, fn, opts);
}

/** No matchMedia (jsdom, old engines) counts as reduced motion: nothing waits for an animation that never runs. */
export const reducedMotion = (): boolean => !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs `done` after the element's CSS transition or animation ends, or at once under reduced motion. */
export function afterMotion(node: HTMLElement, done: () => void, fallback = 450): void {
    if (reducedMotion()) return done();
    let finished = false;
    const finish = (): void => {
        if (finished) return;
        finished = true;
        off1();
        off2();
        clearTimeout(t);
        done();
    };
    const off1 = on(node, 'transitionend', (e) => e.target === node && finish());
    const off2 = on(node, 'animationend', (e) => e.target === node && finish());
    const t = setTimeout(finish, fallback);
}

let uid = 0;
export const nextId = (prefix: string): string => `notify3-${prefix}-${++uid}`;
