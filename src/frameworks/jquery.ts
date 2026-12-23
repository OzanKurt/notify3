/**
 * jQuery plugin. Installs itself on `window.jQuery` when present; otherwise call `install($)`.
 *
 *   $.notify3.success('Saved');
 *   $.notify3.confirm({ title: 'Delete?', danger: true }).then((ok) => ...);
 *   $('#save').notify3Confirm({ title: 'Save?' }, () => form.submit());   // asks on click
 */
import { notify3 } from '../index';
import type { DialogOptions } from '../types';

interface JQueryLike {
    fn: object;
    [key: string]: unknown;
}

export function install($: JQueryLike): void {
    $.notify3 = notify3;
    // Asks before the click goes through: the callback runs only when the user confirms.
    ($.fn as Record<string, unknown>).notify3Confirm = function (this: ArrayLike<Element> & { on(t: string, fn: (e: Event) => void): unknown }, options: DialogOptions | string, onConfirm: (el: Element) => void) {
        this.on('click', function (this: Element, e: Event) {
            e.preventDefault();
            void notify3.confirm(options).then((ok) => ok && onConfirm.call(this, this));
        });
        return this;
    };
}

const g = typeof window !== 'undefined' ? (window as unknown as { jQuery?: JQueryLike }) : undefined;
if (g?.jQuery) install(g.jQuery);

export default install;
