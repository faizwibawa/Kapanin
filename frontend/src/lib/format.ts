export function formatInteger(value: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.round(value));
}

export function formatRupiahExact(value: number): string {
  return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(value))}`;
}

export function formatRupiahCompact(value: number): string {
  const abs = Math.abs(value);
  const formatNum = (num: number, maxDecimals: number) =>
    new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals,
    }).format(num);

  if (abs >= 1_000_000_000) {
    return `Rp ${formatNum(value / 1_000_000_000, 2)} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${formatNum(value / 1_000_000, 1)} jt`;
  }
  if (abs >= 1_000) {
    return `Rp ${formatNum(value / 1_000, 1)} rb`;
  }
  return formatRupiahExact(value);
}

export function formatDaysOfCover(days: number | null): string {
  if (days === null) return 'Tidak laku';
  if (days > 365) return '> 1 tahun';
  return `${Math.round(days)} hari`;
}

export function formatIsoDateId(iso: string): string {
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}
