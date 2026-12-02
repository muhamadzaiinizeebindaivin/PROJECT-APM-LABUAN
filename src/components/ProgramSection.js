// src/components/ProgramSection.js
//
// Carte "Senarai Program" réutilisée sur toutes les pages (sauf Utama).
// Reçoit le résultat de useProgram(seksyen) :
//   <ProgramSection program={useProgram('operasi')} isEditMode={isEditMode} onNotify={showNotification} />
//
// Sur la page Latihan, les programmes d'autres pages financés par Latihan sont
// affichés avec un badge (ex. "Operasi") et restent en lecture seule : seule la
// page propriétaire peut les modifier.
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Modal, TextInput } from 'react-native';
import { Plus, Edit, Trash2, ClipboardList, Search, X, AlertTriangle, Wallet } from 'lucide-react-native';
import HoverTip from './HoverTip';
import { PALETTE } from '../constants/palette';
import { appStyles as shared } from '../styles/appStyles';
import { statusMeta, formatDisplayDate } from '../screens/latihan/latihanConstants';
import { latihanStyles as styles } from '../screens/latihan/latihanStyles';
import { pentadbiranStyles } from '../screens/pentadbiran/pentadbiranStyles';
import LatihanFormModal from '../screens/latihan/LatihanFormModal';
import { SEKSYEN_LABEL } from '../hooks/useProgram';

const PAGE_SIZE = 10;
const STATUS_FILTERS = ['Semua', 'Berjaya', 'Akan Diadakan', 'Tidak Berjaya'];

const emptyForm = (seksyen) => ({
  title: '', start_date: null, end_date: null, pax: '', status: 'Akan Diadakan', sasaran: [],
  elaun_latihan: '', kos_sajian: '',
  // Latihan : toujours son propre budget ; autres pages : décoché par défaut
  bajet_latihan: seksyen === 'latihan',
});

const formFromItem = (item) => ({
  title: item.title,
  start_date: item.start_date ? new Date(item.start_date) : null,
  end_date: item.end_date ? new Date(item.end_date) : null,
  pax: item.pax ? item.pax.toString() : '',
  status: item.status || 'Akan Diadakan',
  sasaran: item.note ? item.note.split(',').map((s) => s.trim()).filter((s) => s) : [],
  elaun_latihan: item.elaun_latihan != null ? item.elaun_latihan.toString() : '',
  kos_sajian: item.kos_sajian != null ? item.kos_sajian.toString() : '',
  bajet_latihan: !!item.bajet_latihan,
});

