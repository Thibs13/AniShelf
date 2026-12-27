// Couleur de la barre d'état de l'iPhone, assortie au fond de l'app.
const FONDS = { clair: '#F5F2F6', sombre: '#000000' };

export const themeActuel = () => document.documentElement.dataset.theme ?? 'auto';

export function appliquerTheme(theme) {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  for (const balise of document.querySelectorAll('meta[name="theme-color"]')) {
    balise.content = FONDS[theme] ?? FONDS[balise.media.includes('dark') ? 'sombre' : 'clair'];
  }
}

const CLE_ADULTE = 'mes-animes:adulte';

export function lireAdulte() {
  try { return localStorage.getItem(CLE_ADULTE) === 'oui'; } catch { return false; }
}

export function choisirAdulte(actif) {
  try { localStorage.setItem(CLE_ADULTE, actif ? 'oui' : 'non'); } catch {}
}
