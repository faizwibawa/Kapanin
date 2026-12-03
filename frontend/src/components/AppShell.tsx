import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  LayoutGrid,
  LogOut,
  Package,
  Search,
  SlidersHorizontal,
  Tag,
  Upload,
} from 'lucide-react';
import { getCurrentUserEmail, signOutUser } from '../lib/supabase';
import { Logo } from './Logo';
import './AppShell.css';

interface AppShellProps {
  title: string;
  asOfDateLabel?: string;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/dasbor', label: 'Dasbor', icon: LayoutGrid },
  { to: '/rekomendasi', label: 'Rekomendasi', icon: Tag },
  { to: '/produk', label: 'Produk', icon: Package },
  { to: '/impor', label: 'Impor Data', icon: Upload },
  { to: '/pengaturan', label: 'Pengaturan', icon: SlidersHorizontal },
] as const;

export function AppShell({
  title,
  asOfDateLabel = 'Data per 1 Okt 2026',
  searchQuery = '',
  onSearchChange,
  children,
}: AppShellProps) {
  const navigate = useNavigate();
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCurrentUserEmail().then((email) => {
      if (!cancelled) setUserEmail(email);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    await signOutUser();
    navigate('/masuk');
  };

  const displayName = userEmail ? userEmail.split('@')[0] : 'Pak Jack';
  const displayRole = userEmail ? 'Akun terhubung' : 'Pemilik toko';
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <div className="kp-shell">
      <aside className="kp-sidebar">
        <div className="kp-sidebar__logo">
          <Logo variant="default" />
        </div>

        <div className="kp-sidebar__section-label">MENU</div>

        <nav className="kp-sidebar__nav" aria-label="Menu utama">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `kp-nav-item ${isActive ? 'kp-nav-item--active' : ''}`
              }
            >
              <span className="kp-nav-item__indicator" />
              <Icon size={20} strokeWidth={1.75} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="kp-store-card">
          <div className="kp-avatar">PJ</div>
          <div className="kp-store-card__meta">
            <div className="kp-store-card__name">Toko Pak Jack</div>
            <div className="kp-store-card__date">{asOfDateLabel}</div>
          </div>
          <button
            type="button"
            className="kp-store-card__logout"
            title="Keluar ke halaman Masuk"
            aria-label="Keluar"
            onClick={handleLogout}
          >
            <LogOut size={18} strokeWidth={1.75} />
          </button>
        </div>
      </aside>

      <div className="kp-workspace">
        <header className="kp-topbar">
          <h1 className="kp-topbar__title">{title}</h1>

          <div className="kp-topbar__actions">
            <div className="kp-search">
              <Search size={18} strokeWidth={1.75} className="kp-search__icon" />
              <input
                type="search"
                className="kp-search__input"
                placeholder="Cari produk atau SKU…"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                aria-label="Cari produk atau SKU"
              />
            </div>

            <button
              type="button"
              className="kp-icon-btn"
              aria-label="Notifikasi"
              title="Notifikasi"
            >
              <Bell size={20} strokeWidth={1.75} />
              <span className="kp-unread-dot" />
            </button>

            <div className="kp-user">
              <div className="kp-avatar">{initials}</div>
              <div>
                <div className="kp-user__name">{displayName}</div>
                <div className="kp-user__role">{displayRole}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="kp-main">
          <div className="kp-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
