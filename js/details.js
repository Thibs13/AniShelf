import { el, affiche, icone, tenter, panneau } from './dom.js';
import { details } from './anilist.js';
import { choisirStatut } from './sheet.js';
import { NOMS } from './home.js';

export function ouvrirDetails(store, media, auChangement) {
  const boite = panneau('Détails de l’animé');
  const faits = el('span', { className: 'detail' }, media.episodes ? `${media.episodes} ép.` : '');
  const corps = el('div', { 'aria-live': 'polite' }, el('p', { className: 'detail' }, 'Chargement…'));
  const action = el('div', { className: 'pile' });

  function dessinerAction() {
    const fiche = store.get(media.id);
    action.replaceChildren(
      fiche
        ? el('p', { className: 'dans-liste' }, icone('check'), ` Dans ta liste : ${NOMS[fiche.statut]}`)
        : el('button', {
          type: 'button', className: 'principal',
          onclick: async () => {
            const statut = await choisirStatut(media);
            if (statut && tenter(() => store.ajouter(media, statut))) { dessinerAction(); auChangement(); }
          },
        }, icone('plus'), ' Ajouter à ma liste'),
      el('button', { type: 'button', onclick: () => boite.close() }, 'Fermer'));
  }

  boite.append(
    el('div', { className: 'fiche-tete' }, affiche(media),
      el('div', { className: 'infos' }, el('h2', {}, media.titre), faits)),
    corps, action);
  dessinerAction();
  boite.showModal();

  details(media.id).then(d => {
    faits.textContent = [d.annee, d.type, media.episodes && `${media.episodes} ép.`, media.duree && `${media.duree} min`]
      .filter(Boolean).join(' · ');
    corps.replaceChildren(...[
      d.note && el('p', { className: 'score' }, icone('star'), ` ${d.note} / 10 sur AniList`),
      d.genres.length && el('ul', { className: 'genres' }, d.genres.map(g => el('li', {}, g))),
      d.resume && el('p', { className: 'resume' }, d.resume),
    ].filter(Boolean));
  }, erreur => corps.replaceChildren(el('p', { className: 'detail' }, erreur.message)));
}
