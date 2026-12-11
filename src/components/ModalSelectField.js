// src/components/ModalSelectField.js
//
// Liste déroulante (Tahun, Bulan, …). Couleurs par défaut prises dans PALETTE
// quand `theme` ne les fournit pas — sans elles la liste était transparente.
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { ChevronDown, ChevronUp, Check } from 'lucide-react-native';
import { formStyles as styles } from '../styles/formStyles';
import { PALETTE } from '../constants/palette';

export default function ModalSelectField({
  theme,
  label,
  value,
  options,
  placeholder,
  isOpen,
  onToggle,
  onSelect,
  stackIndex,
}) {
  const c = {
    card: theme?.card || '#ffffff',
    border: theme?.border || PALETTE.cardLightBorder,
    text: theme?.text || PALETTE.textDark,
    muted: theme?.textSecondary || PALETTE.textMutedDark,
  };

  return (
    <View style={[styles.inputGroup, { position: 'relative', zIndex: isOpen ? 9999 : stackIndex, elevation: isOpen ? 9999 : stackIndex }]}>
      <Text style={[styles.inputLabel, { color: c.muted }]}>{label}</Text>
      <TouchableOpacity
        style={[
          styles.modalDropdownBtn,
          { backgroundColor: c.card, borderColor: isOpen ? PALETTE.orange : c.border, borderWidth: isOpen ? 1.5 : 1, borderRadius: 12 },
        ]}
        onPress={onToggle}
        activeOpacity={0.8}
      >
        <Text style={{ color: value ? c.text : c.muted, fontSize: 14, fontWeight: '600' }}>
          {value || placeholder}
        </Text>
        {isOpen ? <ChevronUp size={18} color={PALETTE.orange} /> : <ChevronDown size={18} color={c.muted} />}
      </TouchableOpacity>

      {isOpen && (
        <>
          {/* Overlay transparent pour fermer au clic extérieur */}
          <TouchableOpacity
            onPress={onToggle}
            activeOpacity={1}
            style={{
              position: Platform.OS === 'web' ? 'fixed' : 'absolute',
              top: 0, left: 0, right: 0, bottom: 0,
              zIndex: 9998,
            }}
          />
          <View style={[
            styles.modalDropdownList,
            {
              position: 'absolute',
              top: '100%',
              marginTop: 6,
              left: 0,
              right: 0,
              backgroundColor: c.card,
              borderColor: c.border,
              borderRadius: 12,
              overflow: 'hidden',
              zIndex: 9999,
              elevation: 9999,
              shadowColor: '#0f172a',
              shadowOpacity: 0.18,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
            },
          ]}>
            <ScrollView nestedScrollEnabled style={{ maxHeight: 260 }} contentContainerStyle={{ padding: 6 }}>
              {options.map((opt, idx) => {
                const selected = value === opt;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={{
                      flexDirection: 'row', alignItems: 'center', gap: 8,
                      paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8,
                      backgroundColor: selected ? PALETTE.softOrangeBg : 'transparent',
                    }}
                    onPress={() => onSelect(opt)}
                    activeOpacity={0.7}
                  >
                    <Text style={{ flex: 1, fontSize: 13, color: selected ? PALETTE.orange : c.text, fontWeight: selected ? '800' : '500' }}>{opt}</Text>
                    {selected && <Check size={15} color={PALETTE.orange} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </>
      )}
    </View>
  );
}
