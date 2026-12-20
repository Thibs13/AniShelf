import { el, icone } from './dom.js';
import { STATUTS } from './store.js';
import { NOMS } from './home.js';
import { calculer, formaterDuree } from './stats.js';
import { durees } from './anilist.js';
import { lireAdulte, choisirAdulte } from './reglages.js';

const THEMES = [['auto', 'circle-half-stroke', 'Auto'], ['clair', 'sun', 'Clair'], ['sombre', 'moon', 'Sombre']];
let dureesDemandees = false;

const themeActuel = () => document.documentElement.dataset.theme ?? 'auto';

function choisirTheme(theme) {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  // Le choix s'applique même si le téléphone refuse de le mémoriser.
  try { localStorage.setItem('mes-animes:theme', theme); } catch {}
}

const tuile = (dessin, valeur, libelle) =>
  el('div', { className: 'tuile' }, icone(dessin), el('strong', {}, String(valeur)), el('span', {}, libelle));

const bloc = (titre, ...contenu) => el('section', { className: 'bloc' }, el('h2', {}, titre), contenu);

function repartition(stats) {
  const barre = el('div', { className: 'barre-empilee', 'aria-hidden': 'true' },
    STATUTS.filter(s => stats.parStatut[s]).map(s => {
      const part = el('span', { className: `statut-${s}` });
      part.style.flexGrow = stats.parStatut[s];
      return part;
    }));
  const legende = el('ul', { className: 'legende-graphique' }, STATUTS.map(s =>
    el('li', { className: `statut-${s}` }, el('i', { className: 'puce', 'aria-hidden': 'true' }), NOMS[s],
      el('strong', {}, String(stats.parStatut[s])))));
  return bloc('Ma liste', barre, legende);
}

function notes(stats) {
  const max = Math.max(...stats.notes, 1);
  return bloc('Mes notes',
    el('ul', { className: 'colonnes' }, stats.notes.map((combien, i) => {
      const colonne = el('span', { className: 'colonne' });
      colonne.style.height = `${(combien / max) * 100}%`;
      return el('li', { 'aria-label': `${combien} animé(s) noté(s) ${i + 1} sur 5` },
        el('strong', {}, String(combien)), el('span', { className: 'piste' }, colonne),
        el('span', {}, `${i + 1} `, icone('star')));
    })));
}

export function afficherProfil(racine, store, actions) {
  const animes = store.list();
  const stats = calculer(animes);

  racine.replaceChildren(
    el('header', { className: 'entete' }, el('h1', {}, 'Profil')),
    el('div', { className: 'tuiles' },
      tuile('tv', stats.vus, 'Animés vus'),
      tuile('play', stats.episodes, 'Épisodes vus'),
      tuile('clock', formaterDuree(stats.minutes), 'Temps passé'),
      tuile('star', stats.moyenne === null ? '–' : stats.moyenne.toFixed(1).replace('.', ','), 'Note moyenne')),
    el('p', { className: 'precision' },
      stats.estimes ? 'Temps estimé : 24 min par épisode quand la durée est inconnue.' : ''),
    repartition(stats),
    notes(stats),
    bloc('Apparence', el('div', { className: 'segments' }, THEMES.map(([theme, dessin, texte]) =>
      el('button', {
        type: 'button', 'aria-pressed': String(themeActuel() === theme),
        onclick: () => { choisirTheme(theme); afficherProfil(racine, store, actions); },
      }, icone(dessin), ` ${texte}`)))),
    bloc('Recherche', el('button', {
      type: 'button', className: 'large bascule', role: 'switch', 'aria-checked': String(lireAdulte()),
      onclick: e => {
        choisirAdulte(!lireAdulte());
        e.currentTarget.setAttribute('aria-checked', String(lireAdulte()));
      },
    }, el('span', {}, 'Contenu adulte (18+)'), el('span', { className: 'interrupteur', 'aria-hidden': 'true' }))),
    bloc('Sauvegarde', el('button', { type: 'button', className: 'large', onclick: actions.ouvrirMenu },
      icone('file-export'), ' Exporter ou importer')));

  completer(racine, store, actions, animes);
}

// Les fiches ajoutées avant les statistiques n'ont pas de durée : on la demande une fois.
async function completer(racine, store, actions, animes) {
  const manquants = animes.filter(a => !a.duree).map(a => a.id);
  if (dureesDemandees || !manquants.length || store.illisible) return;
  dureesDemandees = true;
  try {
    const parId = await durees(manquants);
    store.completerDurees(parId);
    if (parId.size && location.hash === '#/profil') afficherProfil(racine, store, actions);
  } catch {
    dureesDemandees = false; // hors connexion : l'estimation reste affichée
  }
}
