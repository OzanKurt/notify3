import { Swal } from '../src/compat/swal';
import { toastr } from '../src/compat/toastr';
import { notify3 } from '../src';
import { button, flush, panel, setup, toasts } from './helpers';

setup();

describe('Swal compat', () => {
    it('maps fire() options onto a dialog and resolves the SweetAlert2 result shape', async () => {
        const p = Swal.fire({ title: 'Delete?', text: 'Gone for good', icon: 'warning', showCancelButton: true, confirmButtonText: 'Yes', cancelButtonText: 'No', showDenyButton: true, denyButtonText: 'Maybe' });
        expect(panel().querySelector('.notify3__dialog-icon--warning')).not.toBeNull();
        expect(button('confirm').textContent).toBe('Yes');
        expect(button('cancel').textContent).toBe('No');
        expect(button('deny').textContent).toBe('Maybe');
        button('confirm').click();
        expect(await p).toMatchObject({ isConfirmed: true, isDenied: false, isDismissed: false });
    });

    it('takes the (title, text, icon) shorthand and dismiss reasons compare with DismissReason', async () => {
        const p = Swal.fire('Hello', 'World', 'info');
        expect(panel().textContent).toContain('World');
        panel().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect((await p).dismiss).toBe(Swal.DismissReason.esc);
    });

    it('maps input, inputValidator, preConfirm and mixin defaults', async () => {
        const Ask = Swal.mixin({ input: 'text', showCancelButton: true });
        const p = Ask.fire({ title: 'Name', inputValidator: (v) => (v ? null : 'Required'), preConfirm: (v) => String(v).toUpperCase() });
        button('confirm').click();
        await flush();
        expect(panel().querySelector('.notify3__error')!.textContent).toBe('Required');
        panel().querySelector('input')!.value = 'ada';
        button('confirm').click();
        expect(await p).toMatchObject({ isConfirmed: true, value: 'ADA' });
    });

    it('turns toast: true into a notify3 toast', async () => {
        void Swal.fire({ toast: true, position: 'bottom-end', icon: 'success', title: 'Saved', timer: 3000 });
        expect(toasts()[0]!.className).toContain('notify3--success');
        expect(document.querySelector('.notify3__region')!.getAttribute('data-position')).toBe('bottom-right');
        expect(notify3.isDialogOpen()).toBe(false);
    });
});

describe('toastr compat', () => {
    afterEach(() => {
        toastr.options = {};
    });

    it('success(message, title, options) with toastr option names', () => {
        toastr.options.positionClass = 'toast-bottom-left';
        toastr.success('Saved', 'Profile', { timeOut: 0, closeButton: false, progressBar: false });
        const t = toasts()[0]!;
        expect(t.className).toContain('notify3--success');
        expect(t.querySelector('.notify3__title')!.textContent).toBe('Profile');
        expect(t.querySelector('.notify3__close')).toBeNull();
        expect(document.querySelector('.notify3__region')!.getAttribute('data-position')).toBe('bottom-left');
    });

    it('escapes messages unless escapeHtml is false, dedupes with preventDuplicates, closes on tap', () => {
        toastr.error('<b>x</b>');
        expect(toasts()[0]!.querySelector('b')).toBeNull();
        toastr.info('<b>y</b>', undefined, { escapeHtml: false });
        expect(toasts()[0]!.querySelector('b')).not.toBeNull();
        toastr.clear();
        toastr.options.preventDuplicates = true;
        toastr.warning('Same');
        toastr.warning('Same');
        expect(toasts()).toHaveLength(1);
        const onclick = vi.fn();
        toastr.options.onclick = onclick;
        toastr.info('Tap me');
        toasts()[0]!.querySelector<HTMLElement>('.notify3__message')!.click();
        expect(onclick).toHaveBeenCalledOnce();
        expect(toasts()).toHaveLength(1);
    });
});

describe('browser events (Livewire)', () => {
    it('shows a toast for a notify3 window event, object or Livewire array detail', () => {
        const stop = notify3.listen();
        window.dispatchEvent(new CustomEvent('notify3', { detail: { type: 'success', message: 'From Livewire' } }));
        window.dispatchEvent(new CustomEvent('notify3', { detail: [{ type: 'error', message: 'Array form' }] }));
        expect(toasts().map((t) => t.textContent)).toEqual(['Array form', 'From Livewire']);
        stop();
        window.dispatchEvent(new CustomEvent('notify3', { detail: { message: 'ignored' } }));
        expect(toasts()).toHaveLength(2);
    });
});
