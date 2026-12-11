// src/screens/sekretariat/data/dataEntryUtils.js
//
// Outils communs à l'onglet Data (Sekretariat) et au formulaire public
// "Laporan Pemantauan" (bouton Pemantauan de la page de connexion).
import React from 'react';
import { Platform, TextInput } from 'react-native';
import { PALETTE } from '../../../constants/palette';

export const pad2 = (n) => String(n).padStart(2, '0');

// Date du jour "YYYY-MM-DD" et heure "HH:MM" (heure locale)
export const todayDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
export const nowTime = () => {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

// "YYYY-MM-DD" + "HH:MM" (heure locale) → ISO pour la base
export const toIsoDateTime = (date, time) => {
  if (!date) return null;
  const d = new Date(`${date}T${time || '00:00'}:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

// ISO → { date: "YYYY-MM-DD", time: "HH:MM" } en heure locale
export const splitIso = (iso) => {
  if (!iso) return { date: '', time: '' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };
  return {
    date: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
    time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
  };
};

export const formatTarikh = (iso) => (iso ? new Date(iso).toLocaleDateString('ms-MY') : '-');
export const formatMasa = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${pad2(d.getHours())}${pad2(d.getMinutes())}H`;
};

export const intOrNull = (v) => (v === '' || v == null ? null : (Number.isNaN(parseInt(v, 10)) ? null : parseInt(v, 10)));
export const numOrNull = (v) => (v === '' || v == null ? null : (Number.isNaN(Number(v)) ? null : Number(v)));
export const textOrNull = (v) => ((v || '').trim() ? v.trim() : null);

// Champ date / heure : <input type="date|time"> sur le web, texte sinon
export function DateTimeField({ type = 'date', value, onChange, editable = true, style }) {
  if (Platform.OS === 'web') {
    return React.createElement('input', {
      type,
      value: value || '',
      disabled: !editable,
      onChange: (e) => onChange(e.target.value),
      style: {
        padding: 12, borderRadius: 10, border: `1px solid ${PALETTE.cardLightBorder}`,
        backgroundColor: '#fafafa', fontSize: 14, color: PALETTE.textDark, fontFamily: 'inherit',
        width: '100%', boxSizing: 'border-box', ...(style || {}),
      },
    });
  }
  return (
    <TextInput
      value={value || ''}
      onChangeText={onChange}
      editable={editable}
      placeholder={type === 'date' ? 'YYYY-MM-DD' : 'HH:MM'}
      style={[{ padding: 12, borderRadius: 10, borderWidth: 1, borderColor: PALETTE.cardLightBorder, backgroundColor: '#fafafa', fontSize: 14 }, style]}
    />
  );
}
