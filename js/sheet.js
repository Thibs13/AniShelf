import { el, affiche, icone, message, tenter, panneau } from './dom.js';
import { STATUTS } from './store.js';
import { progression } from './home.js';

const CHOIX = { 'en-cours': 'En cours', 'a-voir': 'À voir', 'en-pause': 'En pause', vu: 'Vu' };

function choix(statutActuel, choisir) {
  return el('div', { className: 'duo' }, STATUTS.map(statut =>
    el('button', { type: 'button', 'aria-pressed': String(statut === statutActuel), onclick: () => choisir(statut) }, CHOIX[statut])));
}

export function ouvrirFiche(store, id, rafraichir) {
  const boite = panneau('Fiche de l’animé');
  let retraitDemande = false;

  const agir = action => {
    if (!tenter(action)) return;
    rafraichir();
    dessiner();
  };

  function dessiner() {
    const a = store.get(id);
    if (!a) return boite.close();
    const bouton = (texte, nom, action, classe = 'rond') =>
      el('button', { type: 'button', className: classe, 'aria-label': nom, onclick: action }, texte);

    boite.replaceChildren(
      el('div', { className: 'fiche-tete' }, affiche(a),
        el('div', { className: 'infos' },
          el('h2', {}, a.titre),
          el('span', { className: 'detail' }, a.episodes ? `${a.episodes} épisode${a.episodes > 1 ? 's' : ''}` : 'Nombre d’épisodes inconnu'))),
      choix(a.statut, statut => agir(() => store.changerStatut(id, statut))),
      el('div', { className: 'ligne' },
        el('span', {}, progression(a)),
        el('span', { className: 'compteur' },
          bouton(icone('minus'), 'Un épisode de moins', () => agir(() => store.changerEpisode(id, -1))),
          bouton(icone('plus'), 'Un épisode de plus', () => agir(() => store.changerEpisode(id, 1))))),
      el('div', { className: 'etoiles' }, [1, 2, 3, 4, 5].map(n =>
        bouton(icone('star', n <= (a.note ?? 0) ? 'solid' : 'regular'), `Note ${n} sur 5`,
          () => agir(() => store.noter(id, a.note === n ? null : n)), 'etoile'))),
      el('div', { className: 'pile' },
        retraitDemande
          ? bouton('Confirmer le retrait', 'Confirmer le retrait', () => agir(() => store.retirer(id)), 'retrait')
          : bouton('Retirer de la liste', 'Retirer de la liste', () => { retraitDemande = true; dessiner(); }, 'retrait'),
        bouton('Fermer', 'Fermer', () => boite.close(), '')));
  }

  dessiner();
  boite.showModal();
}

export function choisirStatut(media) {
  return new Promise(resoudre => {
    let choisi = null;
    const boite = panneau('Choisir un statut', () => resoudre(choisi));
    boite.append(
      el('div', { className: 'fiche-tete' }, affiche(media), el('h2', {}, media.titre)),
      choix(null, statut => { choisi = statut; boite.close(); }),
      el('div', { className: 'pile ligne' }, el('button', { type: 'button', onclick: () => boite.close() }, 'Annuler')));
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
