import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Calendar, Check, ChevronLeft, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import {
  expiryLabel,
  fetchModelProducts,
  marginOnListPct,
  maxSafeDiscountPct,
  modelStatus,
  recommendWithTiming,
  type ModelProduct,
  type RecommendResult,
} from '../lib/modelApi';
import {
  formatInteger,
  formatIsoDateId,
  formatRupiahExact,
} from '../lib/format';
import './DetailProdukPage.css';

const BAR_TEAL = '#0f7a6e';
const BAR_TEAL_LIGHT = '#8fc6c0';
const BAR_GREY = '#c4cbd3';

interface ChartDatum {
  discount: string;
  profit: number;
  fill: string;
  label: string;
  optionIndex: number;
}

export function DetailProdukPage() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [product, setProduct] = useState<ModelProduct | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [stockInput, setStockInput] = useState('');
  const [daysInput, setDaysInput] = useState('');
  const [lastRun, setLastRun] = useState<{ stock: number; days: number } | null>(
    null,
  );

  const [result, setResult] = useState<RecommendResult | null>(null);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioError, setScenarioError] = useState<string | null>(null);

  const [decision, setDecision] = useState<'none' | 'applied' | 'ignored'>('none');

  // Resolve the product: route id, or the one with the largest
  // expected_incremental_profit when no id is given (Req 4.1).
  useEffect(() => {
    let cancelled = false;
    setProduct(null);
    setLoadError(null);
    setDecision('none');

    fetchModelProducts()
      .then((items) => {
        if (cancelled) return;
        if (items.length === 0) {
          setLoadError('Tidak ada produk dari model.');
          return;
        }
        const found = id
          ? items.find((p) => p.product_id === id)
          : [...items].sort(
              (a, b) => b.expected_incremental_profit - a.expected_incremental_profit,
            )[0];
        if (!found) {
          setLoadError(`Produk dengan id ${id} tidak ditemukan pada model.`);
          return;
        }
        setProduct(found);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : 'Gagal memuat data model.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Run the scenario once the product is resolved, and on "Hitung ulang".
  const runScenario = useCallback(
    (stock: number, days: number) => {
      if (!product) return;
      setScenarioLoading(true);
      setScenarioError(null);
      recommendWithTiming(product, stock, days)
        .then((res) => {
          setResult(res);
          setLastRun({ stock, days });
        })
        .catch((err: unknown) => {
          setScenarioError(
            err instanceof Error ? err.message : 'Gagal menghitung skenario.',
          );
        })
        .finally(() => setScenarioLoading(false));
    },
    [product],
  );

  useEffect(() => {
    if (!product) return;
    setStockInput(String(product.stock_open));
    setDaysInput(String(product.days_to_expiry));
    setResult(null);
    setLastRun(null);
    setScenarioError(null);
    setDecision('none');
    runScenario(product.stock_open, product.days_to_expiry);
  }, [product, runScenario]);

  const handleRecalculate = () => {
    const stock = Math.max(0, Math.min(10000, Math.round(Number(stockInput))));
    const days = Math.max(0, Math.min(365, Math.round(Number(daysInput))));
    if (!Number.isFinite(stock) || !Number.isFinite(days)) {
      setScenarioError('Stok dan hari kedaluwarsa harus berupa angka.');
      return;
    }
    setStockInput(String(stock));
    setDaysInput(String(days));
    runScenario(stock, days);
  };

  const status = product ? modelStatus(product) : null;
  const pct = result?.recommended_discount_pct ?? product?.recommended_discount_pct ?? 0;

  const selectedOption = useMemo(
    () => result?.options.find((o) => o.discount_pct === pct) ?? null,
    [result, pct],
  );

  const noDiscountOption = useMemo(
    () => result?.options.find((o) => o.discount_pct === 0) ?? null,
    [result],
  );

  const chartData = useMemo<ChartDatum[]>(() => {
    if (!result) return [];
    const sorted = [...result.options].sort((a, b) => a.discount_pct - b.discount_pct);
    return sorted.map((o) => ({
      discount: `${o.discount_pct}%`,
      profit: o.expected_profit,
      fill: !o.feasible
        ? BAR_GREY
        : o.discount_pct === pct
          ? BAR_TEAL
          : BAR_TEAL_LIGHT,
      label: !o.feasible ? 'melanggar margin' : '',
      optionIndex: sorted.indexOf(o),
    }));
  }, [result, pct]);

  const sortedOptions = useMemo(
    () =>
      result
        ? [...result.options].sort((a, b) => a.discount_pct - b.discount_pct)
        : [],
    [result],
  );

  const chartTooltip = (props: { active?: boolean; payload?: unknown }) => {
    const entries = Array.isArray(props.payload) ? props.payload : [];
    const datum = (entries[0] as { payload?: ChartDatum } | undefined)?.payload;
    if (!props.active || !datum) return null;
    const option = sortedOptions[datum.optionIndex];
    if (!option) return null;
    return (
      <div className="kp-chart-tooltip">
        <div className="kp-chart-tooltip__title">Diskon {option.discount_pct}%</div>
        <div>Harga diskon: {formatRupiahExact(option.discount_price)}</div>
        <div>Unit terjual (prediksi): {formatInteger(option.predicted_units)}</div>
        <div>Sisa stok: {formatInteger(option.leftover_units)}</div>
        <div>Laba estimasi: {formatRupiahExact(option.expected_profit)}</div>
      </div>
    );
  };

  const bullets = useMemo(() => {
    if (!product || !result || !lastRun) return [];
    const chosenUnits = selectedOption?.predicted_units ?? 0;
    const zeroUnits = noDiscountOption?.predicted_units ?? 0;
    const infeasible = result.options.filter((o) => !o.feasible);
    const list: string[] = [
      `Stok ${formatInteger(lastRun.stock)} unit, kedaluwarsa ${expiryLabel(lastRun.days).toLowerCase()}.`,
      `Prediksi terjual ${formatInteger(chosenUnits)} unit dengan opsi terpilih vs ${formatInteger(zeroUnits)} unit tanpa diskon.`,
      result.expected_incremental_profit > 0
        ? `Estimasi tambahan laba ${formatRupiahExact(result.expected_incremental_profit)} dibanding tanpa diskon.`
        : 'Diskon tidak menaikkan laba pada skenario ini; harga normal dipertahankan.',
      infeasible.length > 0
        ? `Opsi yang melanggar batas margin 5%: ${infeasible.map((o) => `${o.discount_pct}%`).join(', ')}.`
        : 'Semua opsi memenuhi batas margin 5%.',
      'Hasil simulasi; belum divalidasi di toko nyata.',
    ];
    return list;
  }, [product, result, lastRun, selectedOption, noDiscountOption]);

  if (!product && !loadError) {
    return (
      <AppShell title="Detail Produk">
        <div className="kp-detail-loading">Memuat detail produk…</div>
      </AppShell>
    );
  }

  if (!product) {
    return (
      <AppShell title="Detail Produk">
        <div className="kp-error-banner" role="alert">
          <AlertTriangle size={16} strokeWidth={1.75} />
          <span>Gagal memuat data model: {loadError}</span>
        </div>
        <button
          type="button"
          className="kp-back-link"
          onClick={() => navigate('/dasbor')}
        >
          <ChevronLeft size={16} strokeWidth={1.75} />
          <span>Kembali ke Dasbor</span>
        </button>
      </AppShell>
    );
  }

  const listPrice = product.list_price;
  const unitCost = product.unit_cost;
  const maxSafe = maxSafeDiscountPct(listPrice, unitCost);
  const safeFill =
    maxSafe > 0 ? Math.min(100, Math.max(0, (pct / maxSafe) * 100)) : 0;
  const marginAfterPct = marginOnListPct(listPrice, unitCost, pct);
  const discountedPrice = Math.round(listPrice * (1 - pct / 100));
  const timing = result?.timing;
  const scenarioStock = lastRun?.stock ?? product.stock_open;
  const scenarioDays = lastRun?.days ?? product.days_to_expiry;

  return (
    <AppShell title="Detail Produk">
      <button
        type="button"
        className="kp-back-link"
        onClick={() => navigate('/dasbor')}
      >
        <ChevronLeft size={16} strokeWidth={1.75} />
        <span>Kembali ke Dasbor</span>
      </button>

      <div className="kp-detail-header">
        <div className="kp-detail-header__title-row">
          <h2 className="kp-detail-header__title">{product.name}</h2>
          {status && <StatusBadge status={status} />}
        </div>
        <p className="kp-detail-header__meta">
          {product.sku} · {product.category} · snapshot{' '}
          {formatIsoDateId(product.date)}
        </p>
        <p className="kp-sim-note">
          Hasil simulasi sintetis model diskon; belum divalidasi di toko nyata.
        </p>
      </div>

      <div className="kp-detail-grid">
        {/* Left Column */}
        <div className="kp-detail-left">
          <div className="kp-stat-row">
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Stok</span>
              <span className="kp-stat-tile__value">
                {formatInteger(scenarioStock)} unit
              </span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Kedaluwarsa</span>
              <span className="kp-stat-tile__value">
                {expiryLabel(scenarioDays)}
              </span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Nilai stok</span>
              <span className="kp-stat-tile__value">
                {formatRupiahExact(scenarioStock * unitCost)}
              </span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Tambahan laba est.</span>
              <span className="kp-stat-tile__value">
                {result
                  ? formatRupiahExact(Math.max(0, result.expected_incremental_profit))
                  : '—'}
              </span>
            </div>
          </div>

          {/* Scenario form */}
          <section className="kp-scenario-card" aria-label="Skenario">
            <div className="kp-scenario-card__head">
              <div>
                <h3 className="kp-scenario-card__title">Skenario</h3>
                <p className="kp-scenario-card__sub">
                  Ubah stok atau hari menuju kedaluwarsa, lalu hitung ulang
                  rekomendasi model.
                </p>
              </div>
            </div>
            <div className="kp-scenario-form">
              <label className="kp-scenario-field">
                <span>Stok (unit)</span>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  step={1}
                  value={stockInput}
                  onChange={(e) => setStockInput(e.target.value)}
                />
              </label>
              <label className="kp-scenario-field">
                <span>Hari menuju kedaluwarsa</span>
                <input
                  type="number"
                  min={0}
                  max={365}
                  step={1}
                  value={daysInput}
                  onChange={(e) => setDaysInput(e.target.value)}
                />
              </label>
              <Button
                variant="primary"
                size="md"
                onClick={handleRecalculate}
                disabled={scenarioLoading}
              >
                {scenarioLoading ? 'Menghitung…' : 'Hitung ulang'}
              </Button>
            </div>
            {scenarioError && (
              <div className="kp-error-banner" role="alert">
                <AlertTriangle size={16} strokeWidth={1.75} />
                <span>{scenarioError}</span>
              </div>
            )}
          </section>

          {/* Discount options comparison chart */}
          <section className="kp-chart-card" aria-label="Perbandingan opsi diskon">
            <div className="kp-chart-card__head">
              <div>
                <h3 className="kp-chart-card__title">Perbandingan opsi diskon</h3>
                <p className="kp-chart-card__sub">
                  Laba estimasi per opsi diskon 0/5/10/15% pada skenario saat ini
                </p>
              </div>
              <div className="kp-chart-legend">
                <span className="kp-legend-item">
                  <span
                    className="kp-legend-swatch"
                    style={{ backgroundColor: BAR_TEAL }}
                  />
                  Opsi terpilih
                </span>
                <span className="kp-legend-item">
                  <span
                    className="kp-legend-swatch"
                    style={{ backgroundColor: BAR_TEAL_LIGHT }}
                  />
                  Layak
                </span>
                <span className="kp-legend-item">
                  <span
                    className="kp-legend-swatch"
                    style={{ backgroundColor: BAR_GREY }}
                  />
                  Melanggar margin
                </span>
              </div>
            </div>

            {result ? (
              <>
                <div className="kp-chart-box">
                  <ResponsiveContainer width="100%" height={235}>
                    <BarChart
                      data={chartData}
                      margin={{ top: 26, right: 8, left: -8, bottom: 4 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke="#e6eaee"
                        strokeDasharray="0"
                      />
                      <XAxis
                        dataKey="discount"
                        axisLine={{ stroke: '#c4cbd3' }}
                        tickLine={false}
                        tick={{ fill: '#4e5966', fontSize: 12, fontWeight: 500 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: '#9aa4af',
                          fontSize: 12,
                          fontWeight: 500,
                        }}
                        tickFormatter={(v: number) =>
                          `${new Intl.NumberFormat('id-ID', {
                            notation: 'compact',
                          }).format(v)}`
                        }
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(15, 107, 99, 0.06)' }}
                        content={chartTooltip}
                      />
                      <Bar
                        dataKey="profit"
                        name="Laba estimasi"
                        barSize={44}
                        radius={[4, 4, 0, 0]}
                      >
                        {chartData.map((d) => (
                          <Cell key={d.discount} fill={d.fill} />
                        ))}
                        <LabelList
                          dataKey="label"
                          position="top"
                          fill="#8a94a0"
                          fontSize={10}
                          fontWeight={600}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <table className="kp-options-table">
                  <thead>
                    <tr>
                      <th>Diskon</th>
                      <th>Harga</th>
                      <th>Prediksi terjual</th>
                      <th>Sisa</th>
                      <th>Laba estimasi</th>
                      <th>Layak?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedOptions.map((o) => (
                        <tr
                          key={o.discount_pct}
                          className={
                            o.discount_pct === pct ? 'kp-options-table__selected' : ''
                          }
                        >
                          <td>{o.discount_pct}%</td>
                          <td>{formatRupiahExact(o.discount_price)}</td>
                          <td>{formatInteger(o.predicted_units)}</td>
                          <td>{formatInteger(o.leftover_units)}</td>
                          <td>{formatRupiahExact(o.expected_profit)}</td>
                          <td>
                            {o.feasible ? (
                              <span className="kp-options-feasible">Layak</span>
                            ) : (
                              <span className="kp-options-infeasible">
                                Tidak (margin &lt; 5%)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </>
            ) : (
              <div className="kp-detail-loading">
                {scenarioLoading ? 'Menghitung skenario…' : 'Menunggu hasil skenario…'}
              </div>
            )}
          </section>

          {/* Product Info Card */}
          <section className="kp-info-card" aria-label="Informasi produk">
            <h3 className="kp-info-card__title">Informasi produk</h3>
            <div className="kp-info-grid">
              <div>
                <div className="kp-info-label">Harga jual</div>
                <div className="kp-info-val">{formatRupiahExact(listPrice)}</div>
              </div>
              <div>
                <div className="kp-info-label">Harga pokok</div>
                <div className="kp-info-val">{formatRupiahExact(unitCost)}</div>
              </div>
              <div>
                <div className="kp-info-label">Margin saat ini</div>
                <div className="kp-info-val">
                  {marginOnListPct(listPrice, unitCost, 0)
                    .toFixed(1)
                    .replace('.', ',')}
                  %
                </div>
              </div>
              <div>
                <div className="kp-info-label">Kategori</div>
                <div className="kp-info-val">{product.category}</div>
              </div>
              <div>
                <div className="kp-info-label">SKU</div>
                <div className="kp-info-val">{product.sku}</div>
              </div>
              <div>
                <div className="kp-info-label">Snapshot</div>
                <div className="kp-info-val">{formatIsoDateId(product.date)}</div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <aside className="kp-detail-right">
          <section className="kp-reco-panel">
            <div className="kp-reco-panel__overline">
              <Sparkles size={16} strokeWidth={1.75} />
              <span>REKOMENDASI KAPANIN</span>
            </div>

            <div className="kp-reco-panel__discount">
              {pct > 0 ? `Diskon ${pct}%` : 'Tanpa diskon'}
            </div>

            <div className="kp-reco-panel__timing">
              <Calendar size={15} strokeWidth={1.75} />
              <span>
                {timing
                  ? `Waktu terbaik mulai: ${formatIsoDateId(timing.date)} · dibanding ${timing.days_compared} hari ke depan`
                  : 'Menghitung waktu terbaik…'}
              </span>
            </div>

            <div className="kp-price-box">
              <div>
                <div className="kp-price-box__label">Harga sekarang</div>
                <div className="kp-price-box__old">
                  {formatRupiahExact(listPrice)}
                </div>
              </div>
              <div className="kp-price-box__right">
                <div className="kp-price-box__label">Harga setelah diskon</div>
                <div className="kp-price-box__new">
                  {formatRupiahExact(discountedPrice)}
                </div>
              </div>
            </div>

            <div className="kp-margin-meter">
              <div className="kp-margin-meter__labels">
                <span>Ruang diskon aman</span>
                <span>maks. {maxSafe.toFixed(1).replace('.', ',')}%</span>
              </div>
              <div className="kp-margin-meter__track">
                <div
                  className="kp-margin-meter__fill"
                  style={{ width: `${safeFill}%` }}
                />
              </div>
              <div className="kp-margin-meter__caption">
                Margin setelah diskon{' '}
                {marginAfterPct.toFixed(1).replace('.', ',')}% dari harga normal ·
                minimum 5%
              </div>
            </div>

            <div className="kp-reco-panel__actions">
              <Button
                variant="primary"
                size="md"
                fullWidth
                disabled={pct <= 0}
                onClick={() => setDecision('applied')}
              >
                {decision === 'applied'
                  ? `Diskon ${pct}% diterapkan`
                  : `Terapkan diskon ${pct}%`}
              </Button>
              <Button
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => setDecision('ignored')}
              >
                {decision === 'ignored' ? 'Diabaikan' : 'Abaikan'}
              </Button>
            </div>

            <p className="kp-reco-panel__foot">
              Tindakan ini hanya status lokal sesi · Keputusan akhir tetap di
              tangan Anda.
            </p>
          </section>

          <section className="kp-why-panel">
            <h3 className="kp-why-panel__title">Kenapa disarankan?</h3>
            <ul className="kp-why-panel__list">
              {bullets.map((bullet) => (
                <li key={bullet}>
                  <Check size={16} strokeWidth={2} />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </AppShell>
  );
}
