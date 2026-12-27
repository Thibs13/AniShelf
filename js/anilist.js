const URL_API = 'https://graphql.anilist.co';
const CHAMPS = 'id title { english romaji } coverImage { large } episodes duration isAdult tags { name }';
const INJOIGNABLE = 'AniList ne répond pas. Vérifie ta connexion.';

async function demander(query, variables, { fetch = globalThis.fetch, signal } = {}) {
  let reponse;
  let corps;
  try {
    reponse = await fetch(URL_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal,
    });
    if (reponse.ok) corps = await reponse.json();
  } catch {
    throw new Error(INJOIGNABLE);
  }
  if (reponse.status === 429) throw new Error('Trop de recherches, réessaie dans une minute.');
  if (!corps?.data) throw new Error(INJOIGNABLE);
  return corps.data;
}

const montrable = (m, adulte) => !m.isAdult || (adulte);
const lienSur = lien => (lien?.startsWith('https://') ? lien : '');

const versMedia = m => ({
  id: m.id,
  titre: m.title?.english ?? m.title?.romaji ?? 'Sans titre',
  affiche: lienSur(m.coverImage?.large),
  episodes: m.episodes || null,
  duree: m.duration || null,
});
const versMedias = (bruts, adulte = false) => bruts.filter(m => m && montrable(m, adulte)).map(versMedia);

async function chercherCatalogue(texte, adulte, options) {
  const data = await demander(
    `query ($texte: String) { Page(perPage: 20) { media(search: $texte, type: ANIME, isAdult: ${adulte}, sort: SEARCH_MATCH) { ${CHAMPS} } } }`,
    { texte }, options);
  return versMedias(data.Page.media, adulte);
}

// Avec l'option 18+, les deux catalogues sont interrogés puis alternés, pour qu'aucun ne noie l'autre.
export async function rechercher(texte, options = {}) {
  const listes = await Promise.all((options.adulte ? [false, true] : [false])
    .map(adulte => chercherCatalogue(texte, adulte, options)));
  const longueur = Math.max(...listes.map(l => l.length));
  return Array.from({ length: longueur }, (_, i) => listes.map(l => l[i])).flat().filter(Boolean);
}

export async function tendances(options) {
  const data = await demander(
    `query { Page(perPage: 30) { media(type: ANIME, isAdult: false, sort: TRENDING_DESC) { ${CHAMPS} } } }`,
    {}, options);
  return versMedias(data.Page.media);
}

export async function recommandations(id, options) {
  const data = await demander(
    `query ($id: Int) { Media(id: $id, type: ANIME) { recommendations(sort: RATING_DESC, perPage: 12) { nodes { mediaRecommendation { ${CHAMPS} } } } } }`,
    { id }, options);
  return versMedias(data.Media.recommendations.nodes.map(n => n.mediaRecommendation));
}

export async function durees(ids, options) {
  const parId = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const data = await demander(
      'query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids, type: ANIME) { id duration } } }',
      { ids: ids.slice(i, i + 50) }, options);
    for (const m of data.Page.media) if (m.duration) parId.set(m.id, m.duration);
  }
  return parId;
}

export function choisirBase(animes, hasard = Math.random) {
  const aimes = animes.filter(a => a.note >= 4);
  const choix = aimes.length ? aimes : animes.filter(a => a.statut === 'vu' && a.note === null);
  return choix[Math.floor(hasard() * choix.length)] ?? null;
}

export function filtrerDejaPresents(medias, animes) {
  const presents = new Set(animes.map(a => a.id));
  return medias.filter(m => !presents.has(m.id));
}

const TYPES = { TV: 'Série', TV_SHORT: 'Série courte', MOVIE: 'Film', SPECIAL: 'Spécial', OVA: 'OAV', ONA: 'Web', MUSIC: 'Clip' };
const ETATS = { FINISHED: 'Terminé', RELEASING: 'En cours de diffusion', NOT_YET_RELEASED: 'Pas encore sorti', CANCELLED: 'Annulé', HIATUS: 'En pause' };
const SAISONS = { WINTER: 'Hiver', SPRING: 'Printemps', SUMMER: 'Été', FALL: 'Automne' };
const SOURCES = {
  ORIGINAL: 'Création originale', MANGA: 'Manga', LIGHT_NOVEL: 'Light novel', VISUAL_NOVEL: 'Visual novel', VIDEO_GAME: 'Jeu vidéo',
  NOVEL: 'Roman', WEB_NOVEL: 'Roman en ligne', DOUJINSHI: 'Doujinshi', ANIME: 'Animé', LIVE_ACTION: 'Prises de vues réelles',
  GAME: 'Jeu', COMIC: 'Bande dessinée', MULTIMEDIA_PROJECT: 'Projet multimédia', PICTURE_BOOK: 'Livre illustré', OTHER: 'Autre',
};
const GENRES = {
  Adventure: 'Aventure', Comedy: 'Comédie', Drama: 'Drame', Horror: 'Horreur', 'Mahou Shoujo': 'Magical girl', Music: 'Musique',
  Mystery: 'Mystère', Psychological: 'Psychologique', 'Sci-Fi': 'Science-fiction', 'Slice of Life': 'Tranche de vie',
  Sports: 'Sport', Supernatural: 'Surnaturel',
};
// Dans l'ordre d'affichage : ce qu'on regarde avant et après, puis le reste.
const LIENS = {
  PREQUEL: 'Avant', SEQUEL: 'Suite', PARENT: 'Histoire principale', SIDE_STORY: 'Histoire parallèle', SPIN_OFF: 'Série dérivée',
  ALTERNATIVE: 'Autre version', SUMMARY: 'Résumé', COMPILATION: 'Compilation', CONTAINS: 'Contient', ADAPTATION: 'Adaptation',
  CHARACTER: 'Personnages communs',
};
const ORDRE_LIENS = [...Object.values(LIENS), 'Autre'];
const ENTITES = { '&amp;': '&', '&quot;': '"', '&#039;': '\'', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };

