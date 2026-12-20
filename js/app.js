import { createStore, STATUTS } from './store.js';
import { afficherAccueil, afficherListe } from './home.js';
import { ouvrirFiche, ouvrirMenu } from './sheet.js';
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
  ouvrirFiche: id => ouvrirFiche(store, id, afficher),
  ouvrirMenu: () => ouvrirMenu(store, afficher),
  ouvrirAjout: () => { location.hash = '#/ajouter'; },
  ouvrirListe: statut => { location.hash = `#/liste/${statut}`; },
  retour: () => { location.hash = '#/'; },
  rafraichir: () => afficher(),
};

const ONGLETS = [
  ['', 'house', 'Accueil'],
  ['ajouter', 'circle-plus', 'Ajouter'],
  ['profil', 'user', 'Profil'],
];

function dessinerOnglets(page) {
  const actif = ONGLETS.some(([nom]) => nom === page) ? page : '';
  document.querySelector('#onglets').replaceChildren(...ONGLETS.map(([nom, dessin, texte]) => {
    const lien = el('a', { href: `#/${nom}` }, icone(dessin), el('span', {}, texte));
    if (nom === actif) lien.setAttribute('aria-current', 'page');
    return lien;
  }));
}

function afficher() {
  const [, page = '', parametre] = location.hash.split('/');
  dessinerOnglets(page);
  if (page === 'ajouter') afficherAjout(racine, store);
  else if (page === 'profil') afficherProfil(racine, store, actions);
  else if (page === 'liste' && STATUTS.includes(parametre)) afficherListe(racine, store, parametre, actions);
  else afficherAccueil(racine, store, actions);
}

window.addEventListener('hashchange', () => { afficher(); window.scrollTo(0, 0); });
afficher();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
