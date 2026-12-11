// src/hooks/useHotspots.js
import { useState, useEffect } from 'react';
import { Alert, Platform } from 'react-native';
import { supabaseSandbox } from '../supabaseSandboxClient';
import { withRunningNo, nextRefNo } from '../utils/hotspotNumbering';

/**
 * Gère la liste des hotspots (banjir/pantai/cerun) : chargement, création,
 * modification, suppression. Extrait de SekretariatScreen.js.
 * Schéma sandbox uniquement — ne touche jamais public.
 */
export function useHotspots(onNotify) {
  const [hotspotList, setHotspotList] = useState([]);
  const [loadingHotspot, setLoadingHotspot] = useState(true);
  const [modalHotspotVisible, setModalHotspotVisible] = useState(false);
  const [formModeHotspot, setFormModeHotspot] = useState('add');
  const [editIdHotspot, setEditIdHotspot] = useState(null);
  const [formErrorHotspot, setFormErrorHotspot] = useState('');
  const [formHotspot, setFormHotspot] = useState({
    category: 'banjir', ref_no: '', river: '', area: '', latitude: '', longitude: ''
  });

  // Liste triée (ordre ref_no) avec No. courant `no` par catégorie (utils/hotspotNumbering)

  const fetchHotspots = async () => {
    setLoadingHotspot(true);
    const { data, error } = await supabaseSandbox.from('hotspots').select('*');
    if (!error) setHotspotList(withRunningNo(data || []));
    setLoadingHotspot(false);
  };

  useEffect(() => {
    fetchHotspots();
    const subscription = supabaseSandbox
      .channel(`hotspots_changes_${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'sandbox', table: 'hotspots' }, () => {
        fetchHotspots();
      })
      .subscribe();
    return () => { supabaseSandbox.removeChannel(subscription); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAddModal = (category) => {
    setFormModeHotspot('add');
    setFormHotspot({ category: category || 'banjir', ref_no: '', river: '', area: '', latitude: '', longitude: '' });
    setFormErrorHotspot('');
    setModalHotspotVisible(true);
  };

  const openEditModal = (item) => {
    setFormModeHotspot('edit');
    setEditIdHotspot(item.id);
    setFormHotspot({
      category: item.category, ref_no: item.ref_no || '', river: item.river || '', area: item.area || '', no: item.no,
      latitude: item.latitude != null ? String(item.latitude) : '',
      longitude: item.longitude != null ? String(item.longitude) : '',
    });
    setFormErrorHotspot('');
    setModalHotspotVisible(true);
  };

  const handleSaveHotspot = async () => {
    // Kawasan / Lokasi obligatoire ; Lembangan Sungai facultatif ; No. automatique
    if (!(formHotspot.area || '').trim()) {
      // Affiché dans le formulaire (un toast resterait caché derrière la popup)
      setFormErrorHotspot('Sila masukkan Kawasan / Lokasi.');
      return;
    }
    setFormErrorHotspot('');

    const { no, ...form } = formHotspot;
    const payload = {
      ...form,
      // Nouveau hotspot : en fin de liste de sa catégorie (ordre gardé via ref_no)
      ref_no: formModeHotspot === 'add' ? nextRefNo(hotspotList, form.category) : form.ref_no,
      latitude: formHotspot.latitude === '' ? null : Number(formHotspot.latitude),
      longitude: formHotspot.longitude === '' ? null : Number(formHotspot.longitude),
    };

    setLoadingHotspot(true);
    if (formModeHotspot === 'add') {
      const { error } = await supabaseSandbox.from('hotspots').insert([payload]);
      if (error) onNotify?.('error', error.message);
      else { onNotify?.('success', 'Hotspot ditambah.'); setModalHotspotVisible(false); fetchHotspots(); }
    } else {
      const { error } = await supabaseSandbox.from('hotspots').update(payload).eq('id', editIdHotspot);
      if (error) onNotify?.('error', error.message);
      else { onNotify?.('success', 'Hotspot dikemaskini.'); setModalHotspotVisible(false); fetchHotspots(); }
    }
    setLoadingHotspot(false);
  };

  const confirmDeleteHotspot = (id) => {
    const executeDelete = async () => {
      setLoadingHotspot(true);
      const { error } = await supabaseSandbox.from('hotspots').delete().eq('id', id);
      if (error) {
        onNotify?.('error', error.message);
      } else {
        onNotify?.('success', 'Hotspot dipadam.');
        fetchHotspots();
      }
      setLoadingHotspot(false);
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Pengesahan: Padam rekod hotspot ini?')) executeDelete();
    } else {
      Alert.alert('Pengesahan Padam', 'Padam rekod hotspot ini?', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Padam', style: 'destructive', onPress: executeDelete },
      ]);
    }
  };

  return {
    hotspotList, loadingHotspot,
    modalHotspotVisible, setModalHotspotVisible,
    formModeHotspot, formHotspot, setFormHotspot,
    openAddModal, openEditModal,
    handleSaveHotspot, confirmDeleteHotspot,
    formErrorHotspot,
  };
}