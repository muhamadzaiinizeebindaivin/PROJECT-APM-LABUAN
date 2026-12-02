// src/hooks/useProgram.js
//
// "Senarai Program" partagée par toutes les pages (table sandbox.latihan).
//   - seksyen       : page propriétaire du programme (pentadbiran, kewangan, logistik,
//                     angkatan, sekretariat, latihan, operasi)
//   - bajet_latihan : programme financé via le budget Latihan (Elaun / Sajian comptés
//                     dans Latihan et dans la ligne LATIHAN & SAJIAN de Kewangan)
//
// Page Latihan : ses propres programmes + ceux des autres pages financés par Latihan.
// Autres pages : uniquement leurs propres programmes.
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabaseSandbox } from '../supabaseSandboxClient';

const TABLE = 'latihan';

export const SEKSYEN_LABEL = {
  pentadbiran: 'Pentadbiran',
  kewangan: 'Kewangan',
  logistik: 'Logistik',
  angkatan: 'Angkatan',
  sekretariat: 'Sekretariat',
  latihan: 'Latihan',
  operasi: 'Operasi',
};

const MONTHS_LABEL = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];

export function useProgram(seksyen) {
  const [programList, setProgramList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const hasLoadedOnce = useRef(false);

  const fetchProgram = useCallback(async () => {
    // Après le premier chargement, pas d'écran de chargement à chaque rafraîchissement
    if (!hasLoadedOnce.current) setIsLoading(true);
    let query = supabaseSandbox.from(TABLE).select('*').order('start_date', { ascending: true });
    query = seksyen === 'latihan'
      ? query.or('seksyen.eq.latihan,bajet_latihan.eq.true')
      : query.eq('seksyen', seksyen);
    const { data, error } = await query;
    if (error) console.error(`useProgram(${seksyen}):`, error.message);
    else setProgramList(data || []);
    setIsLoading(false);
    hasLoadedOnce.current = true;
  }, [seksyen]);

  // Temps réel : un programme Operasi coché "Bajet melalui Latihan" apparaît
  // aussitôt dans Latihan (et inversement s'il est décoché)
  useEffect(() => {
    fetchProgram();
    const channel = supabaseSandbox
      .channel(`program_${seksyen}_${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'sandbox', table: TABLE }, fetchProgram)
      .subscribe();
    return () => { supabaseSandbox.removeChannel(channel); };
  }, [fetchProgram, seksyen]);

  // Renvoie true/false. `.select('id')` : un refus silencieux de la base (RLS,
  // 0 ligne touchée) est traité comme un échec au lieu d'afficher "berjaya".
  const saveProgram = async (formData, editingId) => {
    const bajetLatihan = seksyen === 'latihan' ? true : !!formData.bajet_latihan;
    const payload = {
      title: formData.title.trim(),
      start_date: formData.start_date.toISOString().split('T')[0],
      end_date: formData.end_date.toISOString().split('T')[0],
      pax: parseInt(formData.pax, 10) || 0,
      status: formData.status,
      note: formData.sasaran.join(', '),
      bajet_latihan: bajetLatihan,
      // Hors budget Latihan : pas d'Elaun / Sajian
      elaun_latihan: bajetLatihan && formData.elaun_latihan ? parseFloat(formData.elaun_latihan) : 0,
      kos_sajian: bajetLatihan && formData.kos_sajian ? parseFloat(formData.kos_sajian) : 0,
    };
    try {
      const query = editingId
        ? supabaseSandbox.from(TABLE).update(payload).eq('id', editingId)
        : supabaseSandbox.from(TABLE).insert([{ ...payload, seksyen }]);
      const { data, error } = await query.select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('aucune ligne modifiée (permission refusée ?)');
      await fetchProgram();
      return true;
    } catch (error) {
      console.error(`Error saving program (${seksyen}):`, error);
      return false;
    }
  };

  const deleteProgram = async (id) => {
    const { data, error } = await supabaseSandbox.from(TABLE).delete().eq('id', id).select('id');
    await fetchProgram();
    return !error && !!data && data.length > 0;
  };

  const stats = useMemo(() => {
    const totalEvents = programList.length;
    const totalPax = programList.reduce((acc, item) => acc + (parseInt(item.pax, 10) || 0), 0);
    const completed = programList.filter((i) => i.status === 'Berjaya').length;
    const upcoming = programList.filter((i) => i.status === 'Akan Diadakan').length;
    const failed = programList.filter((i) => i.status === 'Tidak Berjaya').length;
    const completionRate = totalEvents > 0 ? Math.round((completed / totalEvents) * 100) : 0;

    const monthlyCounts = new Array(12).fill(0);
    programList.forEach((item) => {
      if (item.start_date) {
        const m = new Date(item.start_date).getMonth();
        if (m >= 0 && m <= 11) monthlyCounts[m]++;
      }
    });

    const audienceGroups = {};
    programList.forEach((item) => {
      const sasarans = (item.note || 'Tiada Kumpulan Sasaran').split(',').map((s) => s.trim()).filter((s) => s);
      if (sasarans.length === 0) sasarans.push('Tiada Kumpulan Sasaran');
      sasarans.forEach((key) => { audienceGroups[key] = (audienceGroups[key] || 0) + 1; });
    });

    return {
      totalEvents, totalPax, completed, upcoming, failed, completionRate,
      monthlyCounts,
      maxMonthVal: Math.max(...monthlyCounts, 1),
      totalRecordedEvents: monthlyCounts.reduce((a, b) => a + b, 0),
      monthsLabel: MONTHS_LABEL,
      audienceList: Object.keys(audienceGroups)
        .map((key) => ({
          label: key,
          count: audienceGroups[key],
          percent: totalEvents > 0 ? Math.round((audienceGroups[key] / totalEvents) * 100) : 0,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    };
  }, [programList]);

  const programUpdatedAt = programList.reduce(
    (latest, item) => (item.updated_at && (!latest || item.updated_at > latest) ? item.updated_at : latest),
    null
  );

  return { seksyen, programList, isLoading, stats, saveProgram, deleteProgram, programUpdatedAt };
}
