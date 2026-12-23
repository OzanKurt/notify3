// Page-load path: a toast shown in the same tick as the import must not be written into a live region that was
// inserted in that same tick, or screen readers skip it.
afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
    delete (window as { notify3?: unknown }).notify3;
    delete (window as { toastr?: unknown }).toastr;
});

async function fresh(): Promise<void> {
    document.body.innerHTML = '';
    vi.resetModules();
    vi.useFakeTimers();
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
}

const polite = (): Element => document.querySelector('[aria-live="polite"]')!;
const assertive = (): Element => document.querySelector('[aria-live="assertive"]')!;

describe('announcements right after import', () => {
    it('waits for a region created at module load (ESM import plus an immediate toast)', async () => {
        await fresh();
        const { notify3 } = await import('../src');
        notify3.toast({ message: 'Saved', type: 'success' });
        expect(polite().textContent).toBe('');
        vi.advanceTimersByTime(200);
        expect(polite().textContent).toContain('Saved');
    });

    it('waits on the toastr compat entry and keeps the order', async () => {
        await fresh();
        await import('../src/global');
        await import('../src/global-compat-toastr');
        const toastr = (window as unknown as { toastr: { info(m: string): void; error(m: string): void } }).toastr;
        toastr.info('First');
        toastr.error('Broken');
        toastr.info('Second');
        expect(polite().textContent).toBe('');
        expect(assertive().textContent).toBe('');
        vi.advanceTimersByTime(200);
        expect(polite().textContent).toMatch(/First.*Second/);
        expect(assertive().textContent).toContain('Broken');
    });

    it('waits for the Laravel flash bootstrap run in the same tick as the global script', async () => {
        await fresh();
        await import('../src/global');
        // The inline script @notify3Scripts prints, with the document already parsed.
        const d = { defaults: {}, toasts: [{ type: 'success', message: 'Profile updated' }] };
        const n = (window as unknown as { notify3: { configure(o: object): void; toast(t: object): void } }).notify3;
        n.configure(d.defaults);
        d.toasts.forEach((t) => n.toast(t));
        expect(polite().textContent).toBe('');
        vi.advanceTimersByTime(200);
        expect(polite().textContent).toContain('Profile updated');
    });

    it('writes at once into a region that has been in the page long enough', async () => {
        await fresh();
        const { notify3 } = await import('../src');
        vi.advanceTimersByTime(500);
        notify3.toast({ message: 'Later' });
        expect(polite().textContent).toContain('Later');
    });
});
