/**
 * Alpine.js plugin: the `$notify3` magic and an `x-notify3-confirm` directive.
 *
 *   Alpine.plugin(notify3Plugin)
 *   <button @click="$notify3.success('Saved')">Save</button>
 *   <form x-notify3-confirm="{ title: 'Delete?', danger: true }" method="post">...</form>   // asks before submit
 */
import { notify3 } from '../index';
import type { DialogOptions } from '../types';

interface AlpineUtils {
    evaluate: (expression: string) => unknown;
    cleanup: (fn: () => void) => void;
}
interface AlpineLike {
    magic(name: string, cb: () => unknown): void;
    directive(name: string, cb: (el: Element, d: { expression: string }, u: AlpineUtils) => void): void;
}

export const notify3Plugin = (Alpine: AlpineLike): void => {
    Alpine.magic('notify3', () => notify3);
    Alpine.directive('notify3-confirm', (el, { expression }, { evaluate, cleanup }) => {
        const isForm = el instanceof HTMLFormElement;
        let confirmed = false;
        const handler = (e: Event): void => {
            if (confirmed) return void (confirmed = false);
            e.preventDefault();
            e.stopImmediatePropagation();
            const options = (expression ? evaluate(expression) : {}) as DialogOptions | string;
            const submitter = (e as SubmitEvent).submitter ?? undefined;
            void notify3.confirm(options).then((ok) => {
                if (!ok) return;
                confirmed = true;
                // Replays the action without asking again.
                // Keeps the clicked submit button, so its name and value are posted.
                if (isForm) (el as HTMLFormElement).requestSubmit(submitter);
                else (el as HTMLElement).click();
            });
        };
        const type = isForm ? 'submit' : 'click';
        el.addEventListener(type, handler, true);
        cleanup(() => el.removeEventListener(type, handler, true));
    });
};

export default notify3Plugin;
