// src/screens/LatihanScreen.js
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, useWindowDimensions, Modal, TextInput } from 'react-native';
import { Plus, Edit, Trash2, BarChart3, PieChart, Target, CheckCircle2, XCircle, ClipboardList, Search, X } from 'lucide-react-native';
import { useLatihanBudget } from '../hooks/useLatihanBudget';
import { useLatihanKpiSettings } from '../hooks/useLatihanKpiSettings';
import LatihanElaunSajianKpi from './latihan/LatihanElaunSajianKpi';
import BudgetSection from './kewangan/BudgetSection';
import { useLatihan } from '../hooks/useLatihan';
import AdminEditButton from '../components/AdminEditButton';
import HoverTip from '../components/HoverTip';
import { PALETTE } from '../constants/palette';
import { statusMeta, formatDisplayDate } from './latihan/latihanConstants';
import { appStyles as shared } from '../styles/appStyles';
import { latihanStyles as styles } from './latihan/latihanStyles';
import { AnimatedVerticalBar, AnimatedHorizontalBar, StatusDonut } from './latihan/LatihanCharts';
import LatihanFormModal from './latihan/LatihanFormModal';
import { pentadbiranStyles } from './pentadbiran/pentadbiranStyles';
import { AlertTriangle } from 'lucide-react-native';
// LatihanBreakdownModals retiré — remplacé par des onglets + liste inline
import { useUnitStaff } from '../hooks/useUnitStaff';
import LatihanUnitSection from './latihan/LatihanUnitSection';
import { useKpi } from '../hooks/useKpi';
import KpiSection from './pentadbiran/KpiSection';
import KpiDetailModal from './pentadbiran/KpiDetailModal';
import KpiEditModal from './pentadbiran/KpiEditModal';
import { stickyHeaderStyles } from '../styles/stickyHeaderStyles';
import { canEditSection } from '../permissions';

