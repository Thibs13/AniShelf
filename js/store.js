export const STATUTS = ['en-cours', 'a-voir', 'en-pause', 'vu'];
const CLE = 'mes-animes:v1';

const entier = (v, min) => Number.isInteger(v) && v >= min;

const ficheValide = a =>
  a !== null && typeof a === 'object' &&
  entier(a.id, 1) &&
  typeof a.titre === 'string' &&
  typeof a.affiche === 'string' && (a.affiche === '' || a.affiche.startsWith('https://')) &&
  (a.episodes === null || entier(a.episodes, 1)) &&
  STATUTS.includes(a.statut) &&
  entier(a.episodeActuel, 0) &&
  (a.note === null || (entier(a.note, 1) && a.note <= 5)) &&
  typeof a.ajouteLe === 'string' &&
  // Absents des anciennes listes, donc facultatifs : sans eux, la fiche reste valable.
  (a.duree === undefined || a.duree === null || entier(a.duree, 1)) &&
  (a.rang === undefined || Number.isSafeInteger(a.rang));

function lire(texte) {
  const animes = JSON.parse(texte)?.animes;
  if (!Array.isArray(animes) || !animes.every(ficheValide) || new Set(animes.map(a => a.id)).size !== animes.length) {
    throw new Error('liste invalide');
  }
  return animes;
}

const serialiser = animes => JSON.stringify({ version: 1, animes });
const simplifier = texte => texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

// Ordre d'affichage : petit rang en haut. Les fiches d'avant n'en ont pas : elles valent 0
// et gardent entre elles leur ordre d'origine, la plus récente en tête.
const rang = a => a.rang ?? 0;
const parRang = (a, b) => rang(a) - rang(b) || b.ajouteLe.localeCompare(a.ajouteLe);

export function createStore(storage, now = () => new Date()) {
  let animes = [];
  let brut = null;

  const store = {
    illisible: false,
    list: () => animes.map(a => ({ ...a })),
    get: id => store.list().find(a => a.id === id) ?? null,
    parStatut: statut => store.list().filter(a => a.statut === statut).sort(parRang),
    chercher: texte => store.list().filter(a => simplifier(a.titre).includes(simplifier(texte))).sort(parRang),

    ajouter(media, statut) {
      verifierStatut(statut);
      if (animes.some(a => a.id === media.id)) throw new Error('Cet animé est déjà dans ta liste.');
      const { id, titre, affiche, episodes, duree = null } = media;
      const episodeActuel = statut === 'vu' ? episodes ?? 0 : 0;
      const fiche = { id, titre, affiche, episodes, duree, statut, episodeActuel, note: null, ajouteLe: now().toISOString(), rang: enDernier() };
      // Même contrôle qu'à la lecture : une fiche refusée ensuite bloquerait toute la liste.
      if (!ficheValide(fiche)) throw new Error('Impossible d’ajouter cet animé : sa fiche est incomplète.');
      ecrire([...animes, fiche]);
    },
    changerStatut(id, statut) {
      verifierStatut(statut);
      modifier(id, a => (a.statut === statut ? {} : {
        statut,
        episodeActuel: statut === 'vu' && a.episodes ? a.episodes : a.episodeActuel,
        rang: enDernier(),
      }));
    },
    changerEpisode(id, delta) {
      modifier(id, a => {
        const episodeActuel = Math.min(Math.max(a.episodeActuel + delta, 0), a.episodes ?? Infinity);
        const remonte = a.statut === 'en-cours' && episodeActuel > a.episodeActuel;
        return remonte ? { episodeActuel, rang: enPremier() } : { episodeActuel };
      });
    },
    noter(id, note) {
      if (note !== null && !(entier(note, 1) && note <= 5)) throw new Error('La note va de 1 à 5.');
      modifier(id, () => ({ note }));
    },
    completerDurees(parId) {
      const manque = a => !a.duree && parId.has(a.id);
      if (animes.some(manque)) ecrire(animes.map(a => (manque(a) ? { ...a, duree: parId.get(a.id) } : a)));
    },
    retirer(id) {
      ecrire(animes.filter(a => a.id !== id));
    },
    aRemplacer: () => store.illisible || animes.length > 0,
    exporter: () => (store.illisible ? brut : serialiser(animes)),
    importer(texte) {
      let nouveaux;
      try {
        nouveaux = lire(texte);
      } catch {
        throw new Error('Ce fichier n’est pas une liste AniShelf.');
      }
      enregistrer(nouveaux);
      store.illisible = false;
    },
  };

  function verifierStatut(statut) {
    if (!STATUTS.includes(statut)) throw new Error('Statut inconnu.');
  }

  const enDernier = () => Math.max(0, ...animes.map(rang)) + 1;
  const enPremier = () => Math.min(0, ...animes.map(rang)) - 1;

  function enregistrer(suivants) {
    try {
      storage.setItem(CLE, serialiser(suivants));
    } catch {
      throw new Error('Impossible d’enregistrer sur ce téléphone.');
    }
    animes = suivants;
  }

  function ecrire(suivants) {
    if (store.illisible) throw new Error('Ta liste enregistrée est illisible : exporte-la ou importe une sauvegarde.');
    enregistrer(suivants);
  }

  function modifier(id, changement) {
    if (!animes.some(a => a.id === id)) throw new Error('Animé introuvable.');
    ecrire(animes.map(a => (a.id === id ? { ...a, ...changement(a) } : a)));
  }

  try {
    brut = storage.getItem(CLE);
    if (brut !== null) animes = lire(brut);
  } catch {
    store.illisible = true;
  }

  return store;
}