export default function ProgramSection({ program, isEditMode, onNotify }) {
  const { seksyen, programList, isLoading, saveProgram, deleteProgram } = program;

  // Un programme d'une autre page (visible ici car financé par Latihan) n'est pas modifiable ici
  const isOwn = (item) => (item.seksyen || 'latihan') === seksyen;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [page, setPage] = useState(1);

  const filteredList = programList.filter((item) => {
    const matchesSearch = !searchQuery.trim() || (item.title || '').toLowerCase().includes(searchQuery.trim().toLowerCase());
    const matchesStatus = statusFilter === 'Semua' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const pagedList = filteredList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Retour page 1 quand la recherche / le filtre change
  useEffect(() => { setPage(1); }, [searchQuery, statusFilter]);

  // ---- Formulaire ----
  const [isFormVisible, setFormVisible] = useState(false);
  const [isReadOnlyView, setIsReadOnlyView] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyForm(seksyen));
  const [formError, setFormError] = useState(null);

  const openAdd = () => {
    setEditingId(null);
    setFormData(emptyForm(seksyen));
    setFormError(null);
    setIsReadOnlyView(false);
    setFormVisible(true);
  };

  const openItem = (item, readOnly) => {
    setEditingId(item.id);
    setFormData(formFromItem(item));
    setFormError(null);
    setIsReadOnlyView(readOnly);
    setFormVisible(true);
  };

  const handleSave = async () => {
    if (!formData.title.trim() || !formData.start_date || !formData.end_date) {
      setFormError('Tajuk, tarikh mula dan tarikh tamat mesti diisi.');
      return;
    }
    setFormError(null);
    const ok = await saveProgram(formData, editingId);
    if (ok) {
      setFormVisible(false);
      onNotify?.('success', editingId ? 'Program berjaya dikemaskini.' : 'Program berjaya ditambah.');
    } else {
      onNotify?.('error', 'Gagal menyimpan program.');
    }
  };

  // ---- Suppression ----
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
  const displayDeleteItemRef = useRef(null);
  if (confirmDeleteItem) displayDeleteItemRef.current = confirmDeleteItem;
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    const ok = await deleteProgram(confirmDeleteItem.id);
    setIsDeleting(false);
    setConfirmDeleteItem(null);
    onNotify?.(ok ? 'success' : 'error', ok ? 'Program berjaya dipadam.' : 'Gagal memadam program.');
  };

  return (
    <View style={styles.sectionCard}>
      <View style={[shared.sectionHeaderRow, { justifyContent: 'space-between' }]}>
        <View style={styles.sectionTitleGroup}>
          <View style={styles.sectionIconBadge}><ClipboardList size={16} color={PALETTE.orange} /></View>
          <Text style={shared.sectionHeaderTitle}>Senarai Program</Text>
        </View>
        {isEditMode && (
          <TouchableOpacity style={shared.addButton} onPress={openAdd}>
            <Plus size={16} color="#fff" />
            <Text style={shared.addButtonText}>Tambah</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: PALETTE.cardLightBorder, borderRadius: 10, paddingHorizontal: 12, marginBottom: 12, backgroundColor: '#fafafa' }}>
        <Search size={16} color={PALETTE.textMutedDark} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Cari program..."
          placeholderTextColor={PALETTE.textMutedDark}
          style={{ flex: 1, paddingVertical: 10, fontSize: 13, color: PALETTE.textDark, outlineStyle: 'none' }}
        />
        {!!searchQuery && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <X size={16} color={PALETTE.textMutedDark} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {STATUS_FILTERS.map((status) => {
            const isActive = statusFilter === status;
            return (
              <TouchableOpacity
                key={status}
                onPress={() => setStatusFilter(status)}
                style={{
                  paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
                  borderWidth: 1.5, borderColor: isActive ? PALETTE.orange : PALETTE.cardLightBorder,
                  backgroundColor: isActive ? PALETTE.softOrangeBg : '#fff',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: isActive ? PALETTE.orange : PALETTE.textMutedDark }}>{status}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {isLoading ? (
        <ActivityIndicator size="small" color={PALETTE.orange} style={{ marginVertical: 20 }} />
      ) : filteredList.length === 0 ? (
        <Text style={shared.emptyText}>Tiada data program.</Text>
      ) : (
        pagedList.map((item) => {
          const meta = statusMeta(item.status);
          const own = isOwn(item);
          const canModify = isEditMode && own;
          return (
            <TouchableOpacity key={item.id} activeOpacity={0.7} onPress={() => openItem(item, !canModify)} style={styles.listItem}>
              <View style={styles.dateChip}>
                <Text style={styles.dateText}>{formatDisplayDate(item.start_date, item.end_date)}</Text>
              </View>
              <View style={{ flex: 1, paddingLeft: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  {!own && (
                    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: PALETTE.blueSoft }}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: PALETTE.blue }}>{SEKSYEN_LABEL[item.seksyen] || item.seksyen}</Text>
                    </View>
                  )}
                  {own && seksyen !== 'latihan' && item.bajet_latihan && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: PALETTE.orangeSoft }}>
                      <Wallet size={10} color={PALETTE.orange} />
                      <Text style={{ fontSize: 10, fontWeight: '800', color: PALETTE.orange }}>Bajet Latihan</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.itemSub}>{item.note || 'Tiada Kumpulan'} • {item.pax} Pax</Text>
                {item.bajet_latihan && (
                  <Text style={styles.itemSub}>
                    Elaun: RM {item.elaun_latihan != null ? Number(item.elaun_latihan).toFixed(2) : '-'} • Kos Sajian: RM {item.kos_sajian != null ? Number(item.kos_sajian).toFixed(2) : '-'}
                  </Text>
                )}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[styles.statusBadge, { backgroundColor: meta.soft }]}>
                  <meta.Icon size={12} color={meta.color} />
                  <Text style={[styles.statusBadgeText, { color: meta.color }]}>{item.status}</Text>
                </View>
                {canModify && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <HoverTip label="Kemaskini program ini">
                      <TouchableOpacity onPress={(e) => { e.stopPropagation?.(); openItem(item, false); }} style={[styles.itemActionBtn, { backgroundColor: 'rgba(249, 115, 22, 0.12)' }]}>
                        <Edit size={14} color={PALETTE.orange} />
                      </TouchableOpacity>
                    </HoverTip>
                    <HoverTip label="Padam program ini">
                      <TouchableOpacity
                        onPress={(e) => { e.stopPropagation?.(); setConfirmDeleteItem(item); }}
                        style={[styles.itemActionBtn, { backgroundColor: 'rgba(220, 38, 38, 0.10)' }]}
                      >
                        <Trash2 size={14} color={PALETTE.danger} />
                      </TouchableOpacity>
                    </HoverTip>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })
      )}

      {filteredList.length > PAGE_SIZE && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 14 }}>
          <TouchableOpacity disabled={page === 1} onPress={() => setPage((p) => Math.max(1, p - 1))} style={{ opacity: page === 1 ? 0.3 : 1, padding: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: PALETTE.orange }}>← Sebelum</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 12, fontWeight: '700', color: PALETTE.textDark }}>Muka {page} / {totalPages}</Text>
          <TouchableOpacity disabled={page === totalPages} onPress={() => setPage((p) => Math.min(totalPages, p + 1))} style={{ opacity: page === totalPages ? 0.3 : 1, padding: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: PALETTE.orange }}>Seterusnya →</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={!!confirmDeleteItem} transparent animationType="fade" onRequestClose={() => !isDeleting && setConfirmDeleteItem(null)}>
        <View style={pentadbiranStyles.confirmOverlay}>
          <View style={pentadbiranStyles.confirmBox}>
            <View style={pentadbiranStyles.confirmBanner}>
              <View style={pentadbiranStyles.confirmIconCircle}>
                <AlertTriangle size={26} color="#ef4444" />
              </View>
              <Text style={pentadbiranStyles.confirmTitle}>Padam Program</Text>
              <Text style={pentadbiranStyles.confirmSubtitle}>
                Padam program "{displayDeleteItemRef.current?.title}"? Tindakan ini tidak boleh dibatalkan.
              </Text>
            </View>
            <View style={pentadbiranStyles.confirmActions}>
              <TouchableOpacity style={pentadbiranStyles.confirmCancelBtn} onPress={() => setConfirmDeleteItem(null)} disabled={isDeleting}>
                <Text style={pentadbiranStyles.confirmCancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[pentadbiranStyles.confirmConfirmBtn, isDeleting && { opacity: 0.6 }]} disabled={isDeleting} onPress={handleConfirmDelete}>
                {isDeleting ? <ActivityIndicator size="small" color="#fff" /> : <Trash2 size={16} color="#fff" />}
                <Text style={pentadbiranStyles.confirmConfirmText}>{isDeleting ? 'Memadam...' : 'Padam'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <LatihanFormModal
        visible={isFormVisible}
        onClose={() => setFormVisible(false)}
        readOnly={isReadOnlyView}
        editingId={editingId}
        formData={formData}
        setFormData={setFormData}
        onSave={handleSave}
        error={formError}
        showBajetToggle={seksyen !== 'latihan'}
      />
    </View>
  );
}
