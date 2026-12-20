import { STATUTS } from './store.js';

const DUREE_PAR_DEFAUT = 24; // minutes, quand AniList ne la donne pas

export function calculer(animes) {
  const commences = animes.filter(a => a.episodeActuel > 0);
  const notes = [1, 2, 3, 4, 5].map(n => animes.filter(a => a.note === n).length);
  const notees = notes.reduce((s, c) => s + c, 0);
  return {
    total: animes.length,
    vus: animes.filter(a => a.statut === 'vu').length,
    parStatut: Object.fromEntries(STATUTS.map(s => [s, animes.filter(a => a.statut === s).length])),
    episodes: commences.reduce((s, a) => s + a.episodeActuel, 0),
    minutes: commences.reduce((s, a) => s + a.episodeActuel * (a.duree || DUREE_PAR_DEFAUT), 0),
    estimes: commences.filter(a => !a.duree).length,
    notes,
    moyenne: notees ? notes.reduce((s, c, i) => s + c * (i + 1), 0) / notees : null,
  };
}

export function formaterDuree(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const reste = minutes % 60;
  const heures = `${Math.floor(minutes / 60)} h`;
  return reste && minutes < 600 ? `${heures} ${String(reste).padStart(2, '0')}` : heures;
}