export default function LatihanScreen({ theme, userRole }) {
  const canEdit = canEditSection(userRole, 'Latihan');
  const { width: screenWidth } = useWindowDimensions();
  const isMobile = screenWidth < 768;
  const { latihanList, isLoading, stats, saveLatihan, deleteLatihan, latihanUpdatedAt } = useLatihan();
  const unit = useUnitStaff('latihan');

  const [isEditMode, setIsEditMode] = useState(false);
  const [hoveredMonthIndex, setHoveredMonthIndex] = useState(null);
  const [activeStatTab, setActiveStatTab] = useState('senarai'); // 'senarai' | 'peserta' | 'prestasi'
  const [statPage, setStatPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const STAT_PAGE_SIZE = 10;
  const filteredLatihanList = latihanList.filter((item) => {
    const matchesSearch = !searchQuery.trim() || item.title.toLowerCase().includes(searchQuery.trim().toLowerCase());
    const matchesStatus = statusFilter === 'Semua' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const paginatedLatihanList = filteredLatihanList.slice((statPage - 1) * STAT_PAGE_SIZE, statPage * STAT_PAGE_SIZE);
  const totalStatPages = Math.max(1, Math.ceil(filteredLatihanList.length / STAT_PAGE_SIZE));

  // Revenir à la page 1 dès que la recherche/filtre change, sinon on peut se
  // retrouver bloqué sur une page qui n'existe plus dans les résultats filtrés.
  useEffect(() => {
    setStatPage(1);
  }, [searchQuery, statusFilter]);

  const { kpiList, saveKpiItem, deleteKpiItem, reorderKpi, kpiUpdatedAt } = useKpi('latihan');
  const latihanBudget = useLatihanBudget();
  const latihanKpiSettings = useLatihanKpiSettings();

  const [notification, setNotification] = useState(null);
  const notificationTimeoutRef = useRef(null);
  const showNotification = (type, message) => {
    setNotification({ type, message });
    if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
    notificationTimeoutRef.current = setTimeout(() => setNotification(null), 3000);
  };
  useEffect(() => () => {
    if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
  }, []);

  // Convertit un timestamp ISO (colonne updated_at) au format d'affichage DD/M/YYYY HH:MM
  const formatTimestamp = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    const date = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${date} ${hours}:${minutes}`;
  };

  // DIKEMASKINI = le plus récent updated_at parmi toutes les tables qui composent la page
  const latestRaw = [latihanUpdatedAt, unit.staffUpdatedAt, kpiUpdatedAt, latihanBudget.budgetUpdatedAt].filter(Boolean).sort().slice(-1)[0] || null;
  const dikemaskini = formatTimestamp(latestRaw);

  const [isFormModalVisible, setFormModalVisible] = useState(false);
  const [isReadOnlyView, setIsReadOnlyView] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
  const displayDeleteItemRef = useRef(null);
  if (confirmDeleteItem) displayDeleteItemRef.current = confirmDeleteItem;
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    const ok = await deleteLatihan(confirmDeleteItem.id);
    setIsDeleting(false);
    setConfirmDeleteItem(null);
    showNotification(ok ? 'success' : 'error', ok ? 'Program berjaya dipadam.' : 'Gagal memadam program.');
  };

  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    title: '', start_date: null, end_date: null, pax: '', status: 'Akan Diadakan', sasaran: [],
    elaun_latihan: '', kos_sajian: '',
  });
  const [formError, setFormError] = useState(null);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({ title: '', start_date: null, end_date: null, pax: '', status: 'Akan Diadakan', sasaran: [], elaun_latihan: '', kos_sajian: '' });
    setFormError(null);
    setIsReadOnlyView(false);
    setFormModalVisible(true);
  };

  const handleOpenEdit = (item) => {
    setEditingId(item.id);
    const parsedSasaran = item.note ? item.note.split(',').map(s => s.trim()).filter(s => s) : [];
    setFormData({
      title: item.title,
      start_date: item.start_date ? new Date(item.start_date) : null,
      end_date: item.end_date ? new Date(item.end_date) : null,
      pax: item.pax ? item.pax.toString() : '',
      status: item.status || 'Akan Diadakan',
      sasaran: parsedSasaran,
      elaun_latihan: item.elaun_latihan != null ? item.elaun_latihan.toString() : '',
      kos_sajian: item.kos_sajian != null ? item.kos_sajian.toString() : '',
    });
    setFormError(null);
    setIsReadOnlyView(false);
    setFormModalVisible(true);
  };

  // Ouvre le même modal en lecture seule — n'importe qui peut voir les
  // détails d'une ligne, seul isEditMode débloque la vraie modification.
  const handleOpenView = (item) => {
    setEditingId(item.id);
    const parsedSasaran = item.note ? item.note.split(',').map(s => s.trim()).filter(s => s) : [];
    setFormData({
      title: item.title,
      start_date: item.start_date ? new Date(item.start_date) : null,
      end_date: item.end_date ? new Date(item.end_date) : null,
      pax: item.pax ? item.pax.toString() : '',
      status: item.status || 'Akan Diadakan',
      sasaran: parsedSasaran,
      elaun_latihan: item.elaun_latihan != null ? item.elaun_latihan.toString() : '',
      kos_sajian: item.kos_sajian != null ? item.kos_sajian.toString() : '',
    });
    setFormError(null);
    setIsReadOnlyView(true);
    setFormModalVisible(true);
  };

  const handleSave = async () => {
    if (!formData.title.trim() || !formData.start_date || !formData.end_date) {
      setFormError('Tajuk, tarikh mula dan tarikh tamat mesti diisi.');
      return;
    }
    setFormError(null);
    const ok = await saveLatihan(formData, editingId);
    if (ok) {
      setFormModalVisible(false);
      showNotification('success', editingId ? 'Program berjaya dikemaskini.' : 'Program berjaya ditambah.');
    } else {
      showNotification('error', 'Gagal menyimpan program.');
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={PALETTE.orange} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {canEdit && (
        <View style={stickyHeaderStyles.stickyHeader}>
          <View style={[stickyHeaderStyles.stickyHeaderCenter, { pointerEvents: 'none' }]}>
            {dikemaskini ? (
              <View style={stickyHeaderStyles.stickyHeaderDikemaskiniBadge}>
                <View style={stickyHeaderStyles.stickyHeaderDikemaskiniDot} />
                <Text style={stickyHeaderStyles.stickyHeaderDikemaskini}>DIKEMASKINI {dikemaskini}</Text>
              </View>
            ) : null}
          </View>
          <AdminEditButton isEditMode={isEditMode} setIsEditMode={setIsEditMode} userRole={userRole} section="Latihan" />

          {notification && (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute', top: '100%', left: 0, right: 0,
                alignItems: 'center', paddingTop: 10, zIndex: 30,
              }}
            >
              <View
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: '92%',
                  backgroundColor: notification.type === 'success' ? '#f0fdf4' : '#fef2f2',
                  borderWidth: 1,
                  borderColor: notification.type === 'success' ? '#bbf7d0' : '#fecaca',
                  borderRadius: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.12,
                  shadowRadius: 10,
                  elevation: 5,
                }}
              >
                {notification.type === 'success' ? (
                  <CheckCircle2 size={17} color="#16a34a" />
                ) : (
                  <XCircle size={17} color="#dc2626" />
                )}
                <Text
                  style={{
                    color: notification.type === 'success' ? '#166534' : '#991b1b',
                    fontWeight: '700', fontSize: 13, flexShrink: 1,
                  }}
                >
                  {notification.message}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>

        {/* ---- KPI ---- */}
        <KpiSection
          kpiItems={kpiList}
          isEditing={isEditMode}
          updateKpiItem={(form, item) => saveKpiItem(form, item)}
          addKpiItem={(form) => saveKpiItem(form, null)}
          removeKpiItem={(item) => deleteKpiItem(item)}
          persistKpi={reorderKpi}
          showSubSeksyen={false}
        />

        {/* ---- Carte statistique statique : Total Peserta (plus un onglet, plus cliquable) ---- */}
        <View style={{
          backgroundColor: PALETTE.ink, borderRadius: 20, padding: 24, marginBottom: 16,
          position: 'relative', overflow: 'hidden',
        }}>
          <View style={{
            position: 'absolute', top: -30, right: -30, width: 120, height: 120, borderRadius: 60,
            backgroundColor: PALETTE.orange, opacity: 0.25,
          }} />
          <Text style={{ fontSize: 34, fontWeight: '900', color: '#fff' }}>{stats.totalPax}</Text>
          <Text style={{ fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.6)', marginTop: 4 }}>Jumlah Peserta</Text>
        </View>

        {/* ---- Statistik Bulanan ---- */}
        <View style={styles.sectionCard}>
          <View style={shared.sectionHeaderRow}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.sectionIconBadge}><BarChart3 size={16} color={PALETTE.orange} /></View>
              <View>
                <Text style={shared.sectionHeaderTitle}>Statistik Bulanan</Text>
                <Text style={styles.sectionSub}>Tekan bar untuk lihat peratusan</Text>
              </View>
            </View>
            <View style={styles.badgeBtn}>
              <Text style={styles.badgeText}>Tahunan</Text>
            </View>
          </View>

          <View style={styles.chartContainer}>
            {stats.monthsLabel.map((m, i) => (
              <AnimatedVerticalBar
                key={i} label={m}
                height={(stats.monthlyCounts[i] / stats.maxMonthVal) * 112}
                value={stats.monthlyCounts[i]} total={stats.totalRecordedEvents}
                delay={i * 60}
                isSelected={hoveredMonthIndex === i}
                isCurrentMonth={new Date().getMonth() === i}
                onPress={() => setHoveredMonthIndex(hoveredMonthIndex === i ? null : i)}
              />
            ))}
          </View>
        </View>

        {/* ---- Status Program + Kumpulan Sasaran ---- */}
        <View style={[styles.splitRow, { marginBottom: 16 }, isMobile && { flexDirection: 'column', gap: 16 }]}>
          <View style={[styles.sectionCard, !isMobile && { flex: 0.45 }, { marginBottom: 0 }]}>
            <View style={shared.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <View style={styles.sectionIconBadge}><PieChart size={16} color={PALETTE.orange} /></View>
                <Text style={shared.sectionHeaderTitle}>Status Program</Text>
              </View>
            </View>
            <StatusDonut completionRate={stats.completionRate} completed={stats.completed} upcoming={stats.upcoming} failed={stats.failed} />
          </View>

          <View style={[styles.sectionCard, !isMobile && { flex: 1 }, { marginBottom: 0 }]}>
            <View style={shared.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <View style={styles.sectionIconBadge}><Target size={16} color={PALETTE.orange} /></View>
                <Text style={shared.sectionHeaderTitle}>Kumpulan Sasaran</Text>
              </View>
            </View>
            {stats.audienceList.map((item, index) => (
              <View key={index} style={styles.progressRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <View style={styles.audienceRank}><Text style={styles.audienceRankText}>{index + 1}</Text></View>
                  <Text style={styles.progressLabel} numberOfLines={1}>{item.label}</Text>
                  <Text style={styles.progressCount}>{item.count} program</Text>
                  <Text style={styles.progressPercent}>{item.percent}%</Text>
                </View>
                <AnimatedHorizontalBar widthPercent={item.percent} color={PALETTE.orange} delay={400 + (index * 120)} />
              </View>
            ))}
          </View>
        </View>

        <BudgetSection
          budgetData={latihanBudget.budgetData}
          loading={latihanBudget.loading}
          isEditMode={isEditMode}
          saveBudgetItem={latihanBudget.saveBudgetItem}
          deleteBudgetItem={latihanBudget.deleteBudgetItem}
          deleteCategory={latihanBudget.deleteCategory}
          renameCategory={latihanBudget.renameCategory}
          onNotify={showNotification}
          // 3 cartes comme Kewangan : Elaun + Sajian + autres kategori Latihan ;
          // pecahan Elaun / Sajian affichée en dessous
          extraTotals={{
            agihan: (Number(latihanKpiSettings.settings.agihan_elaun) || 0) + (Number(latihanKpiSettings.settings.agihan_sajian) || 0),
            belanja: latihanList.reduce((sum, item) => sum + (parseFloat(item.elaun_latihan) || 0) + (parseFloat(item.kos_sajian) || 0), 0),
          }}
          renderKpiBreakdown={() => (
            <LatihanElaunSajianKpi
              latihanList={latihanList}
              settings={latihanKpiSettings.settings}
              isEditMode={isEditMode}
              onSaveSettings={latihanKpiSettings.saveSettings}
              onNotify={showNotification}
            />
          )}
        />

        {/* ---- Onglets stats + liste ---- */}
        <View style={styles.sectionCard}>
          <View style={[shared.sectionHeaderRow, { justifyContent: 'space-between' }]}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.sectionIconBadge}><ClipboardList size={16} color={PALETTE.orange} /></View>
              <Text style={shared.sectionHeaderTitle}>Senarai Program</Text>
            </View>
            {isEditMode && activeStatTab === 'senarai' && (
              <TouchableOpacity style={shared.addButton} onPress={handleOpenAdd}>
                <Plus size={16} color="#fff" />
                <Text style={shared.addButtonText}>Tambah</Text>
              </TouchableOpacity>
            )}
          </View>

          {activeStatTab === 'senarai' && (
            <>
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
                  {['Semua', 'Berjaya', 'Akan Diadakan', 'Tidak Berjaya'].map((status) => {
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

              {filteredLatihanList.length === 0 ? (
                <Text style={shared.emptyText}>Tiada data program.</Text>
              ) : (
                paginatedLatihanList.map((item) => {
                  const meta = statusMeta(item.status);
                  return (
                    <TouchableOpacity key={item.id} activeOpacity={0.7} onPress={() => (isEditMode ? handleOpenEdit(item) : handleOpenView(item))} style={styles.listItem}>
                      <View style={styles.dateChip}>
                        <Text style={styles.dateText}>{formatDisplayDate(item.start_date, item.end_date)}</Text>
                      </View>
                      <View style={{ flex: 1, paddingLeft: 8 }}>
                        <Text style={styles.itemTitle}>{item.title}</Text>
                        <Text style={styles.itemSub}>{item.note || 'Tiada Kumpulan'} • {item.pax} Pax</Text>
                        <Text style={styles.itemSub}>
                          Elaun: RM {item.elaun_latihan != null ? Number(item.elaun_latihan).toFixed(2) : '-'} • Kos Sajian: RM {item.kos_sajian != null ? Number(item.kos_sajian).toFixed(2) : '-'}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={[styles.statusBadge, { backgroundColor: meta.soft }]}>
                          <meta.Icon size={12} color={meta.color} />
                          <Text style={[styles.statusBadgeText, { color: meta.color }]}>{item.status}</Text>
                        </View>
                        {isEditMode && (
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <HoverTip label="Kemaskini program ini">
                              <TouchableOpacity onPress={(e) => { e.stopPropagation?.(); handleOpenEdit(item); }} style={[styles.itemActionBtn, { backgroundColor: 'rgba(249, 115, 22, 0.12)' }]}>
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
            </>
          )}

          {filteredLatihanList.length > STAT_PAGE_SIZE && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 14 }}>
              <TouchableOpacity
                disabled={statPage === 1}
                onPress={() => setStatPage((p) => Math.max(1, p - 1))}
                style={{ opacity: statPage === 1 ? 0.3 : 1, padding: 8 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: PALETTE.orange }}>← Sebelum</Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 12, fontWeight: '700', color: PALETTE.textDark }}>
                Muka {statPage} / {totalStatPages}
              </Text>
              <TouchableOpacity
                disabled={statPage === totalStatPages}
                onPress={() => setStatPage((p) => Math.min(totalStatPages, p + 1))}
                style={{ opacity: statPage === totalStatPages ? 0.3 : 1, padding: 8 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: PALETTE.orange }}>Seterusnya →</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* ---- Unit Bertanggungjawab ---- */}
        <LatihanUnitSection
          unitList={unit.staffList}
          loadingUnit={unit.loading}
          isEditMode={isEditMode}
          saveUnitItem={unit.saveStaffItem}
          deleteUnitItem={unit.deleteStaffItem}
          reorderUnit={unit.reorderStaff}
        />
      </ScrollView>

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
              <TouchableOpacity
                style={[pentadbiranStyles.confirmConfirmBtn, isDeleting && { opacity: 0.6 }]}
                disabled={isDeleting}
                onPress={handleConfirmDelete}
              >
                {isDeleting ? <ActivityIndicator size="small" color="#fff" /> : <Trash2 size={16} color="#fff" />}
                <Text style={pentadbiranStyles.confirmConfirmText}>{isDeleting ? 'Memadam...' : 'Padam'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <LatihanFormModal
        visible={isFormModalVisible}
        onClose={() => setFormModalVisible(false)}
        readOnly={isReadOnlyView}
        editingId={editingId}
        formData={formData}
        setFormData={setFormData}
        onSave={handleSave}
        error={formError}
      />
      </View>
  );
}