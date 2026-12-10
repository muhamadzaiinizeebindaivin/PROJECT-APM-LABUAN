// src/hooks/usePpsList.js
import { useState, useEffect } from 'react';
import { supabaseSandbox } from '../supabaseSandboxClient';
import { ppsStatusKey, ppsCatatan } from '../constants/ppsStatus';

const EMPTY_FORM = {
  name: '', type: 'Dewan', capacity: '', status: 'Tersedia', catatan_status: '',
  tarikh_digunakan: '', latitude: '', longitude: '',
};

/**
 * Gère la liste des PPS (Pusat Pemindahan Sementara) : chargement,
 * création, modification, suppression, et calcul des statistiques
 * agrégées par type. Extrait de SekretariatScreen.js.
 * Schéma sandbox uniquement — ne touche jamais public.
 * onNotify(type, message) est appelé pour les toasts de succès/erreur ;
 * la confirmation de suppression est exposée via un état (pendingDeletePps)
 * pour être rendue en popup stylé côté écran, plus de Alert.alert/window.confirm.
 */
export function usePpsList(onNotify) {
  const [ppsList, setPpsList] = useState([]);
  const [ppsStats, setPpsStats] = useState([]);
  const [loadingPPS, setLoadingPPS] = useState(true);
  const [modalPpsVisible, setModalPpsVisible] = useState(false);
  const [formModePps, setFormModePps] = useState('add');
  const [editIdPps, setEditIdPps] = useState(null);
  const [formPps, setFormPps] = useState(EMPTY_FORM);

  const calculatePPSStats = (list) => {
    const stats = {
      'Dewan': { qty: 0, capacity: 0 },
      'Sekolah/Kolej': { qty: 0, capacity: 0 },
      'Balairaya': { qty: 0, capacity: 0 },
      'Lain-Lain': { qty: 0, capacity: 0 },
      'TOTAL': { qty: 0, capacity: 0 }
    };

    list.forEach(item => {
      const type = item.type || 'Lain-Lain';
      const cap = parseInt(item.capacity) || 0;

      if (stats[type]) {
        stats[type].qty += 1;
        stats[type].capacity += cap;
      } else {
        stats['Lain-Lain'].qty += 1;
        stats['Lain-Lain'].capacity += cap;
      }

      stats['TOTAL'].qty += 1;
      stats['TOTAL'].capacity += cap;
    });

    setPpsStats([
      { type: 'Dewan', ...stats['Dewan'] },
      { type: 'Sekolah/Kolej', ...stats['Sekolah/Kolej'] },
      { type: 'Balairaya', ...stats['Balairaya'] },
      { type: 'Lain-Lain', ...stats['Lain-Lain'] },
      { type: 'TOTAL', ...stats['TOTAL'] }
    ]);
  };

  const fetchPPS = async () => {
    setLoadingPPS(true);
    const { data, error } = await supabaseSandbox.from('pps_list').select('*').order('name', { ascending: true });

    if (error) {
      console.error('Error fetching PPS:', error);
    } else {
      setPpsList(data || []);
      calculatePPSStats(data || []);
    }
    setLoadingPPS(false);
  };

  useEffect(() => {
    fetchPPS();
    const subscription = supabaseSandbox
      .channel(`pps_changes_${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'sandbox', table: 'pps_list' }, () => {
        fetchPPS();
      })
      .subscribe();
    return () => { supabaseSandbox.removeChannel(subscription); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAddModal = () => {
    setFormModePps('add');
    setFormPps(EMPTY_FORM);
    setModalPpsVisible(true);
  };

  const openEditModal = (pps) => {
    setFormModePps('edit');
    setEditIdPps(pps.id);
    setFormPps({
      ...pps,
      capacity: pps.capacity != null ? pps.capacity.toString() : '',
      status: ppsStatusKey(pps),
      catatan_status: ppsCatatan(pps),
      tarikh_digunakan: pps.tarikh_digunakan || '',
      latitude: pps.latitude != null ? String(pps.latitude) : '',
      longitude: pps.longitude != null ? String(pps.longitude) : '',
    });
    setModalPpsVisible(true);
  };

  const handleSavePPS = async () => {
    setLoadingPPS(true);
    const payload = {
      name: formPps.name,
      type: formPps.type,
      capacity: parseInt(formPps.capacity) || 0,
      // Tersedia / Isu / Tidak Boleh Digunakan ; catatan seulement s'il y a un problème
      status: formPps.status || 'Tersedia',
      catatan_status: formPps.status && formPps.status !== 'Tersedia' ? (formPps.catatan_status || '').trim() || null : null,
      tarikh_digunakan: formPps.tarikh_digunakan || null,
      // Lokasi sur la carte (tableau de bord Sekretariat) — vide = pas affiché sur la carte
      latitude: formPps.latitude === '' || formPps.latitude == null ? null : Number(formPps.latitude),
      longitude: formPps.longitude === '' || formPps.longitude == null ? null : Number(formPps.longitude),
    };

    if (formModePps === 'add') {
      const { error } = await supabaseSandbox.from('pps_list').insert([payload]);
      if (error) onNotify?.('error', error.message);
      else { onNotify?.('success', 'PPS ditambah.'); setModalPpsVisible(false); fetchPPS(); }
    } else {
      const { error } = await supabaseSandbox.from('pps_list').update(payload).eq('id', editIdPps);
      if (error) onNotify?.('error', error.message);
      else { onNotify?.('success', 'PPS dikemaskini.'); setModalPpsVisible(false); fetchPPS(); }
    }
    setLoadingPPS(false);
  };

  // ---- Confirmation de suppression (popup stylé côté écran, plus de Alert.alert/window.confirm) ----
  const [pendingDeletePps, setPendingDeletePps] = useState(null);

  const requestDeletePps = (pps) => setPendingDeletePps(pps);
  const cancelDeletePps = () => setPendingDeletePps(null);

  const executeDeletePps = async () => {
    if (!pendingDeletePps) return;
    const id = pendingDeletePps.id;
    setLoadingPPS(true);
    const { error } = await supabaseSandbox.from('pps_list').delete().eq('id', id);
    if (error) {
      onNotify?.('error', error.message);
    } else {
      onNotify?.('success', 'PPS dipadam.');
      fetchPPS();
    }
    setLoadingPPS(false);
    setPendingDeletePps(null);
  };

  return {
    ppsList, ppsStats, loadingPPS,
    modalPpsVisible, setModalPpsVisible,
    formModePps, formPps, setFormPps,
    openAddModal, openEditModal,
    handleSavePPS,
    pendingDeletePps, requestDeletePps, cancelDeletePps, executeDeletePps,
  };
}