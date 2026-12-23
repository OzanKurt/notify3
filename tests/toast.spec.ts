import { notify3 } from '../src';
import { flush, pointer, setup, toasts } from './helpers';

setup();

describe('toasts', () => {
    beforeEach(() => vi.useFakeTimers());

    it('shows each type with its icon, title and text message', () => {
        notify3.success('Saved', { title: 'Profile' });
        notify3.error('Failed');
        notify3.warning('Careful');
        notify3.info('FYI');
        notify3.loading('Working');
        const [loading, info, warning, error, success] = toasts();
        expect(success!.className).toContain('notify3--success');
        expect(success!.querySelector('.notify3__title')!.textContent).toBe('Profile');
        expect(success!.querySelector('.notify3__message')!.textContent).toBe('Saved');
        expect(success!.querySelector('.notify3__svg--success')).not.toBeNull();
        expect(error!.querySelector('.notify3__svg--error')).not.toBeNull();
        expect(warning!.querySelector('.notify3__svg--warning')).not.toBeNull();
        expect(info!.querySelector('.notify3__svg--info')).not.toBeNull();
        expect(loading!.querySelector('.notify3__svg--loading')).not.toBeNull();
        expect(loading!.getAttribute('aria-busy')).toBe('true');
    });

    it('treats the message as text and renders html only when asked', () => {
        notify3.info('<img src=x onerror=alert(1)>');
        expect(toasts()[0]!.querySelector('img')).toBeNull();
        expect(toasts()[0]!.querySelector('.notify3__message')!.textContent).toBe('<img src=x onerror=alert(1)>');
        notify3.toast({ html: '<b>bold</b>' });
        expect(toasts()[0]!.querySelector('b')!.textContent).toBe('bold');
    });

    it('takes icon false, iconHtml markup or an element', () => {
        notify3.success('a', { icon: false });
        expect(toasts()[0]!.querySelector('.notify3__icon')).toBeNull();
        notify3.info('b', { iconHtml: '<svg class="mine"></svg>' });
        expect(toasts()[0]!.querySelector('svg.mine')).not.toBeNull();
        const span = document.createElement('span');
        notify3.info('c', { icon: span });
        expect(toasts()[0]!.querySelector('.notify3__icon')!.firstChild).toBe(span);
    });

    it('closes after its duration and resolves its promise; 0 stays', async () => {
        const t = notify3.success('x', { duration: 1000 });
        const sticky = notify3.info('y', { duration: 0 });
        let closed = false;
        void t.promise.then(() => (closed = true));
        vi.advanceTimersByTime(999);
        expect(toasts()).toHaveLength(2);
        vi.advanceTimersByTime(1);
        await flush();
        expect(closed).toBe(true);
        expect(toasts()).toHaveLength(1);
        vi.advanceTimersByTime(60_000);
        expect(toasts()[0]!.id).toBe(sticky.id);
    });

    it('puts toasts into one region per position, newest on top unless configured', () => {
        notify3.info('a');
        notify3.info('b');
        notify3.info('c', { position: 'bottom-center' });
        const top = document.querySelector('.notify3__region[data-position="top-right"]')!;
        expect([...top.children].map((n) => n.textContent)).toEqual(['b', 'a']);
        expect(document.querySelector('.notify3__region[data-position="bottom-center"]')!.textContent).toContain('c');
        notify3.clear();
        notify3.configure({ newestOnTop: false });
        notify3.info('a');
        notify3.info('b');
        expect([...document.querySelector('.notify3__region')!.children].map((n) => n.textContent)).toEqual(['a', 'b']);
    });

    it('updates a toast with the same id instead of stacking', () => {
        const a = notify3.info('first', { id: 'upload' });
        const b = notify3.success('done', { id: 'upload' });
        expect(b).toBe(a);
        expect(toasts()).toHaveLength(1);
        expect(toasts()[0]!.className).toContain('notify3--success');
        expect(toasts()[0]!.textContent).toContain('done');
    });

    it('queues toasts beyond maxVisible and shows them as others close', async () => {
        notify3.configure({ maxVisible: 2 });
        const a = notify3.info('a', { duration: 0 });
        notify3.info('b', { duration: 0 });
        const c = notify3.info('c', { duration: 0 });
        expect(toasts()).toHaveLength(2);
        expect(c.el).toBeNull();
        a.close();
        await flush();
        expect(toasts().map((t) => t.textContent)).toEqual(['c', 'b']);
    });

    it('pauses on hover, on focus inside and while the window is blurred', () => {
        notify3.info('x', { duration: 1000 });
        const t = toasts()[0]!;
        vi.advanceTimersByTime(500);
        t.dispatchEvent(new MouseEvent('mouseenter'));
        expect(t.classList.contains('is-paused')).toBe(true);
        vi.advanceTimersByTime(5000);
        expect(toasts()).toHaveLength(1);
        t.dispatchEvent(new MouseEvent('mouseleave'));
        t.dispatchEvent(new FocusEvent('focusin'));
        vi.advanceTimersByTime(5000);
        expect(toasts()).toHaveLength(1);
        t.dispatchEvent(new FocusEvent('focusout'));
        window.dispatchEvent(new Event('blur'));
        vi.advanceTimersByTime(5000);
        expect(toasts()).toHaveLength(1);
        window.dispatchEvent(new Event('focus'));
        vi.advanceTimersByTime(499);
        expect(toasts()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(toasts()).toHaveLength(0);
    });

    it('closes with the close button and with Escape inside it', () => {
        notify3.info('a');
        notify3.info('b');
        const close = toasts()[0]!.querySelector<HTMLButtonElement>('.notify3__close')!;
        expect(close.getAttribute('aria-label')).toBe('Close notification');
        close.click();
        expect(toasts().map((t) => t.textContent)).toEqual(['a']);
        toasts()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(toasts()).toHaveLength(0);
    });

    it('runs actions, closes unless told not to, and runs onClick for the body', () => {
        const undo = vi.fn();
        const keep = vi.fn();
        const body = vi.fn();
        notify3.info('Deleted', {
            onClick: body,
            actions: [
                { label: 'Undo', onClick: undo, variant: 'primary' },
                { label: 'Details', onClick: keep, closes: false },
            ],
        });
        const [undoBtn, detailsBtn] = toasts()[0]!.querySelectorAll<HTMLButtonElement>('.notify3__actions button');
        expect(undoBtn!.className).toContain('notify3__btn--primary');
        detailsBtn!.click();
        expect(keep).toHaveBeenCalledOnce();
        expect(toasts()).toHaveLength(1);
        toasts()[0]!.querySelector<HTMLElement>('.notify3__message')!.click();
        expect(body).toHaveBeenCalledOnce();
        undoBtn!.click();
        expect(undo).toHaveBeenCalledOnce();
        expect(toasts()).toHaveLength(0);
    });

    it('announces through a polite live region, errors through an assertive one', () => {
        notify3.success('Saved', { title: 'Profile' });
        vi.advanceTimersByTime(100);
        expect(document.querySelector('[aria-live="polite"]')!.textContent).toBe('Profile. Saved');
        notify3.error('Failed');
        vi.advanceTimersByTime(100);
        expect(document.querySelector('[aria-live="assertive"]')!.textContent).toBe('Failed');
        // Toasts themselves never take focus.
        expect(document.activeElement).toBe(document.body);
    });

    it('morphs one toast from loading to success with promise()', async () => {
        let done!: (v: string) => void;
        const p = new Promise<string>((r) => (done = r));
        const out = notify3.promise(p, { loading: 'Saving', success: (v) => `Saved ${v}`, error: 'Failed' });
        expect(out).toBe(p);
        expect(toasts()[0]!.className).toContain('notify3--loading');
        vi.advanceTimersByTime(60_000);
        expect(toasts()).toHaveLength(1);
        done('draft');
        await flush();
        expect(toasts()).toHaveLength(1);
        expect(toasts()[0]!.className).toContain('notify3--success');
        expect(toasts()[0]!.textContent).toContain('Saved draft');
        vi.advanceTimersByTime(5000);
        expect(toasts()).toHaveLength(0);
    });

    it('turns the promise toast into an error on rejection', async () => {
        const p = Promise.reject(new Error('nope'));
        notify3.promise(p, { loading: 'Saving', error: (e) => ({ title: 'Failed', message: (e as Error).message }) }).catch(() => {});
        await flush();
        expect(toasts()[0]!.className).toContain('notify3--error');
        expect(toasts()[0]!.textContent).toContain('nope');
    });

    it('shows a progress bar only for timed toasts', () => {
        notify3.info('a', { duration: 3000 });
        expect(toasts()[0]!.querySelector('.notify3__progress')).not.toBeNull();
        expect(toasts()[0]!.style.getPropertyValue('--n3-duration')).toBe('3000ms');
        notify3.info('b', { duration: 0 });
        expect(toasts()[0]!.querySelector('.notify3__progress')).toBeNull();
        notify3.info('c', { progress: false });
        expect(toasts()[0]!.querySelector('.notify3__progress')).toBeNull();
    });

    it('applies configure() defaults and clears everything with clear()', () => {
        notify3.configure({ position: 'bottom-left', closeButton: false });
        notify3.info('a');
        expect(document.querySelector('.notify3__region')!.getAttribute('data-position')).toBe('bottom-left');
        expect(toasts()[0]!.querySelector('.notify3__close')).toBeNull();
        notify3.configure({ closeButton: undefined });
        notify3.clear();
        expect(toasts()).toHaveLength(0);
        expect(document.querySelector('.notify3__region')).toBeNull();
    });

    it('dismisses on a touch swipe past the threshold but not on a short one or a mouse drag', () => {
        notify3.info('a');
        const t = toasts()[0]!;
        pointer(t, 'pointerdown', 100);
        pointer(t, 'pointermove', 130);
        pointer(t, 'pointerup', 130);
        expect(toasts()).toHaveLength(1);
        pointer(t, 'pointerdown', 100, 'mouse');
        pointer(t, 'pointermove', 400, 'mouse');
        pointer(t, 'pointerup', 400, 'mouse');
        expect(toasts()).toHaveLength(1);
        pointer(t, 'pointerdown', 100);
        pointer(t, 'pointermove', 260);
        pointer(t, 'pointerup', 260);
        expect(toasts()).toHaveLength(0);
    });

    it('localizes the region and close labels', () => {
        document.documentElement.lang = 'tr';
        notify3.info('a');
        expect(document.querySelector('.notify3__region')!.getAttribute('aria-label')).toBe('Bildirimler');
        expect(toasts()[0]!.querySelector('.notify3__close')!.getAttribute('aria-label')).toBe('Bildirimi kapat');
    });
});
