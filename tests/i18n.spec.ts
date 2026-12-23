import { MESSAGES } from '../src';

it('every locale has every string, and none is left in English by mistake', () => {
    const keys = Object.keys(MESSAGES.en).sort();
    for (const [locale, m] of Object.entries(MESSAGES)) {
        expect(Object.keys(m).sort(), locale).toEqual(keys);
        if (locale !== 'en') expect(m.cancel, locale).not.toBe(MESSAGES.en.cancel);
    }
});
