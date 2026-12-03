import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Logo } from '../components/Logo';
import { StatusBadge } from '../components/StatusBadge';
import { signInWithEmail, signOutUser, signUpWithEmail } from '../lib/supabase';
import './MasukPage.css';

export function MasukPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authMessage, setAuthMessage] = useState<{
    type: 'error' | 'info';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthMessage(null);

    if (mode === 'login') {
      const { error } = await signInWithEmail(email.trim(), password);
      setSubmitting(false);
      if (error) {
        setAuthMessage({ type: 'error', text: error });
        return;
      }
      navigate('/dasbor');
      return;
    }

    const { error } = await signUpWithEmail(email.trim(), password);
    setSubmitting(false);
    if (error) {
      setAuthMessage({ type: 'error', text: error });
      return;
    }
    setAuthMessage({
      type: 'info',
      text: 'Akun berhasil dibuat. Cek email verifikasi jika diminta, lalu klik Masuk.',
    });
    setMode('login');
  };

  const handleEnterDemo = async () => {
    await signOutUser();
    navigate('/dasbor');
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
                  <div className="kp-reco-card__discount">Diskon 9%</div>
                  <div className="kp-reco-card__timing">
                    Segera · kedaluwarsa 6 Des 2026
                  </div>
                </div>
                <div className="kp-reco-card__prices">
                  <div className="kp-reco-card__price-old">Rp 85.300</div>
                  <div className="kp-reco-card__price-new">Rp 77.600</div>
                </div>
              </div>

              <div className="kp-reco-card__reason">
                <Sparkles size={16} strokeWidth={1.75} />
                <span>
                  Belum laku dalam 28 hari. Diskon dibatasi agar margin ≥ 5%
                  dari harga normal.
                </span>
              </div>

              <div className="kp-reco-card__actions">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleEnterDemo}
                >
                  Lihat detail
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleEnterDemo}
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
          <h2 className="kp-login__heading">
            {mode === 'login' ? 'Masuk ke Kapanin' : 'Daftar akun Kapanin'}
          </h2>
          <p className="kp-login__subheading">
            Lihat produk yang perlu perhatian dan ambil keputusan diskon
            berbasis data.
          </p>

          <form className="kp-login__form" onSubmit={handleSubmit}>
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pakjack@tokopakjack.id"
              required
            />

            <Input
              label="Kata sandi"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              minLength={6}
              required
            />

            {mode === 'login' && (
              <div className="kp-login__forgot">
                <button
                  type="button"
                  className="kp-link-btn"
                  onClick={() =>
                    setAuthMessage({
                      type: 'info',
                      text: 'Hubungi admin proyek untuk reset kata sandi Supabase, atau masuk lewat Mode Demo.',
                    })
                  }
                >
                  Lupa kata sandi?
                </button>
              </div>
            )}

            {authMessage && (
              <div
                className={`kp-login__notice ${
                  authMessage.type === 'error' ? 'kp-login__notice--error' : ''
                }`}
                role="status"
              >
                {authMessage.text}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              disabled={submitting}
            >
              {submitting
                ? 'Memproses…'
                : mode === 'login'
                  ? 'Masuk'
                  : 'Daftar'}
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
            onClick={handleEnterDemo}
          >
            Coba dengan data demo
          </Button>

          <p className="kp-login__demo-note">
            Mode demo memakai data simulasi Toko Pak Jack: 80 produk, snapshot
            30 Sep 2026, tanpa perlu akun.
          </p>
        </div>

        <p className="kp-login__signup">
          {mode === 'login' ? 'Belum punya akun? ' : 'Sudah punya akun? '}
          <button
            type="button"
            className="kp-link-btn"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setAuthMessage(null);
            }}
          >
            {mode === 'login' ? 'Daftar sekarang' : 'Masuk di sini'}
          </button>
        </p>
      </section>
    </div>
  );
}
