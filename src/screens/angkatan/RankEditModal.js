import React from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { X, Check } from 'lucide-react-native';
import { PALETTE } from '../../constants/palette';
import { angkatanStyles as styles } from './angkatanStyles';

// Seuls Peringkat et Ruang sont saisis : Pengisian, Kekosongan, KBP, PTB, Aktif
// et Simpanan sont calculés automatiquement depuis la liste des anggota.
const FIELDS = [
  { key: 'rank', label: 'Peringkat', numeric: false },
  { key: 'ruang', label: 'Ruang (bilangan jawatan)', numeric: true },
];

export default function RankEditModal({ visible, rankForm, setRankForm, onSave, onClose, formError }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Kemaskini Rekod Pangkat</Text>
            <TouchableOpacity onPress={onClose}><X size={22} color={PALETTE.textMutedDark} /></TouchableOpacity>
          </View>
          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={styles.modalBody}>
            {FIELDS.map((f) => (
              <View key={f.key}>
                <Text style={styles.inputLabel}>{f.label}</Text>
                <TextInput
                  style={styles.modalInput}
                  value={rankForm[f.key]}
                  onChangeText={(t) => setRankForm({ ...rankForm, [f.key]: t })}
                  keyboardType={f.numeric ? 'numeric' : 'default'}
                  placeholderTextColor={PALETTE.textMutedDark}
                />
              </View>
            ))}
            <Text style={{ fontSize: 12, color: PALETTE.textMutedDark }}>
              Pengisian (Aktif + Simpanan) dan Kekosongan dikira automatik.
            </Text>
            {!!formError && (
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#dc2626' }}>{formError}</Text>
            )}
            <TouchableOpacity style={styles.saveButton} onPress={onSave}>
              <Check size={16} color="#fff" />
              <Text style={styles.saveButtonText}>Simpan</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}