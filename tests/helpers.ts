import { notify3 } from '../src';

/** jsdom reports an unfocused document, which would pause every toast at once. */
export function setup(): void {
    beforeEach(() => {
        vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    });
    afterEach(() => {
        while (notify3.isDialogOpen()) notify3.closeDialog();
        notify3.clear();
        if (vi.isFakeTimers()) vi.runOnlyPendingTimers();
        vi.useRealTimers();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
        document.documentElement.removeAttribute('style');
        document.documentElement.lang = '';
        notify3.configure({ maxVisible: undefined, newestOnTop: undefined, locale: undefined, messages: undefined, duration: undefined, position: undefined });
    });
}

export const toasts = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('.notify3'));
export const panel = (): HTMLElement => {
    const all = document.querySelectorAll<HTMLElement>('.notify3__dialog:not(.is-leaving) .notify3__panel');
    return all[all.length - 1]!;
};
export const button = (kind: 'confirm' | 'deny' | 'cancel'): HTMLButtonElement => panel().querySelector<HTMLButtonElement>(`.notify3__${kind}`)!;
export const key = (target: Element, k: string, init: KeyboardEventInit = {}): boolean => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
export const flush = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
};
export function pointer(target: Element, type: string, x: number, pointerType = 'touch'): void {
    const e = new MouseEvent(type, { bubbles: true, clientX: x });
    Object.defineProperties(e, { pointerId: { value: 1 }, pointerType: { value: pointerType } });
    target.dispatchEvent(e);
}
