export function formatInrCompact(val: number | null | undefined): string {
  const n = Number(val ?? 0);
  const abs = Math.abs(n);
  if (abs >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(2)} Cr`;
  if (abs >= 1_00_000) return `₹${(n / 1_00_000).toFixed(2)} L`;
  if (abs >= 1_000) return `₹${(n / 1_000).toFixed(1)}K`;
  return `₹${n.toFixed(0)}`;
}

export function formatInrExact(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return `₹${Number(val).toFixed(decimals)}`;
}

export function formatPct(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "N/A";
  return `${Number(val).toFixed(decimals)}%`;
}

export function formatCount(val: number | null | undefined): string {
  return Number(val ?? 0).toLocaleString();
}
