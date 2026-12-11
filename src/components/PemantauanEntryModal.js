// src/components/PemantauanEntryModal.js
//
// Bouton "Pemantauan" de la page de connexion (opérateurs hors système) :
//   1. choix : "Laporan Pemantauan" (formulaire, sans carte) ou "Pemantauan" (suivi en direct)
//   2a. Laporan Pemantauan → formulaire public (Nama + Kod Akses) → RPC hantar_laporan_pemantauan
//       (vérifie le code côté base, aucune connexion requise)
//   2b. Pemantauan → écran de suivi existant (rôle agency), ouvert directement en mode pemantauan
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, Platform } from 'react-native';
import { X, ClipboardList, Radio, CheckCircle2 } from 'lucide-react-native';
import { PALETTE } from '../constants/palette';
import { supabaseSandbox } from '../supabaseSandboxClient';
import LaporanPemantauanForm from '../screens/sekretariat/data/LaporanPemantauanForm';
import { toIsoDateTime, intOrNull, numOrNull, textOrNull } from '../screens/sekretariat/data/dataEntryUtils';

// Lu par AgencyTrackingScreen au montage pour ouvrir directement la saisie pemantauan
export const OPEN_PEMANTAUAN_FLAG = 'apm_open_pemantauan';

const Choice = ({ Icon, title, text, onPress, color }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.8}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 14, borderWidth: 1.5, borderColor: color + '66', backgroundColor: color + '10' }}
  >
    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={22} color="#fff" />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 15, fontWeight: '900', color: PALETTE.textDark }}>{title}</Text>
      <Text style={{ fontSize: 12, color: PALETTE.textMutedDark, marginTop: 2 }}>{text}</Text>
    </View>
  </TouchableOpacity>
);

export default function PemantauanEntryModal({ visible, onClose, handleLogin }) {
  const [step, setStep] = useState('choice'); // 'choice' | 'form' | 'done'

  const close = () => { setStep('choice'); onClose(); };

  const openLiveTracking = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try { window.localStorage.setItem(OPEN_PEMANTAUAN_FLAG, '1'); } catch (e) { /* stockage indisponible */ }
    }
    close();
    handleLogin('agency');
  };

  const submitLaporan = async (v) => {
    const { error } = await supabaseSandbox.rpc('hantar_laporan_pemantauan', {
      p_code: v.kod.trim(),
      p_pelapor: v.nama.trim(),
      p_tarikh_laporan: toIsoDateTime(v.tarikh, v.masa),
      p_lokasi: textOrNull(v.lokasi),
      p_jumlah_rumah_terjejas: intOrNull(v.jumlah_rumah_terjejas) ?? 0,
      p_pps: textOrNull(v.pps),
      p_agensi_di_lapangan: textOrNull(v.agensi_di_lapangan),
      p_bacaan_air: textOrNull(v.bacaan_air),
      p_tindakan: textOrNull(v.tindakan),
      p_latitude: numOrNull(v.latitude),
      p_longitude: numOrNull(v.longitude),
    });
    if (error) {
      return { error: error.message?.includes('Invalid access code') ? 'Kod akses tidak sah.' : 'Gagal menghantar laporan. Sila cuba lagi.' };
    }
    setStep('done');
    return {};
  };

  return (
    <>
      <Modal visible={visible && step !== 'form'} transparent animationType="fade" onRequestClose={close}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ width: '100%', maxWidth: 460, backgroundColor: '#fff', borderRadius: 22, overflow: 'hidden' }}>
            <View style={{ backgroundColor: '#0c0c0e', padding: 20, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: PALETTE.orange, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>PEMANTAUAN</Text>
                <Text style={{ color: '#fff', fontSize: 18, fontWeight: '900', marginTop: 4 }}>
                  {step === 'done' ? 'Laporan Dihantar' : 'Pilih Tindakan'}
                </Text>
              </View>
              <TouchableOpacity onPress={close}><X size={22} color="#fff" /></TouchableOpacity>
            </View>

            {step === 'done' ? (
              <View style={{ padding: 24, alignItems: 'center', gap: 10 }}>
                <CheckCircle2 size={44} color={PALETTE.success} />
                <Text style={{ fontSize: 14, color: PALETTE.textDark, textAlign: 'center' }}>
                  Terima kasih. Laporan pemantauan telah diterima oleh Sekretariat.
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                  <TouchableOpacity onPress={() => setStep('form')} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: PALETTE.orange }}>
                    <Text style={{ color: PALETTE.orange, fontWeight: '800' }}>Hantar Lagi</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={close} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: PALETTE.orange }}>
                    <Text style={{ color: '#fff', fontWeight: '800' }}>Tutup</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={{ padding: 18, gap: 12 }}>
                <Choice
                  Icon={ClipboardList}
                  color={PALETTE.orange}
                  title="Laporan Pemantauan"
                  text="Isi laporan awal pemantauan (tarikh, lokasi, rumah terjejas, PPS, agensi…) tanpa peta."
                  onPress={() => setStep('form')}
                />
                <Choice
                  Icon={Radio}
                  color={PALETTE.blue}
                  title="Pemantauan"
                  text="Kongsi lokasi secara langsung dan tanda titik pemantauan pada peta."
                  onPress={openLiveTracking}
                />
              </View>
            )}
          </View>
        </View>
      </Modal>

      <LaporanPemantauanForm
        visible={visible && step === 'form'}
        title="Laporan Awal Pemantauan"
        publicMode
        onSubmit={submitLaporan}
        onClose={() => setStep('choice')}
      />
    </>
  );
}
