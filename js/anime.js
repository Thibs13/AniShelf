import { el, affiche, icone, tenter } from './dom.js';
import { details } from './anilist.js';
import { choix, ICONES } from './sheet.js';
import { NOMS, progression } from './home.js';
import { lireAdulte } from './reglages.js';

// Gardés pendant la visite : l'en-tête s'affiche tout de suite, et revenir en arrière ne redemande rien.
const connus = new Map();
const cacheDetails = new Map();
const RESUME_LONG = 260;

export const memoriser = media => connus.set(media.id, media);

const section = (titre, ...contenu) =>
  el('section', { className: 'section' }, el('div', { className: 'titre-section' }, el('h2', {}, titre)), contenu);

function resume(texte) {
  const paragraphe = el('p', { className: 'resume' }, texte);
  if (texte.length <= RESUME_LONG) return section('Synopsis', paragraphe);
  paragraphe.classList.add('coupe');
  const bouton = el('button', {
    type: 'button', className: 'lien', 'aria-expanded': 'false',
    onclick: () => {
      const coupe = paragraphe.classList.toggle('coupe');
      bouton.textContent = coupe ? 'Lire la suite' : 'Réduire';
      bouton.setAttribute('aria-expanded', String(!coupe));
    },
  }, 'Lire la suite');
  return section('Synopsis', paragraphe, bouton);
}

function lies(animes, store, actions) {
  return section('Dans le même univers', el('div', { className: 'rangee' }, animes.map(a => {
    const fiche = store.get(a.id);
    return el('button', { type: 'button', className: 'vignette', onclick: () => actions.ouvrirAnime(a) },
      el('span', { className: 'cadre' }, affiche(a),
        fiche && el('span', { className: 'badge', role: 'img', 'aria-label': `Dans ta liste : ${NOMS[fiche.statut]}` }, icone(ICONES[fiche.statut]))),
      el('span', { className: 'relation' }, a.lien),
      el('span', { className: 'legende' }, a.titre),
      el('span', { className: 'detail' }, [a.type, a.annee].filter(Boolean).join(' · ')));
  })));
}

const personnages = liste => section('Personnages', el('ul', { className: 'rangee personnages' }, liste.map(p =>
  el('li', {},
    p.image ? el('img', { alt: '', loading: 'lazy', decoding: 'async', src: p.image }) : el('span', { className: 'sans-portrait' }, icone('user')),
    el('span', { className: 'legende' }, p.nom)))));

function informations(d) {
  const uneDate = d.type === 'Film' || d.debut === d.fin;
  const quand = d.prochain && new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    .format(d.prochain.date);
  const lignes = [
    ['Format', d.type],
    ['Épisodes', d.media.episodes],
    ['Durée', d.media.duree && `${d.media.duree} min${d.media.episodes === 1 ? '' : ' par épisode'}`],
    ['Diffusion', d.etat],
    ['Prochain épisode', d.prochain && `Épisode ${d.prochain.episode}, ${quand}`],
    ['Saison', d.saison],
    [uneDate ? 'Sortie' : 'Début', d.debut],
    ['Fin', !uneDate && d.fin],
    ['Studio', d.studios.join(', ')],
    ['D’après', d.source],
    ['Titre original', d.titreOriginal],
    ['Titre japonais', d.titreJaponais],
  ].filter(([, valeur]) => valeur);
  if (!lignes.length) return null;
  return section('Informations', el('dl', { className: 'groupe infos-liste' },
    lignes.map(([nom, valeur]) => el('div', {}, el('dt', {}, nom), el('dd', {}, String(valeur))))));
}

