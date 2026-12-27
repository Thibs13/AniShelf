import { el, affiche, icone, tenter, champRecherche } from './dom.js';
import { rechercher, tendances, recommandations, choisirBase, filtrerDejaPresents } from './anilist.js';
import { dernierSeulement } from './dernier.js';
import { choisirStatut } from './sheet.js';
import { lireAdulte } from './reglages.js';

// Gardés d'une visite à l'autre pour limiter les requêtes (AniList bloque au-delà d'un certain nombre).
let requete = '';
let derniers = null; // { cle, medias } : la dernière recherche, pour la retrouver en revenant d'une fiche
let baseRecos = null;
let cacheTendances = null;
const cacheRecos = new Map();

export function afficherAjout(racine, store, actions, revient) {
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
      el('button', { type: 'button', className: 'vignette', 'aria-label': `Détails de ${media.titre}`, onclick: () => actions.ouvrirAnime(media) }, affiche(media)),
      el('button', { type: 'button', className: 'infos titre', onclick: () => actions.ouvrirAnime(media) }, media.titre),
      bouton);
  }

  function vignette(media) {
    return el('button', { type: 'button', className: 'vignette', 'aria-label': `Détails de ${media.titre}`, onclick: () => actions.ouvrirAnime(media) },
      affiche(media), el('span', { className: 'legende' }, media.titre));
  }

  const bloc = (titre, contenu) =>
    el('section', { className: 'section' }, el('div', { className: 'titre-section' }, el('h2', {}, titre)), contenu);
  const liste = medias => el('div', { className: 'groupe' }, medias.map(ligne));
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
    const montrer = medias => resultats.replaceChildren(medias.length ? liste(medias) : info('Aucun animé trouvé.'));
    const cle = `${adulte}:${texte}`;
    if (derniers?.cle === cle) return montrer(derniers.medias);
    resultats.replaceChildren(info('Recherche…'));
    try {
      const medias = await chercher(texte);
      if (medias === undefined || texte !== requete.trim()) return;
      derniers = { cle, medias };
      montrer(medias);
    } catch (erreur) {
      resultats.replaceChildren(info(erreur.message));
    }
  }

  async function suggerer() {
    const animes = store.list();
    // En revenant d'une fiche, on garde les mêmes recommandations ; sinon on en change.
    const base = (revient && animes.find(a => a.id === baseRecos)) || choisirBase(animes);
    baseRecos = base?.id ?? null;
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
      }, medias => liste(medias.slice(0, 4)), false);
    }
    remplir(zoneTendances, 'Tendances du moment', async () => (cacheTendances ??= await tendances()), grille, true);
  }

  const champ = champRecherche('Titre d’un animé', requete, (texte, efface) => {
    requete = texte;
    clearTimeout(attente);
    if (efface) lancer();
    else attente = setTimeout(lancer, 400);
  });

  racine.replaceChildren(
    el('header', { className: 'entete' }, el('h1', {}, 'Ajouter')),
    champ, resultats, suggestions);
  suggerer();
  lancer();
}
