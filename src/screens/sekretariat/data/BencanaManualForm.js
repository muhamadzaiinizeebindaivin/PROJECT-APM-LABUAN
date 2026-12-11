// src/screens/sekretariat/data/BencanaManualForm.js
//
// Saisie manuelle d'une bencana (données reçues hors système, ex. WhatsApp) :
// enregistrée dans sekretariat_bencana_points avec sumber = 'manual'.
// Les coordonnées sont facultatives : sans elles, la bencana n'apparaît pas
// sur la carte mais compte dans les totaux (onglet Data, tableau de bord).
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Modal, ActivityIndicator } from 'react-native';
import { X, MapPin } from 'lucide-react-native';
import { appStyles as styles } from '../../../styles/appStyles';
import { PALETTE } from '../../../constants/palette';
import PilihLokasiModal from '../../../components/PilihLokasiModal';
import { DateTimeField, todayDate } from './dataEntryUtils';

const emptyValues = (categories) => ({
  category: categories[0]?.key || '', jenis_bencana: '', tarikh: todayDate(), lokasi: '',
  jumlah_kir: '', jumlah_mangsa: '', jumlah_rumah_terjejas: '', pps: '', description: '',
  status: 'active', latitude: '', longitude: '',
});

export const bencanaToForm = (b) => ({
  category: b.category || '',
  jenis_bencana: b.jenis_bencana || '',
  tarikh: b.tarikh || (b.created_at ? b.created_at.slice(0, 10) : todayDate()),
  lokasi: b.lokasi || '',
  jumlah_kir: b.jumlah_kir != null ? String(b.jumlah_kir) : '',
  jumlah_mangsa: b.jumlah_mangsa != null ? String(b.jumlah_mangsa) : '',
  jumlah_rumah_terjejas: b.jumlah_rumah_terjejas != null ? String(b.jumlah_rumah_terjejas) : '',
  pps: b.pps || '',
  description: b.description || '',
  status: b.status === 'resolved' ? 'resolved' : 'active',
  latitude: b.latitude != null ? String(b.latitude) : '',
  longitude: b.longitude != null ? String(b.longitude) : '',
});

const NumberInput = ({ value, onChange }) => (
  <TextInput style={styles.input} keyboardType="number-pad" value={value} onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ''))} />
);

export default function BencanaManualForm({ visible, title, initial, categories, onSubmit, onClose }) {
  const [v, setV] = useState(emptyValues(categories));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pilihLokasiOpen, setPilihLokasiOpen] = useState(false);
  const [missingLokasi, setMissingLokasi] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setV(initial ? { ...emptyValues(categories), ...initial } : emptyValues(categories));
    setError('');
    setMissingLokasi(false);
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const set = (key) => (val) => setV((cur) => ({ ...cur, [key]: val }));
  const hasLokasi = v.latitude !== '' && v.longitude !== '';

  const handleSubmit = async () => {
    if (!v.category) return setError('Sila pilih Kategori.');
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
            <Text style={styles.modalTitle}>{title || 'Tambah Rekod Bencana'}</Text>
            <TouchableOpacity onPress={onClose}><X size={24} color={PALETTE.textMutedDark} /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalForm}>
            <Text style={styles.inputLabel}>Kategori *</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {categories.map((c) => {
                const sel = v.category === c.key;
                const color = c.color || PALETTE.orange;
                return (
                  <TouchableOpacity key={c.key} onPress={() => set('category')(c.key)}
                    style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1.5, borderColor: sel ? color : PALETTE.cardLightBorder, backgroundColor: sel ? color + '18' : '#fafafa' }}>
                    <Text style={{ fontSize: 12, fontWeight: sel ? '800' : '600', color: sel ? color : PALETTE.textMutedDark }}>{c.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Jenis Bencana</Text>
                <TextInput style={styles.input} value={v.jenis_bencana} onChangeText={set('jenis_bencana')} />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Tarikh *</Text>
                <DateTimeField type="date" value={v.tarikh} onChange={set('tarikh')} />
              </View>
            </View>

            <Text style={styles.inputLabel}>Nama Lokasi (kampung / jalan / kawasan) *</Text>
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

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Jumlah KIR</Text>
                <NumberInput value={v.jumlah_kir} onChange={set('jumlah_kir')} />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Jumlah Mangsa</Text>
                <NumberInput value={v.jumlah_mangsa} onChange={set('jumlah_mangsa')} />
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Rumah Terjejas</Text>
                <NumberInput value={v.jumlah_rumah_terjejas} onChange={set('jumlah_rumah_terjejas')} />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>PPS</Text>
                <TextInput style={styles.input} value={v.pps} onChangeText={set('pps')} />
              </View>
            </View>

            <Text style={styles.inputLabel}>Catatan</Text>
            <TextInput style={[styles.input, { height: 60, textAlignVertical: 'top' }]} multiline value={v.description} onChangeText={set('description')} />

            <Text style={styles.inputLabel}>Status</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[{ key: 'active', label: 'Belum Selesai', color: PALETTE.orange }, { key: 'resolved', label: 'Selesai', color: PALETTE.success }].map((s) => {
                const sel = v.status === s.key;
                return (
                  <TouchableOpacity key={s.key} onPress={() => set('status')(s.key)}
                    style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: sel ? s.color : PALETTE.cardLightBorder, backgroundColor: sel ? s.color + '18' : '#fafafa' }}>
                    <Text style={{ fontSize: 13, fontWeight: sel ? '800' : '600', color: sel ? s.color : PALETTE.textMutedDark }}>{s.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.inputLabel}>Titik pada Peta (pilihan)</Text>
            <TouchableOpacity
              onPress={() => setPilihLokasiOpen(true)}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: PALETTE.orange, backgroundColor: PALETTE.softOrangeBg }}
            >
              <MapPin size={16} color={PALETTE.orange} />
              <Text style={{ fontSize: 13, fontWeight: '800', color: PALETTE.orange }}>
                {hasLokasi ? `${Number(v.latitude).toFixed(5)}, ${Number(v.longitude).toFixed(5)} — Tukar` : 'Pilih Lokasi pada Peta'}
              </Text>
            </TouchableOpacity>

            {!!error && <Text style={{ color: PALETTE.danger, fontSize: 12, fontWeight: '700', marginTop: 10 }}>{error}</Text>}

            <TouchableOpacity style={[styles.saveButton, saving && { opacity: 0.7 }]} onPress={handleSubmit} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Simpan Rekod</Text>}
            </TouchableOpacity>
            <View style={{ height: 20 }} />
          </ScrollView>
        </View>
      </View>
      <PilihLokasiModal
        visible={pilihLokasiOpen}
        tajuk="Lokasi Bencana"
        awal={hasLokasi ? { lat: Number(v.latitude), lng: Number(v.longitude) } : null}
        onClose={() => setPilihLokasiOpen(false)}
        onSimpan={(lat, lng) => { setPilihLokasiOpen(false); setV((cur) => ({ ...cur, latitude: String(lat), longitude: String(lng) })); }}
      />
    </Modal>
  );
}
