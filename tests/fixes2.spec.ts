import { notify3 } from '../src';
import { Swal } from '../src/compat/swal';
import { toastr } from '../src/compat/toastr';
import { panel, setup, toasts } from './helpers';

setup();

describe('second review fixes', () => {
    it('N1: the live region exists before the first announcement is written into it', () => {
        vi.useFakeTimers();
        document.querySelectorAll('.notify3__sr').forEach((n) => n.remove());
        notify3.info('First ever');
        const region = document.querySelector('[aria-live="polite"]')!;
        expect(region.textContent).toBe('');
        vi.advanceTimersByTime(200);
        expect(region.textContent).toBe('First ever');
    });

    it('N2: showLoading() does not stop the timer (SweetAlert2 auto-close loader)', async () => {
        vi.useFakeTimers();
        const p = Swal.fire({ title: 'Loading', timer: 1000, didOpen: () => Swal.showLoading() });
        vi.advanceTimersByTime(1000);
        expect(await p).toMatchObject({ isDismissed: true, dismiss: 'timer' });
    });

    it('N3: after clear() the same message shows again with preventDuplicates', () => {
        // Motion on: the cleared toast is still leaving when the next one comes.
        vi.stubGlobal('matchMedia', () => ({ matches: false }));
        try {
            toastr.error('same', undefined, { preventDuplicates: true });
            toastr.clear();
            toastr.error('same', undefined, { preventDuplicates: true });
            expect(toasts().filter((t) => !t.classList.contains('is-leaving'))).toHaveLength(1);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('update({ type }) alone keeps the title and message', () => {
        const t = notify3.loading('Preparing rows', { title: 'Export' });
        t.update({ type: 'success' });
        expect(t.el!.querySelector('.notify3__title')!.textContent).toBe('Export');
        expect(t.el!.querySelector('.notify3__message')!.textContent).toBe('Preparing rows');
    });

    it('a hide.bs.modal that another listener cancels leaves the dialog open', async () => {
        document.body.innerHTML = '<div class="modal show" id="m"><div class="modal-dialog"><button id="in">Open</button></div></div>';
        const m = document.getElementById('m')!;
        void notify3.confirm('Inside?');
        m.addEventListener('hide.bs.modal', (e) => e.preventDefault());
        m.dispatchEvent(new Event('hide.bs.modal', { cancelable: true }));
        await new Promise((r) => setTimeout(r, 10));
        expect(notify3.isDialogOpen()).toBe(true);
        expect(panel()).toBeTruthy();
    });
});
