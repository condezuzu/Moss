import { describe, expect, it } from '@jest/globals';

import { esMasVieja } from './version';

describe('esMasVieja', () => {
  it('la 1.1.1 es más vieja que la 1.2.0', () => expect(esMasVieja('1.1.1', '1.2.0')).toBe(true));
  it('la misma no es más vieja', () => expect(esMasVieja('1.2.0', '1.2.0')).toBe(false));
  it('una más nueva no es más vieja', () => expect(esMasVieja('1.2.1', '1.2.0')).toBe(false));
  it('compara números, no letras: la 1.10 es más nueva que la 1.9', () => expect(esMasVieja('1.10.0', '1.9.0')).toBe(false));
  it('lo que falta cuenta como 0', () => {
    expect(esMasVieja('1.2', '1.2.0')).toBe(false);
    expect(esMasVieja('1.1', '1.1.1')).toBe(true);
  });
});
