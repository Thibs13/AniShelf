// Seul le résultat du dernier appel compte : les appels dépassés donnent undefined.
export function dernierSeulement(fn) {
  let numero = 0;
  return async (...args) => {
    const mien = ++numero;
    try {
      const resultat = await fn(...args);
      return mien === numero ? resultat : undefined;
    } catch (erreur) {
      if (mien === numero) throw erreur;
      return undefined;
    }
  };
}
