/**
 * Vue 3 plugin: `app.use(notify3Plugin)` makes `this.$notify3` available in templates and options components,
 * and `inject('notify3')` (or `useNotify3()`) in setup. Toasts and dialogs live outside the app's DOM, so no
 * component is needed.
 */
import { inject } from 'vue';
import { notify3 } from '../index';

interface AppLike {
    config: { globalProperties: Record<string, unknown> };
    provide(key: string, value: unknown): unknown;
}

export const notify3Plugin = {
    install(app: AppLike, options?: Parameters<typeof notify3.configure>[0]): void {
        if (options) notify3.configure(options);
        app.config.globalProperties.$notify3 = notify3;
        app.provide('notify3', notify3);
    },
};

export const useNotify3 = (): typeof notify3 => inject('notify3', notify3);

export default notify3Plugin;
