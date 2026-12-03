import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Logo } from '../components/Logo';
import { StatusBadge } from '../components/StatusBadge';
import './MasukPage.css';

export function MasukPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('pakjack@tokopakjack.id');
  const [password, setPassword] = useState('••••••••••');
  const [authNotice, setAuthNotice] = useState(false);

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    setAuthNotice(true);
  };

  return (
    <div className="kp-login">
      <section className="kp-login__brand" aria-label="Tentang Kapanin">
        <div className="kp-login__circle kp-login__circle--top" />
        <div className="kp-login__circle kp-login__circle--bottom" />

        <div className="kp-login__brand-inner">
          <Logo variant="on-brand" />

          <div className="kp-login__hero">
            <p className="kp-login__overline">SENIOR PROJECT · KELOMPOK SEDUTI</p>
            <h1 className="kp-login__display">
              Jangan asal diskon.
              <br />
              Tahu kapan.
            </h1>
            <p className="kp-login__lead">
              Kapanin membaca penjualan, stok, dan harga di tokomu, lalu
              menunjukkan produk mana yang perlu didiskon, kapan mulainya, dan
              berapa besarnya.
            </p>
          </div>

          <div className="kp-login__preview-wrap">
            <article className="kp-reco-card">
              <div className="kp-reco-card__head">
                <div>
                  <h2 className="kp-reco-card__title">
                    PTNusantara Beras Varian B 50g
                  </h2>
                  <p className="kp-reco-card__meta">
                    Beras · Stok 396 · Modal Rp 28,4 jt
                  </p>
                </div>
                <StatusBadge status="Diskon" />
              </div>

              <div className="kp-reco-card__divider" />

              <div className="kp-reco-card__body">
                <div>
                  <div className="kp-reco-card__discount">Diskon 10%</div>
                  <div className="kp-reco-card__timing">
                    Segera · kedaluwarsa 6 Des 2026
                  </div>
                </div>
                <div className="kp-reco-card__prices">
                  <div className="kp-reco-card__price-old">Rp 85.300</div>
                  <div className="kp-reco-card__price-new">Rp 76.770</div>
                </div>
              </div>

              <div className="kp-reco-card__reason">
                <Sparkles size={16} strokeWidth={1.75} />
                <span>
                  Belum laku dalam 28 hari. Estimasi laba +Rp 2.1 jt dibanding tanpa diskon.
                </span>
              </div>

              <div className="kp-reco-card__actions">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/dasbor')}
                >
                  Lihat detail
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/dasbor')}
                >
                  Terapkan
                </Button>
              </div>
            </article>

            <p className="kp-login__preview-caption">
              Contoh rekomendasi dari data demo Toko Pak Jack
            </p>
          </div>

          <p className="kp-login__copyright">
            © 2026 SeDuTi · Universitas Gadjah Mada
          </p>
        </div>
      </section>

      <section className="kp-login__form-pane" aria-label="Form masuk">
        <div className="kp-login__form-box">
          <h2 className="kp-login__heading">Masuk ke Kapanin</h2>
          <p className="kp-login__subheading">
            Lihat produk yang perlu perhatian dan ambil keputusan diskon
            berbasis data.
          </p>

          <form className="kp-login__form" onSubmit={handleLogin}>
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@toko.id"
              required
            />

            <Input
              label="Kata sandi"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              required
            />

            <div className="kp-login__forgot">
              <button
                type="button"
                className="kp-link-btn"
                onClick={() => setAuthNotice(true)}
              >
                Lupa kata sandi?
              </button>
            </div>

            {authNotice && (
              <div className="kp-login__notice" role="status">
                Autentikasi Supabase Auth disiapkan di Day 2. Untuk sekarang,
                gunakan tombol <strong>Coba dengan data demo</strong> di bawah.
              </div>
            )}

            <Button type="submit" variant="primary" size="md" fullWidth>
              Masuk
            </Button>
          </form>

          <div className="kp-login__divider">
            <span />
            <span>atau</span>
            <span />
          </div>

          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => navigate('/dasbor')}
          >
            Coba dengan data demo
          </Button>

          <p className="kp-login__demo-note">
            Mode demo memakai data simulasi sintetis Toko Pak Jack: 80
            produk, snapshot 30 Sep 2026, tanpa perlu akun.
          </p>
        </div>

        <p className="kp-login__signup">
          Belum punya akun?{' '}
          <button
            type="button"
            className="kp-link-btn"
            onClick={() => navigate('/dasbor')}
          >
            Daftar sekarang
          </button>
        </p>
      </section>
    </div>
  );
}
