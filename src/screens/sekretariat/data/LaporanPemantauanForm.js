// src/screens/sekretariat/data/LaporanPemantauanForm.js
//
// Formulaire "Laporan Awal Pemantauan" (même format que le message WhatsApp) :
// Tarikh, Masa, Lokasi, Jumlah rumah terjejas, PPS, Agensi di lapangan,
// Bacaan air, Tindakan — coordonnées facultatives (Pilih Lokasi).
//
//   publicMode = true  : bouton "Pemantauan" de la page de connexion (opérateur hors
//                        système) → ajoute Nama + Kod Akses, pas de champ Status
//   publicMode = false : onglet Data de Sekretariat (staff) → champ Status Aktif / Selesai
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Modal, ActivityIndicator } from 'react-native';
import { X, MapPin } from 'lucide-react-native';
import { appStyles as styles } from '../../../styles/appStyles';
import { PALETTE } from '../../../constants/palette';
import PilihLokasiModal from '../../../components/PilihLokasiModal';
import { DateTimeField, todayDate, nowTime, splitIso } from './dataEntryUtils';

const emptyValues = () => ({
  tarikh: todayDate(), masa: nowTime(), lokasi: '', jumlah_rumah_terjejas: '', pps: '',
  agensi_di_lapangan: '', bacaan_air: '', tindakan: 'PEMANTAUAN', status: 'active',
  latitude: '', longitude: '', nama: '', kod: '',
});

// Ligne en base → valeurs du formulaire
export const pemantauanToForm = (p) => {
  const { date, time } = splitIso(p.tarikh_laporan || p.created_at);
  return {
    ...emptyValues(),
    tarikh: date, masa: time,
    lokasi: p.lokasi || '',
    jumlah_rumah_terjejas: p.jumlah_rumah_terjejas != null ? String(p.jumlah_rumah_terjejas) : '',
    pps: p.pps || '',
    agensi_di_lapangan: p.agensi_di_lapangan || '',
    bacaan_air: p.bacaan_air || '',
    tindakan: p.tindakan || '',
    status: p.status === 'resolved' ? 'resolved' : 'active',
    latitude: p.latitude != null ? String(p.latitude) : '',
    longitude: p.longitude != null ? String(p.longitude) : '',
  };
};

const Field = ({ label, children, required }) => (
  <>
    <Text style={styles.inputLabel}>{label}{required ? ' *' : ''}</Text>
    {children}
  </>
);

