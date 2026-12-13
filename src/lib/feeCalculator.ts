import type { RekberFeeConfig } from '../types/database';

export function previewRekberFee(
  cfg: RekberFeeConfig,
  itemPrice: number,
  globalMin = 5000,
  globalMax = 500000
): { fee: number; isFounderOverride: boolean } {
  if (cfg.founder_override_flat !== null || cfg.founder_override_percent !== null) {
    const raw =
      (cfg.founder_override_flat ?? 0) +
      Math.round((itemPrice * (cfg.founder_override_percent ?? 0)) / 100);
    return { fee: raw, isFounderOverride: true };
  }

  let raw = 0;
  if (cfg.fee_type === 'flat') {
    raw = cfg.flat_amount;
  } else if (cfg.fee_type === 'percent') {
    raw = Math.round((itemPrice * cfg.percent_rate) / 100);
  } else {
    raw = cfg.flat_amount + Math.round((itemPrice * cfg.percent_rate) / 100);
  }

  const clamped = Math.min(Math.max(raw, cfg.min_fee, globalMin), cfg.max_fee, globalMax);
  return { fee: clamped, isFounderOverride: false };
}

export function formatRupiah(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}
