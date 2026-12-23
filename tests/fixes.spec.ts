import { notify3 } from '../src';
import { Swal } from '../src/compat/swal';
import { toastr } from '../src/compat/toastr';
import { notify3Plugin as alpinePlugin } from '../src/frameworks/alpine';
import { button, flush, key, panel, setup, toasts } from './helpers';

setup();

describe('review fixes', () => {
    it('I1: Swal.fire resolves value true on confirm, false on deny, the input value for prompts', async () => {
        let p = Swal.fire({ title: 'Delete?', showCancelButton: true, showDenyButton: true });
        button('confirm').click();
        expect(await p).toMatchObject({ isConfirmed: true, value: true });
        p = Swal.fire({ title: 'Delete?', showDenyButton: true });
        button('deny').click();
        expect(await p).toMatchObject({ isDenied: true, value: false });
        p = Swal.fire({ title: 'Name', input: 'text', inputValue: 'Ada' });
        button('confirm').click();
        expect((await p).value).toBe('Ada');
        p = Swal.fire({ title: 'Gone', showCancelButton: true });
        button('cancel').click();
        expect((await p).value).toBeUndefined();
    });

    it('I2: promise() and a type change do not keep the loading title and html', async () => {
        let done!: () => void;
        notify3.promise(new Promise<void>((r) => (done = r)), { loading: { title: 'Saving', html: '<b>wait</b>' }, success: 'Saved' });
        done();
        await flush();
        const t = toasts()[0]!;
        expect(t.className).toContain('notify3--success');
        expect(t.querySelector('.notify3__title')).toBeNull();
        expect(t.querySelector('b')).toBeNull();
        expect(t.querySelector('.notify3__message')!.textContent).toBe('Saved');
        const h = notify3.loading('Exporting', { title: 'Export' });
        h.update({ type: 'error', message: 'Failed' });
        expect(h.el!.querySelector('.notify3__title')).toBeNull();
    });

    it('I3: a dialog without a title still has an accessible name', () => {
        void notify3.dialog({ text: 'Session expired', icon: 'warning' });
        const d = panel();
        expect(document.getElementById(d.getAttribute('aria-labelledby')!)!.textContent).toBe('Session expired');
        notify3.closeDialog();
        void notify3.dialog({ icon: 'info', locale: 'tr' });
        expect(panel().getAttribute('aria-label')).toBe('Uyarı');
    });

    it('I4: toasts shown in quick succession are each announced', () => {
        vi.useFakeTimers();
        notify3.error('first');
        notify3.error('second');
        vi.advanceTimersByTime(200);
        expect(document.querySelector('[aria-live="assertive"]')!.textContent).toContain('first');
        expect(document.querySelector('[aria-live="assertive"]')!.textContent).toContain('second');
        vi.advanceTimersByTime(10_000);
        expect(document.querySelector('[aria-live="assertive"]')!.textContent).toBe('');
    });

    const modal = (): HTMLElement => {
        document.body.innerHTML = '<main id="page"></main><div class="modal show" id="m"><div class="modal-dialog"><button id="in">Open</button></div></div>';
        document.getElementById('in')!.focus();
        return document.getElementById('m')!;
    };

    it('I5: hiding the Bootstrap modal (native event) dismisses the dialog and unlocks the page', async () => {
        const m = modal();
        const p = notify3.confirm('Inside?');
        expect(document.getElementById('page')!.hasAttribute('inert')).toBe(true);
        m.dispatchEvent(new Event('hide.bs.modal'));
        expect(await p).toBe(false);
        expect(notify3.isDialogOpen()).toBe(false);
        expect(document.getElementById('page')!.hasAttribute('inert')).toBe(false);
        expect(document.documentElement.style.overflow).toBe('');
    });

    it('I5: a modal that loses .show by other means dismisses the dialog too', async () => {
        const m = modal();
        const p = notify3.dialog({ title: 'Inside?' });
        m.classList.remove('show');
        expect(await p).toMatchObject({ isDismissed: true, dismiss: 'programmatic' });
        expect(document.getElementById('page')!.hasAttribute('inert')).toBe(false);
    });

    it('I5: Bootstrap 4 jQuery hide events dismiss the dialog', async () => {
        const handlers: Record<string, () => void> = {};
        const jq = Object.assign(() => ({ on: (t: string, fn: () => void) => (handlers[t] = fn), off: (t: string) => delete handlers[t] }), {});
        (window as unknown as { jQuery?: unknown }).jQuery = jq;
        try {
            modal();
            const p = notify3.confirm('Inside?');
            expect(Object.keys(handlers).sort()).toEqual(['hidden.bs.modal', 'hide.bs.modal']);
            handlers['hide.bs.modal']!();
            expect(await p).toBe(false);
            expect(Object.keys(handlers)).toEqual([]);
        } finally {
            delete (window as unknown as { jQuery?: unknown }).jQuery;
        }
    });
});

