const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d).toLocaleDateString('fr-FR', { ...o, timeZone: 'UTC' });

export const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
export const longDay = (d: string) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDay = (d: string) => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });

// ========== « lundi 7 au vendredi 11 décembre 2026 » (le mois de début n'apparaît que s'il diffère) ==========
export function weekRange(from: string, to: string): string {
  const sameMonth = new Date(from).getUTCMonth() === new Date(to).getUTCMonth();
  return `${fmt(from, { weekday: 'long', day: 'numeric', ...(sameMonth ? {} : { month: 'long' }) })} au ${fmt(to, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`;
}
