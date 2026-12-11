// src/screens/sekretariat/data/DataTab.js
//
// Onglet "Data" de Sekretariat : tous les rapports, qu'ils viennent de la carte
// (Peta Bencana) ou d'une saisie manuelle (données reçues par WhatsApp, etc.).
//   - Pemantauan : laporan pemantauan (sekretariat_pemantauan_points)
//   - Bencana    : rekod bencana (sekretariat_bencana_points) + totaux par catégorie
// Filtre Tahun / Bulan / recherche, Jana PDF, et saisie manuelle (admin / sekretariat).
import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, ActivityIndicator, StyleSheet, TextInput, useWindowDimensions } from 'react-native';
import { Plus, FileDown, Pencil, Trash2, Eye, Siren, AlertTriangle, Search, X } from 'lucide-react-native';
import { supabaseSandbox } from '../../../supabaseSandboxClient';
import { PALETTE } from '../../../constants/palette';
import { usePemantauanPoints } from '../../../hooks/usePemantauanPoints';
import { useBencanaPoints } from '../../../hooks/useBencanaPoints';
import { useHotspotCategories } from '../../../hooks/useHotspotCategories';
import { usePanelFilter } from '../peta/usePanelFilter';
import { PanelPagination } from '../peta/PanelControls';
import ModalSelectField from '../../../components/ModalSelectField';
import { BULAN_MS, BULAN_OPTIONS } from '../../../constants/bulan';
import { generateDataPemantauanPdf, generateDataBencanaPdf } from '../../../utils/agencyReportsPdf';
import LaporanPemantauanForm, { pemantauanToForm } from './LaporanPemantauanForm';
import BencanaManualForm, { bencanaToForm } from './BencanaManualForm';
import { toIsoDateTime, formatTarikh, formatMasa, intOrNull, numOrNull, textOrNull } from './dataEntryUtils';

// Écrit une ligne et vérifie qu'elle a bien été enregistrée (RLS : 0 ligne = refus silencieux)
const writeRow = async (table, payload, id) => {
  const query = id
    ? supabaseSandbox.from(table).update(payload).eq('id', id)
    : supabaseSandbox.from(table).insert([payload]);
  const { data, error } = await query.select('id');
  if (error) return { error: error.message };
  if (!data || data.length === 0) return { error: 'Tiada kebenaran untuk menyimpan.' };
  return {};
};

const SourceBadge = ({ row }) => {
  const manual = row.sumber === 'manual';
  return (
    <View style={[s.badge, { backgroundColor: manual ? PALETTE.blueSoft : PALETTE.orangeSoft }]}>
      <Text style={[s.badgeText, { color: manual ? PALETTE.blue : PALETTE.orange }]}>{manual ? 'Manual' : 'Peta'}</Text>
    </View>
  );
};

const StatusText = ({ resolved, activeLabel = 'Aktif' }) => (
  <Text style={[s.cell, { fontWeight: '800', color: resolved ? PALETTE.success : PALETTE.orange }]}>{resolved ? 'Selesai' : activeLabel}</Text>
);