// Le texte est affiché avec textContent : on retire seulement la mise en forme.
const enTexte = html => html
  .replace(/[\r\n]/g, '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&(amp|quot|#039|lt|gt|nbsp);/g, e => ENTITES[e])
  .trim();

// AniList ne connaît parfois que l'année, ou l'année et le mois.
function enDate(d) {
  if (!d?.year) return null;
  if (!d.month) return String(d.year);
  return new Intl.DateTimeFormat('fr-FR', { year: 'numeric', month: 'long', ...(d.day && { day: 'numeric' }), timeZone: 'UTC' })
    .format(Date.UTC(d.year, d.month - 1, d.day || 1));
}

const annee = m => m.seasonYear ?? m.startDate?.year ?? null;

function lierAnimes(aretes, adulte) {
  return aretes
    .filter(({ node }) => node?.type === 'ANIME' && montrable(node, adulte))
    .map(({ relationType, node }) => ({
      ...versMedia(node), lien: LIENS[relationType] ?? 'Autre', type: TYPES[node.format] ?? null, annee: annee(node),
    }))
    .sort((a, b) => ORDRE_LIENS.indexOf(a.lien) - ORDRE_LIENS.indexOf(b.lien) || (a.annee ?? 9999) - (b.annee ?? 9999));
}

const REQUETE_DETAILS = `query ($id: Int) { Media(id: $id, type: ANIME) {
  id title { english romaji native } coverImage { large extraLarge } episodes duration isAdult tags { name }
  season seasonYear startDate { year month day } endDate { year month day } format status source averageScore genres
  description(asHtml: false) studios(isMain: true) { nodes { name } } nextAiringEpisode { episode airingAt } trailer { id site }
  characters(sort: [ROLE, RELEVANCE], perPage: 12) { edges { node { name { full } image { medium } } } }
  relations { edges { relationType(version: 2) node { ${CHAMPS} type format seasonYear startDate { year } } } }
} }`;

export async function details(id, { adulte = false, ...options } = {}) {
  const { Media: m } = await demander(REQUETE_DETAILS, { id }, options);
  // L'option 18+ ne compte pas ici : la fiche peut être celle d'un animé déjà dans la liste.
  if (!montrable(m, true)) throw new Error('Cette fiche n’est pas disponible.');
  const media = versMedia(m);
  const video = m.trailer?.site === 'youtube' ? m.trailer.id?.trim() : null;
  const autreTitre = titre => (titre && titre !== media.titre ? titre : null);
  return {
    media,
    grande: lienSur(m.coverImage?.extraLarge),
    titreOriginal: autreTitre(m.title?.romaji),
    titreJaponais: autreTitre(m.title?.native),
    annee: annee(m),
    type: TYPES[m.format] ?? null,
    etat: ETATS[m.status] ?? null,
    saison: SAISONS[m.season] && m.seasonYear ? `${SAISONS[m.season]} ${m.seasonYear}` : null,
    debut: enDate(m.startDate),
    fin: enDate(m.endDate),
    source: SOURCES[m.source] ?? null,
    studios: m.studios?.nodes?.map(s => s.name) ?? [],
    note: m.averageScore ? (m.averageScore / 10).toFixed(1).replace('.', ',') : null,
    genres: (m.genres ?? []).map(g => GENRES[g] ?? g),
    resume: m.isAdult ? '' : enTexte(m.description ?? ''),
    prochain: m.nextAiringEpisode
      ? { episode: m.nextAiringEpisode.episode, date: new Date(m.nextAiringEpisode.airingAt * 1000) } : null,
    bandeAnnonce: !m.isAdult && /^[\w-]{11}$/.test(video ?? '') ? `https://www.youtube.com/watch?v=${video}` : null,
    personnages: m.isAdult ? [] : (m.characters?.edges ?? []).filter(e => e.node?.name?.full)
      .map(({ node }) => ({ nom: node.name.full, image: lienSur(node.image?.medium) })),
    lies: lierAnimes(m.relations?.edges ?? [], adulte),
  };
}
