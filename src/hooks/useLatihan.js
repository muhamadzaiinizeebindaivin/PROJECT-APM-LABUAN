// src/hooks/useLatihan.js
// Page Latihan : ses programmes + ceux des autres pages financés par Latihan.
// Toute la logique est dans useProgram (Senarai Program partagée par toutes les pages).
import { useProgram } from './useProgram';

export function useLatihan() {
  const program = useProgram('latihan');
  return {
    ...program,
    // Noms historiques encore utilisés par LatihanScreen
    latihanList: program.programList,
    saveLatihan: program.saveProgram,
    deleteLatihan: program.deleteProgram,
    latihanUpdatedAt: program.programUpdatedAt,
  };
}