// Tableau simple : défilement horizontal sur petit écran
function DataTable({ columns, rows, renderActions, minWidth }) {
  const { width } = useWindowDimensions();
  const table = (
    <View style={[s.table, width < 900 && { minWidth }]}>
      <View style={[s.row, s.headRow]}>
        {/* Même structure que les lignes (View + Text) : un <Text> en flex garde sa largeur
            minimale et décale les colonnes */}
        {columns.map((c) => (
          <View key={c.label} style={{ flex: c.flex || 1, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={s.headCell}>{c.label}</Text>
          </View>
        ))}
        {renderActions && <View style={{ width: 80 }} />}
      </View>
      {rows.map((r, i) => (
        <View key={r.id} style={[s.row, i % 2 === 1 && { backgroundColor: PALETTE.surface || '#f8fafc' }]}>
          {columns.map((c) => (
            <View key={c.label} style={{ flex: c.flex || 1, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center' }}>
              {c.render ? c.render(r) : <Text style={s.cell}>{c.value(r) ?? '-'}</Text>}
            </View>
          ))}
          {renderActions && <View style={{ width: 80, flexDirection: 'row', gap: 6, justifyContent: 'center' }}>{renderActions(r)}</View>}
        </View>
      ))}
    </View>
  );
  return width < 900 ? <ScrollView horizontal showsHorizontalScrollIndicator>{table}</ScrollView> : table;
}

const StatCard = ({ label, value, color }) => (
  <View style={[s.stat, { borderColor: color + '55', backgroundColor: color + '10' }]}>
    <Text style={[s.statLabel, { color }]}>{label}</Text>
    <Text style={[s.statValue, { color }]}>{value}</Text>
  </View>
);

export default function DataTab({ theme, userRole, isEditMode, onNotify }) {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const canEdit = (userRole === 'admin' || userRole === 'sekretariat') && isEditMode;
  const [subTab, setSubTab] = useState('pemantauan');

  const { pemantauanPoints } = usePemantauanPoints();
  const { bencanaPoints } = useBencanaPoints();
  const { categories } = useHotspotCategories(onNotify);
  const categoryLabel = (key) => categories.find((c) => c.key === key)?.label || key;

  const pemantauanFilter = usePanelFilter({
    items: pemantauanPoints,
    getDate: (p) => p.tarikh_laporan || p.created_at,
    matchesQuery: (p, q) => [p.lokasi, p.pps, p.agensi_di_lapangan, p.tindakan].some((t) => (t || '').toLowerCase().includes(q)),
    sortByDateDesc: true,
  });
  const bencanaFilter = usePanelFilter({
    items: bencanaPoints,
    getDate: (b) => b.tarikh || b.created_at,
    matchesQuery: (b, q) => [b.lokasi, b.jenis_bencana, b.pps, categoryLabel(b.category)].some((t) => (t || '').toLowerCase().includes(q)),
    sortByDateDesc: true,
  });

  // ---- Formulaires ----
  const [pemantauanForm, setPemantauanForm] = useState(null); // null | { id?, initial? }
  const [bencanaForm, setBencanaForm] = useState(null);
  const [toDelete, setToDelete] = useState(null); // { table, id, label }
  const [deleting, setDeleting] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const savePemantauan = async (v) => {
    const payload = {
      tarikh_laporan: toIsoDateTime(v.tarikh, v.masa),
      lokasi: textOrNull(v.lokasi),
      jumlah_rumah_terjejas: intOrNull(v.jumlah_rumah_terjejas) ?? 0,
      pps: textOrNull(v.pps),
      agensi_di_lapangan: textOrNull(v.agensi_di_lapangan),
      bacaan_air: textOrNull(v.bacaan_air),
      tindakan: textOrNull(v.tindakan),
      status: v.status,
      resolved_at: v.status === 'resolved' ? new Date().toISOString() : null,
      latitude: numOrNull(v.latitude),
      longitude: numOrNull(v.longitude),
      ...(pemantauanForm?.id ? {} : { sumber: 'manual' }),
    };
    const res = await writeRow('sekretariat_pemantauan_points', payload, pemantauanForm?.id);
    if (res.error) return { error: `Gagal menyimpan: ${res.error}` };
    setPemantauanForm(null);
    onNotify?.('success', 'Laporan pemantauan disimpan.');
    return {};
  };

  const saveBencana = async (v) => {
    const payload = {
      category: v.category,
      jenis_bencana: textOrNull(v.jenis_bencana),
      tarikh: v.tarikh,
      lokasi: textOrNull(v.lokasi),
      jumlah_kir: intOrNull(v.jumlah_kir),
      jumlah_mangsa: intOrNull(v.jumlah_mangsa),
      jumlah_rumah_terjejas: intOrNull(v.jumlah_rumah_terjejas),
      pps: textOrNull(v.pps),
      description: textOrNull(v.description),
      status: v.status,
      resolved_at: v.status === 'resolved' ? new Date().toISOString() : null,
      latitude: numOrNull(v.latitude),
      longitude: numOrNull(v.longitude),
      ...(bencanaForm?.id ? {} : { sumber: 'manual' }),
    };
    const res = await writeRow('sekretariat_bencana_points', payload, bencanaForm?.id);
    if (res.error) return { error: `Gagal menyimpan: ${res.error}` };
    setBencanaForm(null);
    onNotify?.('success', 'Rekod bencana disimpan.');
    return {};
  };

  const confirmDelete = async () => {
    setDeleting(true);
    const { data, error } = await supabaseSandbox.from(toDelete.table).delete().eq('id', toDelete.id).select('id');
    setDeleting(false);
    setToDelete(null);
    if (error || !data || data.length === 0) onNotify?.('error', 'Gagal memadam rekod.');
    else onNotify?.('success', 'Rekod dipadam.');
  };

  const exportPdf = async () => {
    setPdfBusy(true);
    try {
      if (subTab === 'pemantauan') {
        await generateDataPemantauanPdf({ rows: pemantauanFilter.filtered, periodLabel: pemantauanFilter.periodLabel });
      } else {
        await generateDataBencanaPdf({ rows: bencanaFilter.filtered, periodLabel: bencanaFilter.periodLabel, categoryLabel });
      }
    } catch (e) {
      onNotify?.('error', 'Gagal menjana PDF.');
    }
    setPdfBusy(false);
  };

  // ---- Totaux bencana (période filtrée) ----
  const bencanaTotals = useMemo(() => {
    const rows = bencanaFilter.filtered;
    const byCat = {};
    rows.forEach((b) => { byCat[b.category] = (byCat[b.category] || 0) + 1; });
    return {
      kes: rows.length,
      aktif: rows.filter((b) => b.status !== 'resolved').length,
      mangsa: rows.reduce((t, b) => t + (Number(b.jumlah_mangsa) || 0), 0),
      kir: rows.reduce((t, b) => t + (Number(b.jumlah_kir) || 0), 0),
      rumah: rows.reduce((t, b) => t + (Number(b.jumlah_rumah_terjejas) || 0), 0),
      byCat,
    };
  }, [bencanaFilter.filtered]);

  const pemantauanColumns = [
    { label: 'Tarikh', flex: 1, value: (p) => formatTarikh(p.tarikh_laporan || p.created_at) },
    { label: 'Masa', flex: 0.7, value: (p) => formatMasa(p.tarikh_laporan || p.created_at) },
    { label: 'Lokasi', flex: 2, value: (p) => p.lokasi || '-' },
    { label: 'Rumah', flex: 0.7, value: (p) => p.jumlah_rumah_terjejas ?? 0 },
    { label: 'PPS', flex: 1.2, value: (p) => p.pps || '-' },
    { label: 'Agensi', flex: 1.4, value: (p) => p.agensi_di_lapangan || '-' },
    { label: 'Bacaan Air', flex: 0.9, value: (p) => p.bacaan_air || '-' },
    { label: 'Tindakan', flex: 1.2, value: (p) => p.tindakan || '-' },
    { label: 'Sumber', flex: 0.8, render: (p) => <SourceBadge row={p} /> },
    { label: 'Status', flex: 0.8, render: (p) => <StatusText resolved={p.status === 'resolved'} /> },
  ];

  const bencanaColumns = [
    { label: 'Tarikh', flex: 1, value: (b) => formatTarikh(b.tarikh || b.created_at) },
    { label: 'Kategori', flex: 1.3, value: (b) => categoryLabel(b.category) },
    { label: 'Jenis', flex: 1.2, value: (b) => b.jenis_bencana || '-' },
    { label: 'Lokasi', flex: 2, value: (b) => b.lokasi || '-' },
    { label: 'KIR', flex: 0.6, value: (b) => b.jumlah_kir ?? '-' },
    { label: 'Mangsa', flex: 0.7, value: (b) => b.jumlah_mangsa ?? '-' },
    { label: 'Rumah', flex: 0.7, value: (b) => b.jumlah_rumah_terjejas ?? '-' },
    { label: 'PPS', flex: 1.2, value: (b) => b.pps || '-' },
    { label: 'Sumber', flex: 0.8, render: (b) => <SourceBadge row={b} /> },
    { label: 'Status', flex: 1, render: (b) => <StatusText resolved={b.status === 'resolved'} activeLabel="Belum Selesai" /> },
  ];

  const actions = (table, onEdit, labelOf) => (canEdit ? (row) => (
    <>
      <TouchableOpacity onPress={() => onEdit(row)} style={[s.actionBtn, { backgroundColor: PALETTE.orange + '18' }]}>
        <Pencil size={13} color={PALETTE.orange} />
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setToDelete({ table, id: row.id, label: labelOf(row) })} style={[s.actionBtn, { backgroundColor: PALETTE.danger + '18' }]}>
        <Trash2 size={13} color={PALETTE.danger} />
      </TouchableOpacity>
    </>
  ) : null);

  const filter = subTab === 'pemantauan' ? pemantauanFilter : bencanaFilter;

  return (
    <View style={s.card}>
      {/* En-tête : sous-onglets à gauche, actions à droite */}
      <View style={[s.header, isMobile && { flexDirection: 'column', alignItems: 'stretch' }]}>
        <View style={s.subTabs}>
          {[{ key: 'pemantauan', label: 'Pemantauan', Icon: Eye }, { key: 'bencana', label: 'Bencana', Icon: Siren }].map(({ key, label, Icon }) => {
            const active = subTab === key;
            return (
              <TouchableOpacity key={key} onPress={() => setSubTab(key)} style={[s.subTab, active && s.subTabActive, isMobile && { flex: 1, justifyContent: 'center' }]}>
                <Icon size={15} color={active ? '#fff' : PALETTE.textMutedDark} />
                <Text style={[s.subTabText, active && { color: '#fff' }]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={s.actionsRow}>
          <TouchableOpacity onPress={exportPdf} disabled={pdfBusy} style={[s.btnOutline, pdfBusy && { opacity: 0.6 }, isMobile && { flex: 1, justifyContent: 'center' }]}>
            {pdfBusy ? <ActivityIndicator size="small" color={PALETTE.orange} /> : <FileDown size={15} color={PALETTE.orange} />}
            <Text style={s.btnOutlineText}>Jana PDF</Text>
          </TouchableOpacity>
          {canEdit && (
            <TouchableOpacity
              onPress={() => (subTab === 'pemantauan' ? setPemantauanForm({}) : setBencanaForm({}))}
              style={[s.btnPrimary, isMobile && { flex: 1, justifyContent: 'center' }]}
            >
              <Plus size={15} color="#fff" />
              <Text style={s.btnPrimaryText}>{subTab === 'pemantauan' ? 'Tambah Laporan' : 'Tambah Rekod'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={s.divider} />

      {/* Filtres : Tahun, Bulan, recherche sur une ligne (empilés sur mobile) */}
      <View style={[s.filterRow, isMobile && { flexDirection: 'column', alignItems: 'stretch' }]}>
        <View style={[s.filterSelect, isMobile && { width: '100%' }]}>
          <ModalSelectField
            theme={theme}
            label="Tahun"
            value={String(filter.year)}
            options={filter.availableYears}
            isOpen={filter.yearOpen}
            onToggle={() => { filter.setYearOpen(!filter.yearOpen); filter.setMonthOpen(false); }}
            onSelect={(opt) => { filter.setYear(Number(opt)); filter.setYearOpen(false); }}
            stackIndex={2000}
          />
        </View>
        <View style={[s.filterSelect, { width: 200 }, isMobile && { width: '100%' }]}>
          <ModalSelectField
            theme={theme}
            label="Bulan"
            value={filter.month === null ? 'Semua Bulan' : BULAN_MS[filter.month]}
            options={BULAN_OPTIONS}
            isOpen={filter.monthOpen}
            onToggle={() => { filter.setMonthOpen(!filter.monthOpen); filter.setYearOpen(false); }}
            onSelect={(opt) => { filter.setMonth(opt === 'Semua Bulan' ? null : BULAN_MS.indexOf(opt)); filter.setMonthOpen(false); }}
            stackIndex={1000}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.filterLabel}>Carian</Text>
          <View style={s.searchBox}>
            <Search size={16} color={PALETTE.textMutedDark} />
            <TextInput
              value={filter.query}
              onChangeText={filter.setQuery}
              style={s.searchInput}
            />
            {!!filter.query && (
              <TouchableOpacity onPress={() => filter.setQuery('')}>
                <X size={15} color={PALETTE.textMutedDark} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {subTab === 'bencana' && (
        <>
          <View style={s.statsRow}>
            <StatCard label="Jumlah Kes" value={bencanaTotals.kes} color={PALETTE.orange} />
            <StatCard label="Belum Selesai" value={bencanaTotals.aktif} color={PALETTE.danger} />
            <StatCard label="Jumlah Mangsa" value={bencanaTotals.mangsa} color={PALETTE.blue} />
            <StatCard label="Jumlah KIR" value={bencanaTotals.kir} color={PALETTE.success} />
            <StatCard label="Rumah Terjejas" value={bencanaTotals.rumah} color={PALETTE.textDark} />
          </View>
          {Object.keys(bencanaTotals.byCat).length > 0 && (
            <View style={s.catRow}>
              {Object.entries(bencanaTotals.byCat).map(([key, n]) => {
                const color = categories.find((c) => c.key === key)?.color || PALETTE.orange;
                return (
                  <View key={key} style={[s.catChip, { borderColor: color }]}>
                    <View style={[s.dot, { backgroundColor: color }]} />
                    <Text style={s.catChipText}>{categoryLabel(key)}</Text>
                    <Text style={[s.catChipText, { color, fontWeight: '900' }]}>{n}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}

      {filter.paged.length === 0 ? (
        <Text style={s.empty}>{subTab === 'pemantauan' ? 'Tiada laporan pemantauan untuk tempoh ini.' : 'Tiada rekod bencana untuk tempoh ini.'}</Text>
      ) : subTab === 'pemantauan' ? (
        <DataTable
          columns={pemantauanColumns}
          rows={pemantauanFilter.paged}
          minWidth={1100}
          renderActions={actions('sekretariat_pemantauan_points', (p) => setPemantauanForm({ id: p.id, initial: pemantauanToForm(p) }), (p) => p.lokasi || 'laporan ini')}
        />
      ) : (
        <DataTable
          columns={bencanaColumns}
          rows={bencanaFilter.paged}
          minWidth={1100}
          renderActions={actions('sekretariat_bencana_points', (b) => setBencanaForm({ id: b.id, initial: bencanaToForm(b) }), (b) => b.lokasi || categoryLabel(b.category))}
        />
      )}
      {filter.totalPages > 1 && <PanelPagination filter={filter} />}

      <LaporanPemantauanForm
        visible={!!pemantauanForm}
        title={pemantauanForm?.id ? 'Kemaskini Laporan Pemantauan' : 'Tambah Laporan Pemantauan'}
        initial={pemantauanForm?.initial}
        onSubmit={savePemantauan}
        onClose={() => setPemantauanForm(null)}
      />
      <BencanaManualForm
        visible={!!bencanaForm}
        title={bencanaForm?.id ? 'Kemaskini Rekod Bencana' : 'Tambah Rekod Bencana'}
        initial={bencanaForm?.initial}
        categories={categories}
        onSubmit={saveBencana}
        onClose={() => setBencanaForm(null)}
      />

      {/* Confirmation de suppression */}
      <Modal visible={!!toDelete} transparent animationType="fade" onRequestClose={() => !deleting && setToDelete(null)}>
        <View style={s.overlay}>
          <View style={s.confirmBox}>
            <AlertTriangle size={30} color={PALETTE.danger} />
            <Text style={s.confirmTitle}>Padam rekod?</Text>
            <Text style={s.confirmText}>"{toDelete?.label}" akan dipadam. Tindakan ini tidak boleh dibatalkan.</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setToDelete(null)} disabled={deleting} style={[s.btnOutline, { flex: 1, justifyContent: 'center' }]}>
                <Text style={s.btnOutlineText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmDelete} disabled={deleting} style={[s.btnPrimary, { flex: 1, justifyContent: 'center', backgroundColor: PALETTE.danger }]}>
                {deleting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.btnPrimaryText}>Padam</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: PALETTE.cardLight, borderRadius: 18, borderWidth: 1, borderColor: PALETTE.cardLightBorder, padding: 18, gap: 14, marginBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  divider: { height: 1, backgroundColor: PALETTE.cardLightBorder },
  filterRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, zIndex: 50 },
  filterSelect: { width: 140 },
  filterLabel: { fontSize: 13, fontWeight: '700', marginBottom: 8, color: PALETTE.textMutedDark },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: PALETTE.cardLightBorder, borderRadius: 12, paddingHorizontal: 12, backgroundColor: '#fff', height: 49 },
  searchInput: { flex: 1, fontSize: 14, color: PALETTE.textDark, outlineStyle: 'none', height: '100%' },
  subTabs: { flexDirection: 'row', gap: 8 },
  subTab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, height: 40, borderRadius: 10, borderWidth: 1, borderColor: PALETTE.cardLightBorder, backgroundColor: '#fff' },
  subTabActive: { backgroundColor: PALETTE.orange, borderColor: PALETTE.orange },
  subTabText: { fontSize: 13, fontWeight: '800', color: PALETTE.textMutedDark },
  actionsRow: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  btnOutline: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 40, borderRadius: 10, borderWidth: 1.5, borderColor: PALETTE.orange, backgroundColor: PALETTE.softOrangeBg },
  btnOutlineText: { fontSize: 13, fontWeight: '800', color: PALETTE.orange },
  btnPrimary: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 40, borderRadius: 10, backgroundColor: PALETTE.orange },
  btnPrimaryText: { fontSize: 13, fontWeight: '800', color: '#fff' },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexGrow: 1, flexBasis: 140, borderWidth: 1, borderRadius: 12, padding: 12 },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  statValue: { fontSize: 22, fontWeight: '900', marginTop: 2 },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#fff' },
  catChipText: { fontSize: 12, fontWeight: '700', color: PALETTE.textDark },
  dot: { width: 8, height: 8, borderRadius: 4 },
  table: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.cardLightBorder, overflow: 'hidden', backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: 10, borderTopWidth: 1, borderTopColor: PALETTE.cardLightBorder },
  headRow: { backgroundColor: '#1e3a8a', borderTopWidth: 0 },
  headCell: { color: '#fff', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  cell: { fontSize: 12, color: PALETTE.textDark, textAlign: 'center' },
  badge: { alignSelf: 'center', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  actionBtn: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  empty: { fontSize: 13, color: PALETTE.textMutedDark, fontStyle: 'italic', textAlign: 'center', paddingVertical: 20 },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  confirmBox: { width: '100%', maxWidth: 380, backgroundColor: '#fff', borderRadius: 18, padding: 22, alignItems: 'center' },
  confirmTitle: { fontSize: 17, fontWeight: '900', color: PALETTE.textDark, marginTop: 8 },
  confirmText: { fontSize: 13, color: PALETTE.textMutedDark, textAlign: 'center', marginTop: 6 },
});
