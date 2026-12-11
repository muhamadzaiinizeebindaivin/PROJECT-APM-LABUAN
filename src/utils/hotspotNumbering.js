// src/utils/hotspotNumbering.js
//
// No. hotspot = numéro courant (1, 2, 3…) dans l'ordre de la liste, par catégorie.
// Il n'est plus saisi : ref_no ne sert qu'à garder l'ordre (un nouveau hotspot
// reçoit max + 1, donc arrive en fin de liste). Si un hotspot est supprimé,
// la numérotation se resserre.

// Ordre : ref_no numérique croissant, puis ref_no texte, puis sans ref_no (date de création)
export const compareHotspots = (a, b) => {
  const numA = parseFloat(a.ref_no);
  const numB = parseFloat(b.ref_no);
  const validA = !Number.isNaN(numA);
  const validB = !Number.isNaN(numB);
  if (validA && validB && numA !== numB) return numA - numB;
  if (validA !== validB) return validA ? -1 : 1;
  const textCmp = String(a.ref_no || '').localeCompare(String(b.ref_no || ''));
  if (textCmp !== 0) return textCmp;
  return String(a.created_at || '').localeCompare(String(b.created_at || ''));
};

// Ajoute `no` (1, 2, 3… par catégorie) à chaque hotspot, liste triée
export const withRunningNo = (list) => {
  const counters = {};
  return [...list].sort(compareHotspots).map((h) => {
    counters[h.category] = (counters[h.category] || 0) + 1;
    return { ...h, no: counters[h.category] };
  });
};

// ref_no pour un nouveau hotspot : plus grand ref_no numérique de la catégorie + 1
export const nextRefNo = (list, category) => {
  const nums = list
    .filter((h) => h.category === category)
    .map((h) => parseFloat(h.ref_no))
    .filter((n) => !Number.isNaN(n));
  return String((nums.length ? Math.max(...nums) : 0) + 1);
};
