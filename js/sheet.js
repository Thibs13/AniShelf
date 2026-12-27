import { el, affiche, icone, message, panneau } from './dom.js';
import { STATUTS } from './store.js';

const CHOIX = { 'en-cours': 'En cours', 'a-voir': 'À voir', 'en-pause': 'En pause', vu: 'Vu' };
export const ICONES = { 'en-cours': 'play', 'a-voir': 'bookmark', 'en-pause': 'pause', vu: 'check' };

export function choix(statutActuel, choisir) {
  return el('div', { className: 'statuts verre', role: 'group', 'aria-label': 'Statut' }, STATUTS.map(statut =>
    el('button', { type: 'button', 'aria-pressed': String(statut === statutActuel), onclick: () => choisir(statut) },
      icone(ICONES[statut]), el('span', {}, CHOIX[statut]))));
}

export function choisirStatut(media) {
  return new Promise(resoudre => {
    let choisi = null;
    const boite = panneau('Choisir un statut', () => resoudre(choisi));
    boite.append(
      el('div', { className: 'fiche-tete' }, affiche(media), el('h2', {}, media.titre)),
      choix(null, statut => { choisi = statut; boite.close(); }),
      el('div', { className: 'pile' }, el('button', { type: 'button', onclick: () => boite.close() }, 'Annuler')));
    boite.showModal();
  });
}

async function exporter(store) {
  const contenu = store.exporter();
  if (contenu === null) return message('Impossible de lire la liste sur ce téléphone.');
  const nom = `anishelf-${new Date().toISOString().slice(0, 10)}`;
  const fichiers = [
    new File([contenu], `${nom}.json`, { type: 'application/json' }),
    new File([contenu], `${nom}.txt`, { type: 'text/plain' }),
  ];
  const partageable = fichiers.find(f => navigator.canShare?.({ files: [f] }));
  if (partageable) {
    try {
      await navigator.share({ files: [partageable] });
      return;
    } catch (erreur) {
      if (erreur.name === 'AbortError') return;
    }
  }
  const lien = el('a', { href: URL.createObjectURL(fichiers[0]), download: fichiers[0].name });
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
}

export function ouvrirMenu(store, rafraichir) {
  const boite = panneau('Exporter ou importer');

  const importer = async fichier => {
    const texte = await fichier.text();
    const lancer = () => {
      try {
        store.importer(texte);
      } catch (erreur) {
        menu();
        return message(erreur.message); // après menu(), qui vide le panneau
      }
      rafraichir();
      boite.close();
    };
    if (!store.aRemplacer()) return lancer();
    boite.replaceChildren(
      el('h2', {}, 'Remplacer ta liste ?'),
      el('p', {}, store.illisible
        ? 'La liste illisible sera effacée. Exporte-la d’abord si tu veux la garder.'
        : 'La liste actuelle sera remplacée par celle du fichier.'),
      el('div', { className: 'pile' },
        el('button', { type: 'button', className: 'principal', onclick: lancer }, 'Remplacer'),
        el('button', { type: 'button', onclick: () => boite.close() }, 'Annuler')));
  };

  function menu() {
    const champ = el('input', {
      type: 'file', hidden: true, accept: '.json,.txt,application/json,text/plain',
      onchange: () => champ.files[0] && importer(champ.files[0]),
    });
    boite.replaceChildren(
      el('div', { className: 'pile' },
        el('button', { type: 'button', onclick: () => exporter(store) }, icone('file-export'), ' Exporter'),
        el('button', { type: 'button', onclick: () => champ.click() }, icone('file-import'), ' Importer'),
        el('button', { type: 'button', onclick: () => boite.close() }, 'Fermer')),
      champ);
  }

  menu();
  boite.showModal();
}
