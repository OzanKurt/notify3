import { install } from '../src/frameworks/jquery';
import { notify3Plugin as alpinePlugin } from '../src/frameworks/alpine';
import { notify3Plugin as vuePlugin } from '../src/frameworks/vue';
import { notify3 } from '../src';
import { button, flush, setup } from './helpers';

setup();

describe('adapters', () => {
    it('jQuery: $.notify3 and $.fn.notify3Confirm', async () => {
        const handlers: ((e: Event) => void)[] = [];
        const $ = { fn: {} } as { fn: Record<string, Function>; notify3?: unknown };
        install($);
        expect($.notify3).toBe(notify3);
        const link = document.createElement('a');
        document.body.append(link);
        const set = Object.assign([link], { on: (_t: string, fn: (e: Event) => void) => handlers.push(fn) });
        const done = vi.fn();
        $.fn.notify3Confirm!.call(set, { title: 'Sure?' }, done);
        const click = new MouseEvent('click', { cancelable: true });
        handlers[0]!.call(link, click);
        expect(click.defaultPrevented).toBe(true);
        button('confirm').click();
        await flush();
        expect(done).toHaveBeenCalledWith(link);
    });

    it('Alpine: the $notify3 magic and x-notify3-confirm', async () => {
        const magic: Record<string, () => unknown> = {};
        let directive!: (el: Element, d: { expression: string }, u: { evaluate: (e: string) => unknown; cleanup: (fn: () => void) => void }) => void;
        alpinePlugin({ magic: (n, cb) => (magic[n] = cb), directive: (_n, cb) => (directive = cb) });
        expect(magic.notify3!()).toBe(notify3);
        const b = document.createElement('button');
        document.body.append(b);
        const clicked = vi.fn();
        b.addEventListener('click', clicked);
        const cleanups: (() => void)[] = [];
        directive(b, { expression: 'x' }, { evaluate: () => ({ title: 'Go?' }), cleanup: (fn) => cleanups.push(fn) });
        b.click();
        expect(clicked).not.toHaveBeenCalled();
        button('confirm').click();
        await flush();
        expect(clicked).toHaveBeenCalledOnce();
        cleanups.forEach((c) => c());
        b.click();
        expect(clicked).toHaveBeenCalledTimes(2);
        expect(notify3.isDialogOpen()).toBe(false);
    });

    it('Vue: global property, provide and configure', () => {
        const app = { config: { globalProperties: {} as Record<string, unknown> }, provided: {} as Record<string, unknown>, provide(k: string, v: unknown) { this.provided[k] = v; } };
        vuePlugin.install(app, { position: 'bottom-center' });
        expect(app.config.globalProperties.$notify3).toBe(notify3);
        expect(app.provided.notify3).toBe(notify3);
        notify3.info('x');
        expect(document.querySelector('.notify3__region')!.getAttribute('data-position')).toBe('bottom-center');
    });
});
