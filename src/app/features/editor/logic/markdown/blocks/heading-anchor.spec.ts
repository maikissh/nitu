import { headingAnchor, headingAt } from './heading-anchor';

describe('headingAnchor', () => {
  it('writes the anchors like GitHub', () => {
    expect(headingAnchor('Build from source')).toBe('build-from-source');
    expect(headingAnchor('¿Qué hace? (hoy)')).toBe('qué-hace-hoy');
    expect(headingAnchor('1.1 Paquetes & más')).toBe('11-paquetes--más');
  });
});

describe('headingAt', () => {
  const titles = ['Nitu', 'Qué hace', 'Notas', 'Notas'];

  it('finds the title, also escaped or repeated', () => {
    expect(headingAt(titles, '#nitu')).toBe(0);
    expect(headingAt(titles, '#qu%C3%A9-hace')).toBe(1);
    expect(headingAt(titles, '#notas')).toBe(2);
    expect(headingAt(titles, '#notas-1')).toBe(3);
  });

  it('says when there is none', () => {
    expect(headingAt(titles, '#otra')).toBe(-1);
    expect(headingAt(titles, '#%')).toBe(-1);
  });
});
