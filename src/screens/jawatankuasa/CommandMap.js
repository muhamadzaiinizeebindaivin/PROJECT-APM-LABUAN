// src/screens/jawatankuasa/CommandMap.js
//
// Carte en lecture seule : titik bencana, titik/anggota pemantauan, agences sur le terrain.
// Réutilise la carte Leaflet de Sekretariat → Peta Bencana ; le rôle jawatankuasa
// n'a aucun bouton de modification dans les popups.
import React, { useRef, useState, useMemo, useEffect, createElement } from 'react';
import { View, Text, Platform, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { Asset } from 'expo-asset';
import pemantauanIconAsset from '../../../assets/pemantauan-icon.png';
import { buildSekretariatMapHtml } from '../sekretariat/sekretariatMapTemplate';
import { usePetaMapBridge } from '../sekretariat/peta/usePetaMapBridge';
import { MapHeaderCard, AgencyLegend } from '../sekretariat/peta/MapOverlays';
import { CMD, isPpsOk } from './commandPalette';
import MapLegendPanel from './MapLegendPanel';
import MapLayerFilter from './MapLayerFilter';
import { withRunningNo } from '../../utils/hotspotNumbering';
import { ppsStatusMeta, ppsCatatan } from '../../constants/ppsStatus';
import { MAP_LANDMARKS } from '../../constants/mapLandmarks';

const PEMANTAUAN_ICON_URL = Asset.fromModule(pemantauanIconAsset).uri;
const MAP_THEME = { background: CMD.bg };
// Annule le positionnement absolu propre à chaque bloc quand il est rangé dans la colonne
const IN_COLUMN = { position: 'relative', top: 0, left: 0, right: 'auto' };

export default function CommandMap({ data }) {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const iframeRef = useRef(null);
  const [loading, setLoading] = useState(true);
  // Une seule légende ouverte à la fois, pour que la colonne tienne dans la hauteur de la carte.
  // Desktop : AGENSI ouverte au départ ; mobile : tout replié.
  const [openLegend, setOpenLegend] = useState(isMobile ? null : 'agensi'); // null | 'agensi' | 'petunjuk'
  const toggleLegend = (key) => setOpenLegend((current) => (current === key ? null : key));

  const html = useMemo(
    () => buildSekretariatMapHtml({ theme: MAP_THEME, userRole: 'jawatankuasa', pemantauanIconUrl: PEMANTAUAN_ICON_URL }),
    []
  );

  // Calques visibles. hotspotHidden / ppsHidden : catégories décochées (une nouvelle
  // catégorie est donc visible par défaut). Hotspot et PPS éteints à l'ouverture.
  const [layers, setLayers] = useState({
    premis: true, agensi: true, pemantauan: true,
    hotspotOn: false, ppsOn: false,
    hotspotHidden: [], ppsHidden: [],
  });

  const { mapReady, postToMap } = usePetaMapBridge({
    iframeRef,
    onMapMessage: () => {}, // lecture seule : aucun message de la carte n'est traité
    onlineAgencies: data.activeAgencies,
    onlinePemantauan: data.activePemantauan,
    getAgencyColor: data.getAgencyColor,
    getAgencyLogo: data.getAgencyLogo,
    agencyNames: data.agencyNames,
    bencanaPoints: data.bencanaPoints,
    hotspotCategories: data.hotspotCategories,
    pemantauanPoints: data.pemantauanPoints,
  });

  // Lokasi hotspot avec coordonnées, groupées par catégorie
  const hotspotItems = useMemo(() => withRunningNo(data.hotspotList)
    .filter((h) => h.latitude != null && h.longitude != null)
    .map((h) => {
      const cat = data.hotspotCategories.find((c) => c.key === h.category);
      return {
        id: h.id, key: h.category, label: cat?.label || h.category,
        color: cat?.color || CMD.orange, icon: cat?.icon || 'MapPin',
        no: h.no, river: h.river, area: h.area, lat: h.latitude, lng: h.longitude,
      };
    }), [data.hotspotList, data.hotspotCategories]);

  // Lokasi PPS avec coordonnées ; type inconnu → "Lain-Lain" (comme l'onglet PPS)
  const ppsItems = useMemo(() => data.ppsList
    .filter((p) => p.latitude != null && p.longitude != null)
    .map((p) => {
      const cat = data.ppsCategories.find((c) => c.key === p.type)
        || data.ppsCategories.find((c) => c.key === 'Lain-Lain');
      return {
        id: p.id, key: cat?.key || p.type || 'Lain-Lain', label: cat?.label || p.type || 'Lain-Lain',
        color: cat?.color || CMD.green,
        name: p.name, capacity: p.capacity, ok: isPpsOk(p),
        statusLabel: ppsStatusMeta(p).label, statusColor: ppsStatusMeta(p).color, statusSoft: ppsStatusMeta(p).soft,
        catatan: ppsCatatan(p),
        tarikh: p.tarikh_digunakan ? new Date(p.tarikh_digunakan).toLocaleDateString('ms-MY') : '',
        lat: p.latitude, lng: p.longitude,
      };
    }), [data.ppsList, data.ppsCategories]);

  // Une case par catégorie (même celles sans lokasi encore, avec 0)
  const countBy = (items, key) => items.filter((i) => i.key === key).length;
  const hotspotGroups = data.hotspotCategories.map((c) => ({ key: c.key, label: c.label, color: c.color || CMD.orange, count: countBy(hotspotItems, c.key) }));
  const ppsGroups = data.ppsCategories.map((c) => ({ key: c.key, label: c.label, color: c.color || CMD.green, count: countBy(ppsItems, c.key) }));

  useEffect(() => {
    if (mapReady) postToMap({ type: 'UPDATE_HOTSPOT_LOCATIONS', payload: hotspotItems });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, hotspotItems]);

  useEffect(() => {
    if (mapReady) postToMap({ type: 'UPDATE_PPS_LOCATIONS', payload: ppsItems });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, ppsItems]);

  useEffect(() => {
    if (!mapReady) return;
    const visibleKeys = (on, groups, hidden) => (on ? groups.map((g) => g.key).filter((k) => !hidden.includes(k)) : []);
    postToMap({
      type: 'SET_LAYERS',
      premis: layers.premis,
      agensi: layers.agensi,
      pemantauan: layers.pemantauan,
      hotspot: visibleKeys(layers.hotspotOn, hotspotGroups, layers.hotspotHidden),
      pps: visibleKeys(layers.ppsOn, ppsGroups, layers.ppsHidden),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, layers, data.hotspotCategories, data.ppsCategories]);

  const visibleCount = (on, groups, hidden) => (on ? groups.filter((g) => !hidden.includes(g.key)).reduce((s, g) => s + g.count, 0) : groups.reduce((s, g) => s + g.count, 0));
  const counts = {
    hotspot: visibleCount(layers.hotspotOn, hotspotGroups, layers.hotspotHidden),
    pps: visibleCount(layers.ppsOn, ppsGroups, layers.ppsHidden),
    premis: MAP_LANDMARKS.length,
    agensi: data.activeAgencies.length,
    pemantauan: data.activePemantauan.length + data.pemantauanPoints.filter((p) => p.status !== 'resolved' && p.latitude != null).length,
  };

  return (
    <View style={styles.card}>
      <MapLayerFilter layers={layers} setLayers={setLayers} counts={counts} hotspotGroups={hotspotGroups} ppsGroups={ppsGroups} />
      <View style={{ height: isMobile ? 420 : 480, position: 'relative' }}>
      {Platform.OS === 'web' ? (
        createElement('iframe', {
          ref: iframeRef,
          srcDoc: html,
          style: { width: '100%', height: '100%', border: 'none' },
          title: 'Peta Bencana',
          onLoad: () => setLoading(false),
        })
      ) : (
        <View style={styles.centered}>
          <Text style={styles.muted}>Peta hanya tersedia pada versi web.</Text>
        </View>
      )}
      {loading && Platform.OS === 'web' && (
        <View style={[StyleSheet.absoluteFill, styles.centered, { backgroundColor: CMD.bg }]}>
          <ActivityIndicator size="large" color={CMD.blue} />
        </View>
      )}

      {/* Colonne à gauche : carte "Peta Agensi", légende AGENSI, puis Petunjuk.
          Le nombre en ligne suit la règle des 15 minutes (activeAgencies). */}
      <View style={styles.leftColumn}>
        <MapHeaderCard isMobile={isMobile} onlineCount={data.activeAgencies.length} style={IN_COLUMN} />
        <AgencyLegend
          isMobile={isMobile}
          agencyNames={data.agencyNames}
          getAgencyLogo={data.getAgencyLogo}
          getAgencyColor={data.getAgencyColor}
          collapsible
          isCollapsed={openLegend !== 'agensi'}
          onToggle={() => toggleLegend('agensi')}
          style={IN_COLUMN}
        />
        <MapLegendPanel
          isMobile={isMobile}
          categories={data.hotspotCategories}
          isCollapsed={openLegend !== 'petunjuk'}
          onToggle={() => toggleLegend('petunjuk')}
          maxListHeight={isMobile ? 220 : 260}
          style={IN_COLUMN}
        />
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: CMD.cardBorder,
    backgroundColor: CMD.card, position: 'relative',
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  muted: { color: CMD.textMuted, fontSize: 13 },
  leftColumn: { position: 'absolute', top: 16, left: 16, zIndex: 10, gap: 8, alignItems: 'flex-start' },
});
