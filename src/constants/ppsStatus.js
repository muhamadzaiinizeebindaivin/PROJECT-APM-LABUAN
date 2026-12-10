// src/constants/ppsStatus.js
//
// Status Kesediaan PPS : 3 choix. Les anciennes valeurs en texte libre sont
// reconnues ("OK" → Tersedia ; tout autre texte → Isu), au cas où une ligne
// n'aurait pas été convertie par le script SQL.
import { PALETTE } from './palette';

export const PPS_STATUS = [
  { key: 'Tersedia', label: 'Tersedia', color: PALETTE.success, soft: PALETTE.successSoft },
  { key: 'Isu', label: 'Isu', color: PALETTE.orange, soft: PALETTE.orangeSoft },
  { key: 'Tidak Boleh Digunakan', label: 'Tidak Boleh Digunakan', color: PALETTE.danger, soft: PALETTE.dangerSoft },
];

export const ppsStatusKey = (p) => {
  const raw = (p?.status || '').trim();
  if (!raw || raw.toUpperCase() === 'OK') return 'Tersedia';
  const known = PPS_STATUS.find((s) => s.key.toLowerCase() === raw.toLowerCase());
  return known ? known.key : 'Isu';
};

export const ppsStatusMeta = (p) => PPS_STATUS.find((s) => s.key === ppsStatusKey(p));

// Catatan du problème (ancien texte libre si la ligne n'a pas été convertie)
export const ppsCatatan = (p) => {
  if (p?.catatan_status) return p.catatan_status;
  const raw = (p?.status || '').trim();
  const isKnown = !raw || raw.toUpperCase() === 'OK' || PPS_STATUS.some((s) => s.key.toLowerCase() === raw.toLowerCase());
  return isKnown ? '' : raw;
};

// "OK" sur le tableau de bord = Tersedia uniquement (Isu compte comme Tidak OK)
export const isPpsTersedia = (p) => ppsStatusKey(p) === 'Tersedia';
