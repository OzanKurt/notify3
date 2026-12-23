// Inline SVG icons on a 24 grid: a circle and a glyph, stroked in currentColor. pathLength="1" lets the CSS draw them.
const GLYPHS: Record<string, string> = {
    success: 'M7.5 12.4l3.1 3.1 6-6.4',
    error: 'M9 9l6 6M15 9l-6 6',
    warning: 'M12 7.2v6.1M12 16.8v.01',
    info: 'M12 10.8v6M12 7.2v.01',
    question: 'M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.7.3-1.2.9-1.2 1.6v.5M12 16.8v.01',
};

const svg = (inner: string, cls: string): string =>
    `<svg class="notify3__svg ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

export function iconSvg(name: string): string {
    if (name === 'loading') return svg('<circle cx="12" cy="12" r="9.5" opacity=".2"/><path class="notify3__arc" d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5"/>', 'notify3__svg--loading');
    const glyph = GLYPHS[name];
    if (!glyph) return '';
    // Split at each move so every stroke draws on its own.
    const paths = glyph.split(/(?=M)/).map((d) => `<path class="notify3__glyph" pathLength="1" d="${d}"/>`).join('');
    return svg(`<circle class="notify3__ring" pathLength="1" cx="12" cy="12" r="9.5"/>${paths}`, `notify3__svg--${name}`);
}

/** Fills `box` with the icon option; returns false when there is no icon. A string is a built-in name only. */
export function renderIcon(box: HTMLElement, icon: unknown, builtIn: readonly string[], markup?: string): boolean {
    box.textContent = '';
    if (markup) {
        // Integrator-supplied markup through the explicit iconHtml option (documented as trusted).
        box.innerHTML = markup;
        return true;
    }
    if (icon && typeof icon === 'object' && (icon as Node).nodeType === 1) {
        box.append(icon as Element);
        return true;
    }
    if (typeof icon !== 'string' || !builtIn.includes(icon)) return false;
    box.innerHTML = iconSvg(icon);
    return true;
}
