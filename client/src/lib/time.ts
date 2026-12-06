const WITA_TZ = 'Asia/Makassar';

export function formatWitaClock(date: Date): { time: string; dateStr: string } {
  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: WITA_TZ,
  })
    .format(date)
    .replace(/\./g, ':');

  const dateStr = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: WITA_TZ,
  }).format(date);

  return { time, dateStr };
}

export function formatWitaShort(iso: string): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: WITA_TZ,
  })
    .format(d)
    .replace(/\./g, ':');
}

export function formatRelativeWita(iso: string): string {
  if (!iso) return 'belum tercatat';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'belum tercatat';
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 45) return 'baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m lalu`;
  return `${formatWitaShort(iso)} WITA`;
}

export function formatCurrency(amount: number, currency: 'IDR' | 'USD'): string {
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
