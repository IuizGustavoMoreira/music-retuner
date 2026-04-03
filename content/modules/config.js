// ═══════════════════════════════════════════════════
// Frequências e mapeamento de afinação
// Single source of truth — usado pelo content script e popup
// ═══════════════════════════════════════════════════

export const FREQ_LIST = [440, 174, 285, 396, 417, 432, 528, 639, 741, 852, 963];

export const FREQ_LABELS = {
  440: 'Padrão (440Hz)',
  174: 'Alívio da Dor (174Hz)',
  285: 'Regeneração (285Hz)',
  396: 'Libertação do Medo (396Hz)',
  417: 'Transmutação (417Hz)',
  432: 'Natureza / Cura (432Hz)',
  528: 'Reparação / Milagres (528Hz)',
  639: 'Conexão Relacional (639Hz)',
  741: 'Despertar da Intuição (741Hz)',
  852: 'Ordem Espiritual (852Hz)',
  963: 'Despertar (963Hz)'
};

/**
 * Mapeamento de como sintonizar o A4 (Lá) para que a escala harmônica
 * atinja as frequências Solfeggio sem distorcer as vozes.
 */
export const A4_TUNING_MAP = {
  174: 438.45,
  285: 430.82,
  396: 444.97,
  417: 441.76,
  432: 432.00,
  528: 444.00,
  639: 430.70,
  741: 440.58,
  852: 426.00,
  963: 432.00
};

export function hzToRatio(hz) {
  if (hz === 440) return 1.0;
  const targetA4 = A4_TUNING_MAP[hz] || hz;
  return targetA4 / 440;
}
