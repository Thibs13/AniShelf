import { el, affiche, icone, tenter, champRecherche } from './dom.js';
import { STATUTS } from './store.js';

export const NOMS = { 'en-cours': 'En cours', 'a-voir': 'À voir', 'en-pause': 'En pause', vu: 'Vus' };
let requete = '';
const PAR_RANGEE = 15; // « Tout voir » montre le reste
const defilements = {}; // position de chaque rangée, retrouvée en revenant d'une fiche

export const progression = a => `Épisode ${a.episodeActuel}${a.episodes ? ` sur ${a.episodes}` : ''}`;

const vignette = (a, actions, legende, prioritaire) =>
  el('button', { type: 'button', className: 'vignette', 'aria-label': a.titre, onclick: () => actions.ouvrirAnime(a) },
    el('span', { className: 'cadre' }, affiche(a, prioritaire),
      legende && a.note && el('span', { className: 'badge' }, icone('star'), ` ${a.note}`)),
    legende && el('span', { className: 'legende' }, a.titre));

const grille = (animes, actions) => el('div', { className: 'grille' }, animes.map(a => vignette(a, actions, true)));

function carte(a, store, actions, prioritaire) {
  return el('div', { className: 'carte' },
    vignette(a, actions, false, prioritaire),
    el('button', { type: 'button', className: 'infos', onclick: () => actions.ouvrirAnime(a) },
      el('span', { className: 'titre' }, a.titre),
      el('span', { className: 'detail' }, progression(a)),
      a.episodes && el('progress', { max: a.episodes, value: a.episodeActuel })),
    el('button', {
      type: 'button', className: 'rond pale', 'aria-label': `Un épisode de plus : ${a.titre}`,
      onclick: () => { if (tenter(() => store.changerEpisode(a.id, 1))) actions.rafraichir(); },
    }, '+1'));
}

function section(statut, store, actions, enTete) {
  const animes = store.parStatut(statut);
  if (!animes.length) return null;
  const titre = el('div', { className: `titre-section statut-${statut}` },
    el('h2', {}, `${NOMS[statut]} `, el('span', { className: 'compte' }, String(animes.length))),
    statut !== 'en-cours' && el('button', { type: 'button', className: 'lien', onclick: () => actions.ouvrirListe(statut) }, 'Tout voir'));
  const contenu = statut === 'en-cours'
    ? el('div', { className: 'groupe' }, animes.map((a, i) => carte(a, store, actions, i < 6)))
    : el('div', { className: 'rangee', id: `rangee-${statut}`, onscroll: e => { defilements[statut] = e.target.scrollLeft; } }, animes.slice(0, PAR_RANGEE).map((a, i) => vignette(a, actions, true, enTete && i < 4)));
  return el('section', { className: 'section' }, titre, contenu);
}

function corps(store, actions) {
  if (store.illisible) {
    return el('div', { className: 'alerte' },
      el('p', {}, 'Ta liste enregistrée est illisible. Rien n’a été effacé : exporte-la pour la garder, puis importe une sauvegarde.'),
      el('button', { type: 'button', className: 'principal', onclick: actions.ouvrirMenu }, 'Exporter ou importer'));
  }
  if (requete.trim()) {
    const trouves = store.chercher(requete);
    return trouves.length ? grille(trouves, actions) : el('p', { className: 'vide' }, 'Aucun animé de ce nom dans ta liste.');
  }
  if (!store.list().length) {
    return el('div', { className: 'vide' },
      el('p', {}, 'Ta liste est vide.'),
      el('button', { type: 'button', className: 'principal', onclick: actions.ouvrirAjout }, 'Ajouter un animé'));
  }
  const remplis = STATUTS.filter(statut => store.parStatut(statut).length);
  return remplis.map((statut, i) => section(statut, store, actions, i < 2));
}

export function afficherAccueil(racine, store, actions) {
  const zone = el('div');
  const remplir = () => {
    zone.replaceChildren(...[corps(store, actions)].flat());
    for (const rangee of zone.querySelectorAll('.rangee')) rangee.scrollLeft = defilements[rangee.id.slice('rangee-'.length)] ?? 0;
  };
  racine.replaceChildren(
    el('header', { className: 'entete' },
      el('h1', {}, 'AniShelf')),
    champRecherche('Rechercher dans ma liste', requete, texte => { requete = texte; remplir(); }),
    zone);
  remplir();
}

export function afficherListe(racine, store, statut, actions) {
  const animes = store.parStatut(statut);
  racine.replaceChildren(
    el('header', { className: 'entete' },
      el('button', { type: 'button', className: 'rond verre', 'aria-label': 'Retour', onclick: actions.retour }, icone('chevron-left')),
      el('h1', {}, `${NOMS[statut]} `, el('span', { className: 'compte' }, String(animes.length)))),
    animes.length ? grille(animes, actions) : el('p', { className: 'vide' }, 'Plus aucun animé ici.'));
}
