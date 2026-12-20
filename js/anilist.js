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

const versMedias = (bruts, adulte = false) => bruts
  .map(m => ({
    id: m.id,
    titre: m.title?.english ?? m.title?.romaji ?? 'Sans titre',
    affiche: m.coverImage?.large?.startsWith('https://') ? m.coverImage.large : '',
    episodes: m.episodes || null,
    duree: m.duration || null,
  }));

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
const ENTITES = { '&amp;': '&', '&quot;': '"', '&#039;': '\'', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };

// Le texte est affiché avec textContent : on retire seulement la mise en forme.
const enTexte = html => html
  .replace(/\n/g, '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&(amp|quot|#039|lt|gt|nbsp);/g, e => ENTITES[e])
  .trim();

export async function details(id, options) {
  const { Media: m } = await demander(
    'query ($id: Int) { Media(id: $id, type: ANIME) { seasonYear startDate { year } format averageScore genres isAdult description(asHtml: false) } }',
    { id }, options);
  return {
    annee: m.seasonYear ?? m.startDate?.year ?? null,
    type: TYPES[m.format] ?? null,
    note: m.averageScore ? (m.averageScore / 10).toFixed(1).replace('.', ',') : null,
    genres: m.genres ?? [],
    resume: m.isAdult ? '' : enTexte(m.description ?? ''),
  };
}
