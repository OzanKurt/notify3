import { notify3 } from '../src';
import { button, flush, key, panel, setup } from './helpers';

setup();

const opener = (): HTMLButtonElement => {
    const b = document.createElement('button');
    b.textContent = 'Open';
    document.body.append(b);
    b.focus();
    return b;
};

describe('dialogs', () => {
    it('alert: an alertdialog labelled by its title and text, resolving true on OK', async () => {
        const p = notify3.alert({ title: 'Saved', text: 'All good', icon: 'success' });
        const d = panel();
        expect(d.getAttribute('role')).toBe('alertdialog');
        expect(d.getAttribute('aria-modal')).toBe('true');
        expect(document.getElementById(d.getAttribute('aria-labelledby')!)!.textContent).toBe('Saved');
        expect(document.getElementById(d.getAttribute('aria-describedby')!)!.textContent).toBe('All good');
        expect(d.querySelector('.notify3__dialog-icon--success svg')).not.toBeNull();
        expect(button('cancel')).toBeNull();
        expect(document.activeElement).toBe(button('confirm'));
        button('confirm').click();
        expect(await p).toBe(true);
    });

    it('keeps text as text, renders html only when asked', () => {
        void notify3.alert({ text: '<img src=x>' });
        expect(panel().querySelector('img')).toBeNull();
        void notify3.alert({ html: '<em>hi</em>' });
        expect(panel().querySelector('em')!.textContent).toBe('hi');
    });

    it('confirm: resolves true on Confirm and false on Cancel', async () => {
        const yes = notify3.confirm('Continue?');
        expect(panel().querySelector('.notify3__dialog-icon--question')).not.toBeNull();
        button('confirm').click();
        expect(await yes).toBe(true);
        const no = notify3.confirm({ title: 'Continue?' });
        button('cancel').click();
        expect(await no).toBe(false);
    });

    it('a destructive confirm uses the danger button, the warning icon and focuses Cancel', async () => {
        const p = notify3.confirm({ title: 'Delete project?', danger: true, confirmText: 'Delete' });
        expect(button('confirm').className).toContain('notify3__btn--danger');
        expect(button('confirm').textContent).toBe('Delete');
        expect(panel().querySelector('.notify3__dialog-icon--warning')).not.toBeNull();
        expect(document.activeElement).toBe(button('cancel'));
        key(document.activeElement!, 'Escape');
        expect(await p).toBe(false);
    });

    it('dialog(): confirm, deny and cancel results with dismiss reasons', async () => {
        const opts = { title: 'Save changes?', showDeny: true, showCancel: true, denyText: "Don't save" };
        let r = notify3.dialog(opts);
        button('deny').click();
        expect(await r).toMatchObject({ isConfirmed: false, isDenied: true, isDismissed: false });
        r = notify3.dialog(opts);
        button('cancel').click();
        expect(await r).toMatchObject({ isDismissed: true, dismiss: 'cancel' });
        r = notify3.dialog(opts);
        key(panel(), 'Escape');
        expect(await r).toMatchObject({ isDismissed: true, dismiss: 'escape' });
        r = notify3.dialog(opts);
        const backdrop = document.querySelector('.notify3__dialog:not(.is-leaving) .notify3__backdrop')!;
        backdrop.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        backdrop.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        expect(await r).toMatchObject({ isDismissed: true, dismiss: 'backdrop' });
        r = notify3.dialog(opts);
        button('confirm').click();
        expect(await r).toMatchObject({ isConfirmed: true, isDismissed: false });
    });

    it('respects closeOnEscape and closeOnBackdrop false; a drag out of the panel does not close', async () => {
        void notify3.dialog({ title: 'Stay', closeOnEscape: false, closeOnBackdrop: false });
        key(panel(), 'Escape');
        const backdrop = document.querySelector('.notify3__backdrop')!;
        backdrop.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        backdrop.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        expect(notify3.isDialogOpen()).toBe(true);
        notify3.closeDialog();
        void notify3.dialog({ title: 'Drag' });
        panel().dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        document.querySelector('.notify3__dialog:not(.is-leaving) .notify3__backdrop')!.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        expect(notify3.isDialogOpen()).toBe(true);
    });

    it('traps Tab inside the dialog and restores focus to the opener', async () => {
        const b = opener();
        const p = notify3.confirm('Sure?');
        const cancel = button('cancel');
        const confirm = button('confirm');
        expect(document.activeElement).toBe(confirm);
        key(confirm, 'Tab');
        expect(document.activeElement).toBe(cancel);
        key(cancel, 'Tab', { shiftKey: true });
        expect(document.activeElement).toBe(confirm);
        // Focus moved out by script comes back.
        b.focus();
        expect(panel().contains(document.activeElement)).toBe(true);
        cancel.click();
        await p;
        expect(document.activeElement).toBe(b);
    });

    it('makes the page inert and locks scroll while open, then undoes both', async () => {
        const main = document.createElement('main');
        document.body.append(main);
        notify3.info('kept reachable');
        const p = notify3.alert('Hi');
        expect(main.hasAttribute('inert')).toBe(true);
        expect(document.querySelector('.notify3__region')!.hasAttribute('inert')).toBe(false);
        expect(document.documentElement.style.overflow).toBe('hidden');
        button('confirm').click();
        await p;
        expect(main.hasAttribute('inert')).toBe(false);
        expect(document.documentElement.style.overflow).toBe('');
    });

    it('stacks dialogs: the lower one is inert, Escape closes only the top one', async () => {
        const first = notify3.dialog({ title: 'First', showCancel: true });
        const firstRoot = document.querySelector('.notify3__dialog')!;
        const second = notify3.dialog({ title: 'Second' });
        expect(firstRoot.hasAttribute('inert')).toBe(true);
        key(document.activeElement!, 'Escape');
        expect((await second).dismiss).toBe('escape');
        expect(firstRoot.hasAttribute('inert')).toBe(false);
        expect(notify3.isDialogOpen()).toBe(true);
        expect(panel().contains(document.activeElement)).toBe(true);
        button('confirm').click();
        expect((await first).isConfirmed).toBe(true);
    });

    it('goes inside an open Bootstrap modal and keeps Escape from reaching it', async () => {
        document.body.innerHTML = '<div class="modal show" id="m"><div class="modal-dialog"><div class="modal-content"><button id="in">Open</button></div></div></div>';
        const modal = document.getElementById('m')!;
        const modalEscape = vi.fn();
        modal.addEventListener('keydown', (e) => e.key === 'Escape' && modalEscape());
        document.getElementById('in')!.focus();
        const p = notify3.confirm('Inside?');
        expect(modal.querySelector('.notify3__dialog')).not.toBeNull();
        expect(modal.querySelector('.modal-dialog')!.hasAttribute('inert')).toBe(true);
        expect(modal.hasAttribute('inert')).toBe(false);
        key(document.activeElement!, 'Escape');
        expect(await p).toBe(false);
        expect(modalEscape).not.toHaveBeenCalled();
        expect(document.activeElement!.id).toBe('in');
    });

    it('prompt: resolves the value, or null when dismissed; Enter confirms', async () => {
        let p = notify3.prompt({ title: 'Your name', inputValue: 'Ada' });
        const input = panel().querySelector<HTMLInputElement>('input')!;
        expect(panel().getAttribute('role')).toBe('dialog');
        expect(document.activeElement).toBe(input);
        expect(input.getAttribute('aria-labelledby')).toBe(panel().getAttribute('aria-labelledby'));
        input.value = 'Grace';
        key(input, 'Enter');
        expect(await p).toBe('Grace');
        p = notify3.prompt('Your name');
        button('cancel').click();
        expect(await p).toBeNull();
    });

    it('prompt: shows the validation message inline and keeps the dialog open', async () => {
        const p = notify3.prompt({ title: 'Email', input: 'email', inputLabel: 'Email address', validate: (v) => (String(v).includes('@') ? null : 'Enter a valid email') });
        const input = panel().querySelector<HTMLInputElement>('input[type=email]')!;
        expect(panel().querySelector('label')!.htmlFor).toBe(input.id);
        input.value = 'nope';
        button('confirm').click();
        await flush();
        const error = panel().querySelector<HTMLElement>('.notify3__error')!;
        expect(error.hidden).toBe(false);
        expect(error.textContent).toBe('Enter a valid email');
        expect(error.getAttribute('role')).toBe('alert');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBe(error.id);
        expect(notify3.isDialogOpen()).toBe(true);
        input.value = 'a@b.c';
        button('confirm').click();
        expect(await p).toBe('a@b.c');
    });

    it('async validate and preConfirm show a loading confirm button and block other actions', async () => {
        let release!: (v: string) => void;
        const p = notify3.dialog({ title: 'Save', input: 'text', showCancel: true, preConfirm: () => new Promise<string>((r) => (release = r)) });
        button('confirm').click();
        await flush();
        expect(button('confirm').classList.contains('is-loading')).toBe(true);
        expect(button('confirm').querySelector('.notify3__spinner')).not.toBeNull();
        expect(button('cancel').getAttribute('aria-disabled')).toBe('true');
        expect(panel().getAttribute('aria-busy')).toBe('true');
        button('cancel').click();
        key(panel(), 'Escape');
        expect(notify3.isDialogOpen()).toBe(true);
        release('saved-id');
        expect(await p).toMatchObject({ isConfirmed: true, value: 'saved-id' });
    });

    it('preConfirm: false keeps the dialog open, a thrown error is shown inline', async () => {
        let calls = 0;
        const p = notify3.dialog({
            title: 'Save',
            preConfirm: async () => {
                calls++;
                if (calls === 1) return false;
                if (calls === 2) throw new Error('Server said no');
                return undefined;
            },
        });
        button('confirm').click();
        await flush();
        expect(notify3.isDialogOpen()).toBe(true);
        button('confirm').click();
        await flush();
        expect(panel().querySelector('.notify3__error')!.textContent).toBe('Server said no');
        expect(button('confirm').getAttribute('aria-disabled')).toBe('false');
        button('confirm').click();
        expect((await p).isConfirmed).toBe(true);
    });

    it('select, checkbox, radio, textarea and number inputs return their values', async () => {
        let p = notify3.prompt({ title: 'Colour', input: 'select', inputOptions: { r: 'Red', g: 'Green' }, inputValue: 'g' });
        expect(panel().querySelector<HTMLSelectElement>('select')!.value).toBe('g');
        button('confirm').click();
        expect(await p).toBe('g');
        p = notify3.prompt({ title: 'Terms', input: 'checkbox', inputPlaceholder: 'I agree' });
        panel().querySelector<HTMLInputElement>('input[type=checkbox]')!.checked = true;
        button('confirm').click();
        expect(await p).toBe(true);
        p = notify3.prompt({ title: 'Size', input: 'radio', inputLabel: 'Size', inputOptions: [['s', 'Small'], ['l', 'Large']] });
        expect(panel().querySelector('[role=radiogroup]')!.getAttribute('aria-labelledby')).toBeTruthy();
        panel().querySelector<HTMLInputElement>('input[value=l]')!.checked = true;
        button('confirm').click();
        expect(await p).toBe('l');
        p = notify3.prompt({ title: 'Note', input: 'textarea', inputAttributes: { maxlength: '10', onclick: 'x()' } });
        const ta = panel().querySelector('textarea')!;
        expect(ta.getAttribute('maxlength')).toBe('10');
        expect(ta.hasAttribute('onclick')).toBe(false);
        ta.value = 'line';
        button('confirm').click();
        expect(await p).toBe('line');
    });

    it('closes by timer with dismiss "timer" and a progress bar', async () => {
        vi.useFakeTimers();
        const p = notify3.dialog({ title: 'Bye', timer: 2000, timerProgress: true });
        expect(panel().querySelector('.notify3__timer')).not.toBeNull();
        vi.advanceTimersByTime(2000);
        expect(await p).toMatchObject({ isDismissed: true, dismiss: 'timer' });
    });

    it('showLoading, hideLoading and closeDialog act on the top dialog', async () => {
        const p = notify3.dialog({ title: 'Working', onOpen: (d) => d.setError('') });
        notify3.showLoading();
        expect(button('confirm').classList.contains('is-loading')).toBe(true);
        notify3.hideLoading();
        expect(button('confirm').classList.contains('is-loading')).toBe(false);
        notify3.closeDialog({ isConfirmed: true, value: 42 });
        expect(await p).toMatchObject({ isConfirmed: true, isDismissed: false, value: 42 });
    });

    it('uses the locale for built-in button texts', async () => {
        void notify3.confirm({ title: 'Silinsin mi?', locale: 'tr' });
        expect(button('confirm').textContent).toBe('Onayla');
        expect(button('cancel').textContent).toBe('Vazgeç');
        notify3.closeDialog();
        document.documentElement.lang = 'de';
        void notify3.alert('Hallo');
        expect(button('confirm').textContent).toBe('OK');
        notify3.closeDialog();
        void notify3.dialog({ title: 'x', showCancel: true, showClose: true });
        expect(button('cancel').textContent).toBe('Abbrechen');
        expect(panel().querySelector('.notify3__dialog-close')!.getAttribute('aria-label')).toBe('Schließen');
    });
});