export function afficherAnime(racine, store, id, actions) {
  const adulte = lireAdulte();
  const cle = `${id}:${adulte}`;
  let media = store.get(id) ?? connus.get(id) ?? cacheDetails.get(cle)?.media ?? null;
  let retraitDemande = false;

  const ambiance = el('div', { className: 'ambiance', 'aria-hidden': 'true' });
  const tete = el('header', { className: 'anime-tete' });
  const suivi = el('div', { className: 'suivi' });
  const contenu = el('div', { 'aria-live': 'polite' });
  const retrait = el('div', { className: 'zone-retrait' });

  const page = el('article', { className: 'anime' }, ambiance,
    el('button', { type: 'button', className: 'rond verre retour', 'aria-label': 'Retour', onclick: actions.retour }, icone('chevron-left')),
    tete, suivi, contenu, retrait);

  function dessinerTete(d) {
    if (!media) return;
    const faits = [d?.annee, d?.type, media.episodes && `${media.episodes} ép.`, media.duree && `${media.duree} min`].filter(Boolean);
    const image = affiche(media, true);
    if (d?.grande) {
      // La grande version remplace la petite une fois prête, sans trou à l'écran.
      const grande = new Image();
      grande.onload = () => { image.src = grande.src; };
      grande.src = d.grande;
    }
    if (media.affiche && !ambiance.firstChild) ambiance.append(el('img', { alt: '', src: media.affiche }));
    tete.replaceChildren(...[
      image,
      el('h1', {}, media.titre),
      el('p', { className: 'detail' }, faits.join(' · ')),
      d?.note && el('p', { className: 'score' }, icone('star'), el('strong', {}, d.note), ' sur 10, note AniList'),
      d?.genres.length && el('ul', { className: 'genres' }, d.genres.map(g => el('li', {}, g))),
    ].filter(Boolean));
  }

  function dessinerSuivi() {
    if (!media) return;
    const fiche = store.get(id);
    const agir = action => { if (tenter(action)) { retraitDemande = false; dessinerSuivi(); } };
    const bouton = (contenuBouton, nom, action, classe) =>
      el('button', { type: 'button', className: classe, 'aria-label': nom, onclick: action }, contenuBouton);

    suivi.replaceChildren(...[
      !fiche && el('p', { className: 'invite' }, 'Ajouter à ma liste'),
      choix(fiche?.statut, statut => agir(() => (fiche ? store.changerStatut(id, statut) : store.ajouter(media, statut)))),
      fiche && el('div', { className: 'groupe' },
        el('div', { className: 'ligne' },
          el('div', { className: 'infos' },
            el('span', { className: 'titre' }, progression(fiche)),
            fiche.episodes && el('progress', { max: fiche.episodes, value: fiche.episodeActuel, 'aria-label': 'Progression' })),
          el('div', { className: 'compteur' },
            bouton(icone('minus'), 'Un épisode de moins', () => agir(() => store.changerEpisode(id, -1)), 'rond'),
            bouton(icone('plus'), 'Un épisode de plus', () => agir(() => store.changerEpisode(id, 1)), 'rond pale'))),
        el('div', { className: 'ligne' },
          el('span', { className: 'titre' }, 'Ma note'),
          el('div', { className: 'etoiles' }, [1, 2, 3, 4, 5].map(n =>
            bouton(icone('star', n <= (fiche.note ?? 0) ? 'solid' : 'regular'), `Note ${n} sur 5`,
              () => agir(() => store.noter(id, fiche.note === n ? null : n)), 'etoile'))))),
    ].filter(Boolean));

    retrait.replaceChildren(...(fiche ? [retraitDemande
      ? bouton('Confirmer le retrait', 'Confirmer le retrait', () => agir(() => store.retirer(id)), 'large retrait confirme')
      : bouton('Retirer de ma liste', 'Retirer de ma liste', () => { retraitDemande = true; dessinerSuivi(); }, 'large retrait')] : []));
  }

  function dessinerDetails(d) {
    media ??= d.media;
    dessinerTete(d);
    dessinerSuivi();
    contenu.replaceChildren(...[
      d.resume && resume(d.resume),
      d.bandeAnnonce && el('a', { className: 'bouton large', href: d.bandeAnnonce, target: '_blank', rel: 'noopener' },
        icone('play'), 'Voir la bande-annonce'),
      d.lies.length && lies(d.lies, store, actions),
      d.personnages.length && personnages(d.personnages),
      informations(d),
    ].filter(Boolean));
  }

  async function charger() {
    contenu.replaceChildren(el('p', { className: 'vide' }, 'Chargement…'));
    try {
      const d = await details(id, { adulte });
      cacheDetails.set(cle, d);
      if (page.isConnected) dessinerDetails(d);
    } catch (erreur) {
      contenu.replaceChildren(el('div', { className: 'vide' }, el('p', {}, erreur.message),
        el('button', { type: 'button', onclick: charger }, 'Réessayer')));
    }
  }

  racine.replaceChildren(page);
  const garde = cacheDetails.get(cle);
  if (garde) return dessinerDetails(garde);
  dessinerTete();
  dessinerSuivi();
  charger();
}