describe('minor fixes', () => {
    it('M2/M3: user ids stay out of DOM ids', () => {
        notify3.info('a', { id: 'toastr:error::Some message' });
        expect(toasts()[0]!.id).not.toContain(' ');
        expect(toasts()[0]!.dataset.notify3Id).toBe('toastr:error::Some message');
    });

    it('M4: a string icon is a built-in name only; markup needs iconHtml; listen() drops html', () => {
        notify3.info('a', { icon: '<img src=x>' as never });
        expect(toasts()[0]!.querySelector('img')).toBeNull();
        notify3.info('b', { iconHtml: '<svg class="mine"></svg>' });
        expect(toasts()[0]!.querySelector('svg.mine')).not.toBeNull();
        const stop = notify3.listen();
        window.dispatchEvent(new CustomEvent('notify3', { detail: { message: 'x', html: '<img src=y>', iconHtml: '<img src=z>' } }));
        stop();
        expect(toasts()[0]!.querySelector('img')).toBeNull();
        expect(toasts()[0]!.textContent).toContain('x');
    });

    it('M5: Enter does not confirm without a confirm button', () => {
        void notify3.dialog({ title: 'x', input: 'text', showConfirm: false, showCancel: true });
        key(panel().querySelector('input')!, 'Enter');
        expect(notify3.isDialogOpen()).toBe(true);
    });

    it('M6: the timer waits while preConfirm is busy', async () => {
        vi.useFakeTimers();
        let release!: () => void;
        const p = notify3.dialog({ title: 'x', timer: 1000, preConfirm: () => new Promise<string>((r) => (release = () => r('ok'))) });
        vi.advanceTimersByTime(500);
        button('confirm').click();
        await flush();
        vi.advanceTimersByTime(5000);
        expect(notify3.isDialogOpen()).toBe(true);
        release();
        expect(await p).toMatchObject({ isConfirmed: true, value: 'ok' });
    });

    it('M7: closing the focused toast moves focus to the next toast, else back', () => {
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        notify3.info('a', { duration: 0 });
        notify3.info('b', { duration: 0 });
        const [b, a] = toasts();
        const closeB = b!.querySelector<HTMLButtonElement>('.notify3__close')!;
        closeB.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: outside }));
        closeB.focus();
        closeB.click();
        expect(document.activeElement).toBe(a!.querySelector('.notify3__close'));
        a!.querySelector<HTMLButtonElement>('.notify3__close')!.click();
        expect(document.activeElement).toBe(outside);
    });

    it('M12: a radio error marks the group', async () => {
        void notify3.prompt({ title: 'Size', input: 'radio', inputOptions: { s: 'S', l: 'L' }, validate: (v) => (v ? null : 'Pick one') });
        button('confirm').click();
        await flush();
        const group = panel().querySelector('[role=radiogroup]')!;
        expect(group.getAttribute('aria-invalid')).toBe('true');
        expect(group.getAttribute('aria-describedby')).toBe(panel().querySelector('.notify3__error')!.id);
    });

    it('M1/M2: toastr defaults to no close button and no progress bar; a duplicate is ignored, not refreshed', () => {
        vi.useFakeTimers();
        toastr.success('m');
        expect(toasts()[0]!.querySelector('.notify3__close')).toBeNull();
        expect(toasts()[0]!.querySelector('.notify3__progress')).toBeNull();
        toastr.clear();
        const a = toastr.info('Same', undefined, { preventDuplicates: true, timeOut: 1000 });
        vi.advanceTimersByTime(600);
        const b = toastr.info('Same', undefined, { preventDuplicates: true, timeOut: 1000 });
        expect(b).toBe(a);
        vi.advanceTimersByTime(400);
        expect(toasts()).toHaveLength(0);
    });

    it('M11: x-notify3-confirm on a form keeps the submitter', async () => {
        let directive!: (el: Element, d: { expression: string }, u: { evaluate: (e: string) => unknown; cleanup: (fn: () => void) => void }) => void;
        alpinePlugin({ magic: () => {}, directive: (_n, cb) => (directive = cb) });
        document.body.innerHTML = '<form><button name="action" value="archive">Archive</button></form>';
        const form = document.querySelector('form')!;
        const posted: (string | null)[] = [];
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            posted.push(String(new FormData(form, (e as SubmitEvent).submitter).get('action')));
        });
        directive(form, { expression: '' }, { evaluate: () => ({}), cleanup: () => {} });
        form.querySelector('button')!.click();
        expect(posted).toEqual([]);
        button('confirm').click();
        await flush();
        expect(posted).toEqual(['archive']);
    });
});
