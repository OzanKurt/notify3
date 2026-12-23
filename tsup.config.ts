import { defineConfig } from 'tsup';

// Compat script tags load after notify3.global.js and use its core instead of bundling a second copy.
const coreGlobal = {
    name: 'core-global',
    setup(build: { onResolve: Function; onLoad: Function }) {
        build.onResolve({ filter: /^\.\.\/(dialog|toast|shared)$/ }, () => ({ path: 'core', namespace: 'core-global' }));
        build.onLoad({ filter: /.*/, namespace: 'core-global' }, () => ({
            contents: 'const n = window.notify3; export const { dialog, closeDialog, showLoading, hideLoading, isDialogOpen, toast, configure } = n; export const clearToasts = n.clear;',
        }));
    },
};

const shared = { target: 'es2021', sourcemap: true, minify: true } as const;

export default defineConfig([
    {
        ...shared,
        entry: { index: 'src/index.ts', 'frameworks/vue': 'src/frameworks/vue.ts', 'frameworks/alpine': 'src/frameworks/alpine.ts', 'frameworks/jquery': 'src/frameworks/jquery.ts', 'compat/swal': 'src/compat/swal.ts', 'compat/toastr': 'src/compat/toastr.ts' },
        format: ['esm'],
        dts: true,
        splitting: true,
        clean: true,
        external: ['vue'],
        esbuildOptions(o) {
            o.chunkNames = 'chunks/[name]-[hash]';
        },
    },
    {
        ...shared,
        entry: { notify3: 'src/global.ts' },
        format: ['iife'],
        globalName: 'notify3',
        footer: { js: 'notify3=notify3.default;' },
    },
    {
        ...shared,
        entry: { 'notify3.compat.swal': 'src/global-compat-swal.ts', 'notify3.compat.toastr': 'src/global-compat-toastr.ts' },
        format: ['iife'],
        esbuildPlugins: [coreGlobal],
        outExtension: () => ({ js: '.js' }),
    },
]);
