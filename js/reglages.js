const CLE_ADULTE = 'mes-animes:adulte';

export function lireAdulte() {
  try { return localStorage.getItem(CLE_ADULTE) === 'oui'; } catch { return false; }
}

export function choisirAdulte(actif) {
  try { localStorage.setItem(CLE_ADULTE, actif ? 'oui' : 'non'); } catch {}
}
