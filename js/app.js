import { createStore, STATUTS } from './store.js';
import { afficherAccueil, afficherListe } from './home.js';
import { ouvrirMenu } from './sheet.js';
import { afficherAnime, memoriser } from './anime.js';
import { appliquerTheme, themeActuel } from './reglages.js';
import { afficherAjout } from './add.js';
import { afficherProfil } from './profil.js';
import { el, icone } from './dom.js';

const racine = document.querySelector('#app');
// Lire window.localStorage peut lui-même échouer : le store le traite comme une liste illisible.
const stockage = {
  getItem: cle => window.localStorage.getItem(cle),
  setItem: (cle, valeur) => window.localStorage.setItem(cle, valeur),
};
const store = createStore(stockage);

const actions = {
  ouvrirAnime: media => { memoriser(media); location.hash = `#/anime/${media.id}`; },
  ouvrirMenu: () => ouvrirMenu(store, afficher),
  ouvrirAjout: () => { location.hash = '#/ajouter'; },
  ouvrirListe: statut => { location.hash = `#/liste/${statut}`; },
  retour: () => { if (entree > 0) history.back(); else location.hash = '#/'; },
  rafraichir: () => afficher(),
};

const ONGLETS = [
  ['', 'house', 'Accueil'],
  ['ajouter', 'circle-plus', 'Ajouter'],
  ['profil', 'user', 'Profil'],
];

let ongletActif = '';

function dessinerOnglets(page) {
  // Une fiche garde allumé l'onglet d'où elle a été ouverte.
  if (page !== 'anime') ongletActif = ONGLETS.some(([nom]) => nom === page) ? page : '';
  document.querySelector('#onglets').replaceChildren(...ONGLETS.map(([nom, dessin, texte]) => {
    const lien = el('a', { href: `#/${nom}` }, icone(dessin), el('span', {}, texte));
    if (nom === ongletActif) lien.setAttribute('aria-current', 'page');
    return lien;
  }));
}

function afficher(revient = false) {
  const [, page = '', parametre] = location.hash.split('/');
  dessinerOnglets(page);
  if (page === 'ajouter') afficherAjout(racine, store, actions, revient);
  else if (page === 'anime' && /^[1-9]\d*$/.test(parametre)) afficherAnime(racine, store, Number(parametre), actions);
  else if (page === 'profil') afficherProfil(racine, store, actions);
  else if (page === 'liste' && STATUTS.includes(parametre)) afficherListe(racine, store, parametre, actions);
  else afficherAccueil(racine, store, actions);
}

// Chaque page de l'historique a un numéro : revenir en arrière retrouve l'endroit où on était.
history.scrollRestoration = 'manual';
const positions = new Map();
let entree = history.state?.n ?? 0;
history.replaceState({ n: entree }, '');

window.addEventListener('hashchange', () => {
  positions.set(entree, window.scrollY);
  const revient = history.state?.n !== undefined;
  entree = revient ? history.state.n : entree + 1;
  if (!revient) history.replaceState({ n: entree }, '');
  afficher(revient);
  const y = revient ? positions.get(entree) ?? 0 : 0;
  window.scrollTo(0, y);
  if (y) setTimeout(() => window.scrollTo(0, y)); // les suggestions déjà chargées arrivent juste après
});
appliquerTheme(themeActuel());
afficher();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
