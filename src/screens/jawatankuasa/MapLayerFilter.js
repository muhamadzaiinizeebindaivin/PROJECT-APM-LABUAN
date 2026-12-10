// src/screens/jawatankuasa/MapLayerFilter.js
//
// Rangée de boutons au-dessus de la carte du tableau de bord : chaque bouton
// affiche / masque un type de marqueur. Hotspot et PPS ont un menu ▾ avec une
// case par catégorie (les catégories viennent de la base : une nouvelle
// catégorie apparaît automatiquement, cochée par défaut).
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { ChevronDown, ChevronUp, Check } from 'lucide-react-native';
import { CMD } from './commandPalette';

// layers : { premis, agensi, pemantauan, hotspotOn, ppsOn, hotspotHidden: [], ppsHidden: [] }
export default function MapLayerFilter({ layers, setLayers, counts, hotspotGroups, ppsGroups }) {
  const [openMenu, setOpenMenu] = useState(null); // null | 'hotspot' | 'pps'

  const toggle = (key) => setLayers((l) => ({ ...l, [key]: !l[key] }));
  const toggleCategory = (hiddenKey, catKey) => setLayers((l) => {
    const hidden = l[hiddenKey];
    return { ...l, [hiddenKey]: hidden.includes(catKey) ? hidden.filter((k) => k !== catKey) : [...hidden, catKey] };
  });

  const Pill = ({ label, color, active, count, onPress, menuKey }) => (
    <View style={[styles.pill, active ? { borderColor: color, backgroundColor: color + '14' } : styles.pillOff]}>
      <TouchableOpacity style={styles.pillMain} onPress={onPress} activeOpacity={0.75}>
        <View style={[styles.dot, { backgroundColor: active ? color : CMD.textFaint }]} />
        <Text style={[styles.pillText, { color: active ? CMD.text : CMD.textFaint }]}>{label}</Text>
        <Text style={[styles.pillCount, { color: active ? color : CMD.textFaint }]}>{count}</Text>
      </TouchableOpacity>
      {menuKey && (
        <TouchableOpacity
          style={styles.pillChevron}
          onPress={() => setOpenMenu((m) => (m === menuKey ? null : menuKey))}
          activeOpacity={0.75}
        >
          {openMenu === menuKey
            ? <ChevronUp size={14} color={active ? color : CMD.textFaint} />
            : <ChevronDown size={14} color={active ? color : CMD.textFaint} />}
        </TouchableOpacity>
      )}
    </View>
  );

  // Menu de cases par catégorie (Hotspot ou PPS)
  const renderMenu = (groups, hiddenKey, onKey) => (
    <View style={styles.menu}>
      {groups.length === 0 && <Text style={styles.menuEmpty}>Tiada kategori.</Text>}
      {groups.map((g) => {
        const checked = !layers[hiddenKey].includes(g.key);
        return (
          <TouchableOpacity
            key={g.key}
            style={styles.menuRow}
            onPress={() => {
              toggleCategory(hiddenKey, g.key);
              // Cocher une catégorie rallume le bouton principal s'il était éteint
              if (!checked && !layers[onKey]) setLayers((l) => ({ ...l, [onKey]: true }));
            }}
            activeOpacity={0.75}
          >
            <View style={[styles.checkbox, checked && { backgroundColor: g.color, borderColor: g.color }]}>
              {checked && <Check size={11} color="#fff" strokeWidth={3} />}
            </View>
            <View style={[styles.dot, { backgroundColor: g.color }]} />
            <Text style={styles.menuLabel} numberOfLines={1}>{g.label}</Text>
            <Text style={styles.menuCount}>{g.count}</Text>
          </TouchableOpacity>
        );
      })}
      <Text style={styles.menuHint}>Hanya lokasi yang mempunyai koordinat dipaparkan.</Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pill label="Lokasi Hotspot" color={CMD.orange} active={layers.hotspotOn} count={counts.hotspot} onPress={() => toggle('hotspotOn')} menuKey="hotspot" />
        <Pill label="Lokasi PPS" color={CMD.green} active={layers.ppsOn} count={counts.pps} onPress={() => toggle('ppsOn')} menuKey="pps" />
        <Pill label="Premis" color={CMD.blue} active={layers.premis} count={counts.premis} onPress={() => toggle('premis')} />
        <Pill label="Agensi" color={CMD.red} active={layers.agensi} count={counts.agensi} onPress={() => toggle('agensi')} />
        <Pill label="Pemantauan" color={CMD.yellow || '#ca8a04'} active={layers.pemantauan} count={counts.pemantauan} onPress={() => toggle('pemantauan')} />
      </ScrollView>
      {openMenu === 'hotspot' && renderMenu(hotspotGroups, 'hotspotHidden', 'hotspotOn')}
      {openMenu === 'pps' && renderMenu(ppsGroups, 'ppsHidden', 'ppsOn')}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: CMD.cardBorder, backgroundColor: CMD.card, zIndex: 20 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 999, overflow: 'hidden' },
  pillOff: { borderColor: CMD.cardBorder, backgroundColor: CMD.cardSoft },
  pillMain: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 12, paddingRight: 10, paddingVertical: 7 },
  pillChevron: { paddingHorizontal: 8, paddingVertical: 7, borderLeftWidth: 1, borderLeftColor: CMD.cardBorder },
  pillText: { fontSize: 12, fontWeight: '800' },
  pillCount: { fontSize: 12, fontWeight: '900' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  menu: {
    marginTop: 10, alignSelf: 'flex-start', minWidth: 240, maxWidth: 320, padding: 8, gap: 2,
    borderRadius: 12, borderWidth: 1, borderColor: CMD.cardBorder, backgroundColor: CMD.cardSoft,
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 7, borderRadius: 8 },
  checkbox: { width: 16, height: 16, borderRadius: 4, borderWidth: 1.5, borderColor: CMD.textFaint, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontSize: 12, fontWeight: '700', color: CMD.text },
  menuCount: { fontSize: 12, fontWeight: '800', color: CMD.textMuted },
  menuEmpty: { fontSize: 12, color: CMD.textMuted, fontStyle: 'italic', padding: 8 },
  menuHint: { fontSize: 10, color: CMD.textFaint, paddingHorizontal: 8, paddingTop: 4 },
});
