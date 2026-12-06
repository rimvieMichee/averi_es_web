import { badgeTone, dateFr, fcfa, label } from './format';

describe('format', () => {
  it('formate les montants en FCFA', () => {
    expect(fcfa('1234567')).toContain('FCFA');
    expect(fcfa(null)).toBe('—');
  });
  it('formate les dates en français', () => { expect(dateFr('2026-03-05T00:00:00.000Z')).toBe('05/03/2026'); });
  it('traduit les statuts et choisit une couleur', () => {
    expect(label('PARTIALLY_PAID')).toBe('Partiellement payée');
    expect(badgeTone('REJECTED')).toBe('bad');
    expect(badgeTone('APPROVED')).toBe('ok');
  });
});
