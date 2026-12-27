export function el(balise, props = {}, ...enfants) {
  const noeud = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(props)) {
    if (cle.startsWith('aria-') || cle === 'role') noeud.setAttribute(cle, valeur);
    else noeud[cle] = valeur;
  }
  noeud.append(...enfants.flat().filter(e => e !== null && e !== false && e !== undefined));
  return noeud;
}

export const icone = (nom, style = 'solid') => el('i', { className: `fa-${style} fa-${nom}`, 'aria-hidden': 'true' });

export function affiche({ titre, affiche: lien }, prioritaire = false) {
  const remplacement = () => el('span', { className: 'affiche sans-image' }, titre);
  if (!lien) return remplacement();
  // src en dernier : les réglages doivent être posés avant que le téléchargement parte.
  const image = el('img', {
    className: 'affiche', alt: '', decoding: 'async',
    loading: prioritaire ? 'eager' : 'lazy', fetchPriority: prioritaire ? 'high' : 'auto', src: lien,
  });
  image.onerror = () => image.replaceWith(remplacement());
  return image;
}

// Champ de recherche avec sa croix ; saisie(texte, efface) est appelée à chaque changement.
export function champRecherche(nom, valeur, saisie) {
  const champ = el('input', {
    type: 'search', value: valeur, placeholder: nom, 'aria-label': nom, autocomplete: 'off', enterKeyHint: 'search',
    oninput: () => { effacer.hidden = !champ.value; saisie(champ.value, false); },
    onkeydown: e => { if (e.key === 'Enter') champ.blur(); }, // range le clavier
  });
  const effacer = el('button', {
    type: 'button', className: 'effacer', 'aria-label': 'Effacer la recherche', hidden: !valeur,
    onclick: () => { champ.value = ''; effacer.hidden = true; saisie('', true); champ.focus(); },
  }, icone('circle-xmark'));
  return el('div', { className: 'recherche verre' }, icone('magnifying-glass'), champ, effacer);
}

export function message(texte) {
  document.querySelector('.message')?.remove();
  const noeud = el('p', { className: 'message', role: 'status' }, texte);
  const ouverts = document.querySelectorAll('dialog[open]');
  (ouverts[ouverts.length - 1] ?? document.body).append(noeud);
  setTimeout(() => noeud.remove(), 3500);
}

export function tenter(action) {
  try {
    action();
    return true;
  } catch (erreur) {
    message(erreur.message);
    return false;
  }
}

export const horsDe = (cadre, x, y) => x < cadre.left || x > cadre.right || y < cadre.top || y > cadre.bottom;

// Panneau en bas de l'écran ; touche le fond ou Échap pour le fermer.
export function panneau(nom, aLaFermeture) {
  const boite = el('dialog', { 'aria-label': nom });
  boite.addEventListener('click', e => {
    // La cible est aussi le panneau quand on touche ses marges : on vérifie la position.
    if (e.target === boite && horsDe(boite.getBoundingClientRect(), e.clientX, e.clientY)) boite.close();
  });
  boite.addEventListener('close', () => { boite.remove(); aLaFermeture?.(); });
  document.body.append(boite);
  return boite;
}