export default function LaporanPemantauanForm({ visible, title, initial, publicMode = false, onSubmit, onClose }) {
  const [v, setV] = useState(emptyValues());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pilihLokasiOpen, setPilihLokasiOpen] = useState(false);
  const [missingLokasi, setMissingLokasi] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setV(initial ? { ...emptyValues(), ...initial } : emptyValues());
    setError('');
    setMissingLokasi(false);
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const set = (key) => (val) => setV((cur) => ({ ...cur, [key]: val }));
  const hasLokasi = v.latitude !== '' && v.longitude !== '';

  const handleSubmit = async () => {
    if (publicMode && !v.nama.trim()) return setError('Sila isi Nama Pelapor.');
    if (publicMode && !v.kod.trim()) return setError('Sila isi Kod Akses.');
    if (!v.tarikh) return setError('Sila isi Tarikh.');
    if (!v.lokasi.trim()) {
      setMissingLokasi(true);
      return setError('Sila isi Nama Lokasi.');
    }
    setError('');
    setSaving(true);
    const result = await onSubmit(v);
    setSaving(false);
    if (result?.error) setError(result.error);
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContainer, { maxWidth: 640 }]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title || 'Laporan Awal Pemantauan'}</Text>
            <TouchableOpacity onPress={onClose}><X size={24} color={PALETTE.textMutedDark} /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalForm}>
            {publicMode && (
              <>
                <Field label="Nama Pelapor" required>
                  <TextInput style={styles.input} value={v.nama} onChangeText={set('nama')} />
                </Field>
                <Field label="Kod Akses" required>
                  <TextInput style={styles.input} value={v.kod} onChangeText={set('kod')} secureTextEntry autoCapitalize="characters" />
                </Field>
              </>
            )}

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Field label="Tarikh" required><DateTimeField type="date" value={v.tarikh} onChange={set('tarikh')} /></Field>
              </View>
              <View style={styles.halfCol}>
                <Field label="Masa"><DateTimeField type="time" value={v.masa} onChange={set('masa')} /></Field>
              </View>
            </View>

            <Field label="Nama Lokasi (kampung / jalan / kawasan)" required>
              <TextInput
                style={[styles.input, missingLokasi && { borderColor: PALETTE.danger, borderWidth: 1.5 }]}
                value={v.lokasi}
                onChangeText={(t) => { set('lokasi')(t); if (missingLokasi && t.trim()) setMissingLokasi(false); }}
              />
              {missingLokasi && (
                <Text style={{ color: PALETTE.danger, fontSize: 11, fontWeight: '700', marginTop: 4 }}>
                  Sila tulis nama lokasi (titik pada peta sahaja tidak mencukupi).
                </Text>
              )}
            </Field>

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Field label="Jumlah Rumah Terjejas">
                  <TextInput style={styles.input} keyboardType="number-pad" value={v.jumlah_rumah_terjejas} onChangeText={(t) => set('jumlah_rumah_terjejas')(t.replace(/[^0-9]/g, ''))} />
                </Field>
              </View>
              <View style={styles.halfCol}>
                <Field label="Bacaan Air">
                  <TextInput style={styles.input} value={v.bacaan_air} onChangeText={set('bacaan_air')} />
                </Field>
              </View>
            </View>

            <Field label="PPS">
              <TextInput style={styles.input} value={v.pps} onChangeText={set('pps')} />
            </Field>
            <Field label="Agensi di Lapangan">
              <TextInput style={styles.input} value={v.agensi_di_lapangan} onChangeText={set('agensi_di_lapangan')} />
            </Field>
            <Field label="Tindakan">
              <TextInput style={styles.input} value={v.tindakan} onChangeText={set('tindakan')} />
            </Field>

            {!publicMode && (
              <Field label="Status">
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[{ key: 'active', label: 'Aktif', color: PALETTE.orange }, { key: 'resolved', label: 'Selesai', color: PALETTE.success }].map((s) => {
                    const sel = v.status === s.key;
                    return (
                      <TouchableOpacity key={s.key} onPress={() => set('status')(s.key)}
                        style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: sel ? s.color : PALETTE.cardLightBorder, backgroundColor: sel ? s.color + '18' : '#fafafa' }}>
                        <Text style={{ fontSize: 13, fontWeight: sel ? '800' : '600', color: sel ? s.color : PALETTE.textMutedDark }}>{s.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </Field>
            )}

            <Field label="Titik pada Peta (pilihan)">
              <TouchableOpacity
                onPress={() => setPilihLokasiOpen(true)}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: PALETTE.orange, backgroundColor: PALETTE.softOrangeBg }}
              >
                <MapPin size={16} color={PALETTE.orange} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: PALETTE.orange }}>
                  {hasLokasi ? `${Number(v.latitude).toFixed(5)}, ${Number(v.longitude).toFixed(5)} — Tukar` : 'Pilih Lokasi pada Peta'}
                </Text>
              </TouchableOpacity>
              {hasLokasi && (
                <TouchableOpacity onPress={() => setV((cur) => ({ ...cur, latitude: '', longitude: '' }))} style={{ alignSelf: 'flex-end', marginTop: 4 }}>
                  <Text style={{ fontSize: 11, color: PALETTE.danger, fontWeight: '700' }}>Buang lokasi</Text>
                </TouchableOpacity>
              )}
            </Field>

            {!!error && <Text style={{ color: PALETTE.danger, fontSize: 12, fontWeight: '700', marginTop: 10 }}>{error}</Text>}

            <TouchableOpacity style={[styles.saveButton, saving && { opacity: 0.7 }]} onPress={handleSubmit} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>{publicMode ? 'Hantar Laporan' : 'Simpan Laporan'}</Text>}
            </TouchableOpacity>
            <View style={{ height: 20 }} />
          </ScrollView>
        </View>
      </View>
      <PilihLokasiModal
        visible={pilihLokasiOpen}
        tajuk="Lokasi Pemantauan"
        awal={hasLokasi ? { lat: Number(v.latitude), lng: Number(v.longitude) } : null}
        onClose={() => setPilihLokasiOpen(false)}
        onSimpan={(lat, lng) => { setPilihLokasiOpen(false); setV((cur) => ({ ...cur, latitude: String(lat), longitude: String(lng) })); }}
      />
    </Modal>
  );
}
