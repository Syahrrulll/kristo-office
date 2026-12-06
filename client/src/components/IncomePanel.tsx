import { useState } from 'react';
import { AlertTriangle, Check, Pencil, Wallet, X } from 'lucide-react';
import { formatCurrency } from '../lib/time';
import type { FinanceData } from '../types';

interface IncomePanelProps {
  finance: FinanceData;
  onUpdate: (patch: Partial<Omit<FinanceData, 'updatedAt'>>) => Promise<void>;
}

const DEFAULT_USD_TO_IDR = 16000;

export function IncomePanel({ finance, onUpdate }: IncomePanelProps) {
  const [editing, setEditing] = useState(false);
  const [balance, setBalance] = useState(String(finance.balance));
  const [currency, setCurrency] = useState<'IDR' | 'USD'>(finance.currency);
  const [completedToday, setCompletedToday] = useState(String(finance.completedToday));
  const [pendingReview, setPendingReview] = useState(String(finance.pendingReview));
  const [totalPaid, setTotalPaid] = useState(String(finance.totalPaid));
  const [saving, setSaving] = useState(false);

  const openEditor = () => {
    setBalance(String(finance.balance));
    setCurrency(finance.currency);
    setCompletedToday(String(finance.completedToday));
    setPendingReview(String(finance.pendingReview));
    setTotalPaid(String(finance.totalPaid));
    setEditing(true);
  };

  // Keep Saldo & Total Dibayar consistent when switching between IDR and USD (Finding #5)
  const handleCurrencyChange = (nextCurrency: 'IDR' | 'USD') => {
    if (nextCurrency === currency) return;
    const curBal = Number(balance) || 0;
    const curPaid = Number(totalPaid) || 0;

    if (currency === 'IDR' && nextCurrency === 'USD') {
      setBalance(String(Number((curBal / DEFAULT_USD_TO_IDR).toFixed(2))));
      setTotalPaid(String(Number((curPaid / DEFAULT_USD_TO_IDR).toFixed(2))));
    } else if (currency === 'USD' && nextCurrency === 'IDR') {
      setBalance(String(Math.round(curBal * DEFAULT_USD_TO_IDR)));
      setTotalPaid(String(Math.round(curPaid * DEFAULT_USD_TO_IDR)));
    }
    setCurrency(nextCurrency);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdate({
        balance: Number(balance) || 0,
        currency,
        completedToday: Number(completedToday) || 0,
        pendingReview: Number(pendingReview) || 0,
        totalPaid: Number(totalPaid) || 0,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const unit = currency === 'USD' ? 'USD ($)' : 'IDR (Rp)';
  const suspectUsdMismatch = currency === 'USD' && (Number(totalPaid) >= 100000 || Number(balance) >= 100000);

  return (
    <section className="glass-card relative flex flex-col justify-center overflow-hidden px-5 py-3">
      {/* Subtle architectural sparkline silhouette behind balance */}
      <svg
        viewBox="0 0 260 60"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-14 w-64 opacity-25"
      >
        <defs>
          <linearGradient id="incomeGlow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d99b44" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#d99b44" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 48 L35 42 L72 45 L110 30 L148 34 L192 18 L230 22 L260 10 L260 60 L0 60 Z"
          fill="url(#incomeGlow)"
        />
        <path
          d="M0 48 L35 42 L72 45 L110 30 L148 34 L192 18 L230 22 L260 10"
          fill="none"
          stroke="#f5c372"
          strokeWidth="1.5"
        />
      </svg>

      {!editing ? (
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Primary Big Balance */}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Wallet className="h-3.5 w-3.5 text-violet-400" />
              <span className="label-caps">Saldo PR.SOCIAL</span>
              <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
                {finance.currency}
              </span>
              <button
                type="button"
                onClick={openEditor}
                className="ml-0.5 rounded-[8px] border border-white/[0.08] bg-white/[0.03] p-1 text-zinc-400 transition hover:border-violet-400/40 hover:text-white"
                title="Ubah data pemasukan"
                aria-label="Ubah data pemasukan"
              >
                <Pencil className="h-3 w-3" />
              </button>
            </div>
            <div className="data-cyan mt-0.5 text-2xl font-semibold tracking-tight sm:text-[26px]">
              {formatCurrency(finance.balance, finance.currency)}
            </div>
          </div>

          {/* 3 Compact Metrics (clean 2+1 on tiny phones, 3-col on sm+) */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            <div className="glass-well rounded-[13px] px-3 py-1.5">
              <div className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500">
                Selesai Hari Ini
              </div>
              <div className="data-cyan mt-0.5 text-base font-semibold">
                {finance.completedToday}
              </div>
            </div>

            <div className="glass-well rounded-[13px] px-3 py-1.5">
              <div className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500">
                Tinjauan
              </div>
              <div className="data-cyan mt-0.5 text-base font-semibold">
                {finance.pendingReview}
              </div>
            </div>

            <div className="glass-well col-span-2 rounded-[13px] px-3 py-1.5 sm:col-span-1">
              <div className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500">
                Total Dibayar ({finance.currency})
              </div>
              <div className="data-cyan mt-0.5 truncate text-sm font-semibold sm:text-base">
                {formatCurrency(finance.totalPaid, finance.currency)}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="relative space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="label-caps">Perbarui Pemasukan PR.SOCIAL · {unit}</span>
              {suspectUsdMismatch && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                  <AlertTriangle className="h-3 w-3" />
                  Pastikan nominal dalam USD (bukan Rupiah)
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="btn-glass flex h-7 w-7 items-center justify-center rounded-[9px]"
                aria-label="Batal"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-purple flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
              >
                <Check className="h-3.5 w-3.5" />
                Simpan
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div>
              <label className="mb-0.5 block font-mono text-[9px] uppercase text-zinc-500">
                Mata Uang
              </label>
              <select
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value as 'IDR' | 'USD')}
                className="input-glass w-full px-2.5 py-1.5 font-mono text-xs"
              >
                <option value="USD">USD ($)</option>
                <option value="IDR">IDR (Rp)</option>
              </select>
            </div>
            <div>
              <label className="mb-0.5 block font-mono text-[9px] uppercase text-zinc-500">
                Saldo ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                placeholder={`Saldo (${currency})`}
                className="input-glass w-full px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-0.5 block font-mono text-[9px] uppercase text-zinc-500">
                Selesai Hari Ini
              </label>
              <input
                type="number"
                value={completedToday}
                onChange={(e) => setCompletedToday(e.target.value)}
                className="input-glass w-full px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-0.5 block font-mono text-[9px] uppercase text-zinc-500">
                Tinjauan
              </label>
              <input
                type="number"
                value={pendingReview}
                onChange={(e) => setPendingReview(e.target.value)}
                className="input-glass w-full px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-0.5 block font-mono text-[9px] uppercase text-zinc-500">
                Total Dibayar ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={totalPaid}
                onChange={(e) => setTotalPaid(e.target.value)}
                placeholder={`Total (${currency})`}
                className="input-glass w-full px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
