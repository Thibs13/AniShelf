import { el, affiche, icone, tenter } from './dom.js';
import { rechercher, tendances, recommandations, choisirBase, filtrerDejaPresents } from './anilist.js';
import { dernierSeulement } from './dernier.js';
import { choisirStatut } from './sheet.js';
import { ouvrirDetails } from './details.js';
import { lireAdulte } from './reglages.js';

// Gardés d'une visite à l'autre pour limiter les requêtes (AniList bloque au-delà d'un certain nombre).
let requete = '';
let cacheTendances = null;
const cacheRecos = new Map();

export function afficherAjout(racine, store) {
  const resultats = el('div', { className: 'resultats', 'aria-live': 'polite' });
  const suggestions = el('div');
  const adulte = lireAdulte();
  const chercher = dernierSeulement(texte => rechercher(texte, { adulte }));
  let attente;

  function ligne(media) {
    const present = () => store.get(media.id) !== null;
    const bouton = el('button', { type: 'button', className: 'rond pale' });
    const marquer = () => {
      bouton.replaceChildren(icone(present() ? 'check' : 'plus'));
      bouton.disabled = present();
      bouton.setAttribute('aria-label', present() ? `${media.titre} est dans ta liste` : `Ajouter ${media.titre}`);
    };
    bouton.onclick = async () => {
      const statut = await choisirStatut(media);
      if (statut && tenter(() => store.ajouter(media, statut))) marquer();
    };
    marquer();
    return el('div', { className: 'carte' },
      el('button', { type: 'button', className: 'vignette', 'aria-label': `Détails de ${media.titre}`, onclick: () => ouvrirDetails(store, media, marquer) }, affiche(media)),
      el('button', { type: 'button', className: 'infos titre', onclick: () => ouvrirDetails(store, media, marquer) }, media.titre),
      bouton);
  }

  function vignette(media) {
    const bouton = el('button', { type: 'button', className: 'vignette', 'aria-label': `Détails de ${media.titre}` },
      affiche(media), el('span', { className: 'legende' }, media.titre));
    bouton.onclick = () => ouvrirDetails(store, media, () => bouton.remove());
    return bouton;
  }

  const bloc = (titre, contenu) =>
    el('section', { className: 'section' }, el('div', { className: 'titre-section' }, el('h2', {}, titre)), contenu);
  const liste = medias => medias.slice(0, 4).map(ligne);
  const grille = medias => el('div', { className: 'grille' }, medias.map(vignette));
  const info = texte => el('p', { className: 'vide' }, texte);

  async function lancer() {
    const texte = requete.trim();
    if (texte.length < 2) {
      resultats.replaceChildren();
      suggestions.hidden = false;
      return;
    }
    suggestions.hidden = true;
    resultats.replaceChildren(info('Recherche…'));
    try {
      const medias = await chercher(texte);
      if (medias === undefined || texte !== requete.trim()) return;
      resultats.replaceChildren(...(medias.length ? medias.map(ligne) : [info('Aucun animé trouvé.')]));
    } catch (erreur) {
      resultats.replaceChildren(info(erreur.message));
    }
  }

  async function suggerer() {
    const animes = store.list();
    const base = choisirBase(animes);
    const zoneRecos = el('div');
    const zoneTendances = el('div');
    suggestions.replaceChildren(zoneRecos, zoneTendances);

    const remplir = async (zone, titre, charger, presenter, siErreur) => {
      try {
        const medias = filtrerDejaPresents(await charger(), store.list());
        zone.replaceChildren(...(medias.length ? [bloc(titre, presenter(medias))] : []));
      } catch (erreur) {
        if (siErreur) zone.replaceChildren(info(erreur.message));
      }
    };

    if (base) {
      remplir(zoneRecos, `Parce que tu as aimé ${base.titre}`, async () => {
        if (!cacheRecos.has(base.id)) cacheRecos.set(base.id, await recommandations(base.id));
        return cacheRecos.get(base.id);
      }, liste, false);
    }
    remplir(zoneTendances, 'Tendances du moment', async () => (cacheTendances ??= await tendances()), grille, true);
  }

  const champ = el('input', {
    type: 'search', value: requete, placeholder: 'Titre d’un animé', 'aria-label': 'Titre d’un animé',
    oninput: e => {
      requete = e.target.value;
      clearTimeout(attente);
      attente = setTimeout(lancer, 400);
    },
  });

  racine.replaceChildren(
    el('header', { className: 'entete' }, el('h1', {}, 'Ajouter')),
    champ, resultats, suggestions);
  suggerer();
  lancer();
}
