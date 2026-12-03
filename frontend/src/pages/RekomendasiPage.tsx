import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, Info, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import {
  deriveProductStatus,
  deriveTiedCapital,
  fetchModelPeriod,
} from '../lib/api';
import {
  formatInteger,
  formatIsoDateId,
  formatRupiahCompact,
  formatRupiahExact,
} from '../lib/format';
import type { ApiModelPeriodResponse, ModelPeriod } from '../types/kapanin';
import './RekomendasiPage.css';

type RecoTab = 'Diskon' | 'Pantau' | 'Diterapkan';

export function RekomendasiPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requestedPeriod = params.get('period');
  const period: ModelPeriod = requestedPeriod === 'week' || requestedPeriod === 'month'
    ? requestedPeriod : 'day';
  const date = params.get('date') ?? '';
  const category = params.get('category') ?? '';
  const [retryCount, setRetryCount] = useState(0);
  const requestKey = JSON.stringify([period, date, category, retryCount]);
  const [response, setResponse] = useState<{
    key: string;
    data: ApiModelPeriodResponse | null;
    failed: boolean;
  } | null>(null);
  const result = response?.data;
  const loading = response?.key !== requestKey;
  const error = !loading && response.failed;
  const [appliedIds, setAppliedIds] = useState<Set<string>>(() => new Set());
  const [activeTab, setActiveTab] = useState<RecoTab>('Diskon');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchModelPeriod(period, date, category, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResponse({ key: requestKey, data, failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResponse((previous) => ({ key: requestKey, data: previous?.data ?? null, failed: true }));
        }
      });
    return () => controller.abort();
  }, [period, date, category, requestKey]);

  const items = useMemo(() => (loading || error ? [] : result?.items ?? []), [loading, error, result]);
  const appliedInPeriod = items.filter((item) => appliedIds.has(`${item.product_id}:${item.date}`)).length;

  const updateFilter = (key: string, value: string) => {
    setParams((previous) => {
      const current = new URLSearchParams(previous);
      if (value) current.set(key, value);
      else current.delete(key);
      return current;
    });
  };

  const toggleApply = (productId: string) => {
    setAppliedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  const diskonCount = useMemo(
    () => items.filter((i) => i.recommended_discount_pct > 0).length,
    [items],
  );
  const pantauCount = useMemo(
    () => items.filter((i) => i.recommended_discount_pct === 0).length,
    [items],
  );

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const isApplied = appliedIds.has(`${item.product_id}:${item.date}`);
      if (activeTab === 'Diterapkan' && !isApplied) return false;
      if (activeTab === 'Diskon' && item.recommended_discount_pct <= 0)
        return false;
      if (activeTab === 'Pantau' && item.recommended_discount_pct > 0)
        return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.product_id.toLowerCase().includes(q)
      );
    });
  }, [items, activeTab, appliedIds, searchQuery]);

  const asOfLabel = loading || error || !result
    ? 'Data simulasi'
    : result.start === result.end
      ? formatIsoDateId(result.start)
      : `${formatIsoDateId(result.start)} – ${formatIsoDateId(result.end)}`;

  return (
    <AppShell
      title="Rekomendasi Diskon"
      asOfDateLabel={asOfLabel}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="kp-reco-head">
        <div>
          <h2 className="kp-reco-head__title">Rekomendasi model T-Learner</h2>
          <p className="kp-reco-head__sub">
            {asOfLabel}
          </p>
        </div>

        <div className="kp-tab-track" role="tablist">
          {(
            [
              { id: 'Diskon', label: `Diskon · ${diskonCount}` },
              { id: 'Pantau', label: `Pantau · ${pantauCount}` },
              { id: 'Diterapkan', label: `Diterapkan · ${appliedInPeriod}` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`kp-tab ${activeTab === tab.id ? 'kp-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="kp-period-filters" role="group" aria-label="Filter rekomendasi">
        <div>
          <label htmlFor="reco-period"><CalendarDays size={15} aria-hidden="true" /> Periode</label>
          <select id="reco-period" value={period} onChange={(e) => updateFilter('period', e.target.value)}>
            <option value="day">Hari</option>
            <option value="week">Minggu</option>
            <option value="month">Bulan</option>
          </select>
        </div>
        <div>
          <label htmlFor="reco-date">Tanggal acuan</label>
          <input
            id="reco-date"
            type="date"
            min={result?.min_date}
            max={result?.max_date}
            value={date || result?.max_date || ''}
            onChange={(e) => updateFilter('date', e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="reco-category">Kategori</label>
          <select id="reco-category" value={category} onChange={(e) => updateFilter('category', e.target.value)}>
            <option value="">Semua kategori</option>
            {result?.categories.map((value) => <option key={value}>{value}</option>)}
          </select>
        </div>
      </div>

      <div className="kp-info-banner" role="note">
        <Info size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>
          {period === 'day'
            ? 'Rekomendasi dihitung dari stok dan kondisi produk pada tanggal terpilih.'
            : 'Tiap produk menampilkan tanggal dengan estimasi selisih laba terbesar di periode ini.'}
          {' '}Data simulasi{result ? ` tersedia ${formatIsoDateId(result.min_date)} – ${formatIsoDateId(result.max_date)}.` : '.'}
        </span>
      </div>

      {loading ? (
        <div className="kp-reco-empty" role="status">Memuat rekomendasi periode…</div>
      ) : error ? (
        <div className="kp-reco-empty" role="alert">
          <p>Rekomendasi gagal dimuat. Cek tanggal acuan atau coba lagi.</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => setRetryCount((count) => count + 1)}>
            Coba lagi
          </Button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="kp-reco-empty">
          Belum ada item pada tab <strong>{activeTab}</strong>.
        </div>
      ) : (
        <div className="kp-reco-grid">
          {visibleItems.map((card) => {
            const decisionId = `${card.product_id}:${card.date}`;
            const isApplied = appliedIds.has(decisionId);
            const status = deriveProductStatus(card);
            const priceNew = Math.round(
              card.list_price * (1 - card.recommended_discount_pct / 100),
            );
            return (
              <article key={card.product_id} className="kp-reco-card">
                <div className="kp-reco-card__head">
                  <div>
                    <h3 className="kp-reco-card__title">{card.name}</h3>
                    <p className="kp-reco-card__meta">
                      {card.category} · Stok {formatInteger(card.stock_open)} ·
                      Modal {formatRupiahCompact(deriveTiedCapital(card))}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>

                <div className="kp-reco-card__divider" />

                <div className="kp-reco-card__body">
                  <div>
                    <div className="kp-reco-card__discount">
                      {card.recommended_discount_pct > 0
                        ? `Diskon ${card.recommended_discount_pct}%`
                        : 'Harga normal'}
                    </div>
                    <div className="kp-reco-card__timing">
                      {formatIsoDateId(card.date)} · Kedaluwarsa {card.days_to_expiry} hari lagi
                    </div>
                  </div>
                  <div className="kp-reco-card__prices">
                    {card.recommended_discount_pct > 0 && (
                      <div className="kp-reco-card__price-old">
                        {formatRupiahExact(card.list_price)}
                      </div>
                    )}
                    <div className="kp-reco-card__price-new">
                      {formatRupiahExact(priceNew)}
                    </div>
                  </div>
                </div>

                <div className="kp-reco-card__reason">
                  <Sparkles size={16} strokeWidth={1.75} />
                  <span>
                    Estimasi tambah laba{' '}
                    {card.expected_incremental_profit >= 0 ? '+' : ''}
                    {formatRupiahExact(card.expected_incremental_profit)} dibanding
                    tanpa diskon.
                  </span>
                </div>

                <div className="kp-reco-card__actions">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/produk/${card.product_id}?date=${card.date}`, {
                      state: { returnTo: `/rekomendasi?${params}` },
                    })}
                  >
                    Lihat detail
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => toggleApply(decisionId)}
                  >
                    {isApplied ? 'Diterapkan ✓' : 'Terapkan'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
