export function duration(s) {
  if (s === null || s === undefined) return '–';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(Math.round(s % 60)).padStart(2, '0');
  return h ? `${h} h ${m} min` : `${m} min ${sec} s`;
}

export const dateTime = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'medium' }) : '–');

export const SOURCES = { real: 'mesure réelle', simulated: 'valeur simulée' };
export const MODES = { auto: 'Automatique', manual: 'Manuel' };
export const COMMANDS = { auto: 'Mode automatique', manual: 'Mode manuel', on: 'Pompe ON', off: 'Pompe OFF' };
