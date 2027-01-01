import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  CalendarCheck,
  Compass,
  Dumbbell,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sun,
  TrendingUp,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { LanguageSwitcher } from './LanguageSwitcher';
import type { ThemePreference } from '../hooks/useTheme';

interface LayoutProps {
  children: ReactNode;
  resolvedTheme: 'light' | 'dark';
  themePreference: ThemePreference;
  onToggleTheme: () => void;
}

interface NavItem {
  to: string;
  labelKey: string;
  icon: typeof LayoutDashboard;
  mobilePrimary?: boolean;
}

// Single source of truth for the 9 core screens listed in README.md.
const NAV_ITEMS: NavItem[] = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, mobilePrimary: true },
  { to: '/log', labelKey: 'nav.log', icon: CalendarCheck, mobilePrimary: true },
  { to: '/training', labelKey: 'nav.training', icon: Dumbbell, mobilePrimary: true },
  { to: '/nutrition', labelKey: 'nav.nutrition', icon: Utensils },
  { to: '/progress', labelKey: 'nav.progress', icon: TrendingUp, mobilePrimary: true },
  { to: '/journey', labelKey: 'nav.journey', icon: Compass },
  { to: '/expenses', labelKey: 'nav.expenses', icon: Wallet },
  { to: '/recap', labelKey: 'nav.recap', icon: Activity },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings },
];

export function Layout({ children, resolvedTheme, onToggleTheme }: LayoutProps) {
  const { t } = useTranslation();
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryMobileItems = NAV_ITEMS.filter((item) => item.mobilePrimary);
  const secondaryMobileItems = NAV_ITEMS.filter((item) => !item.mobilePrimary);

  return (
    <div className="app-shell">
      {/* Desktop left sidebar */}
      <aside className="sidebar" aria-label={t('app.name')}>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            B
          </span>
          <div>
            <div className="brand-title">{t('app.name')}</div>
            <div className="brand-subtitle">{t('app.subtitle')}</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                isActive ? 'sidebar-link sidebar-link--active' : 'sidebar-link'
              }
            >
              <Icon size={18} aria-hidden="true" />
              <span>{t(labelKey)}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main area: top bar + page content */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-brand">
            <span className="brand-mark brand-mark--sm" aria-hidden="true">
              B
            </span>
            <span className="topbar-title">{t('app.name')}</span>
          </div>

          <div className="topbar-actions">
            <LanguageSwitcher compact />
            <button
              type="button"
              className="icon-button"
              onClick={onToggleTheme}
              aria-label={t('theme.toggle')}
              title={t('theme.toggle')}
            >
              {resolvedTheme === 'dark' ? (
                <Sun size={18} aria-hidden="true" />
              ) : (
                <Moon size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main className="content">{children}</main>

        <footer className="safety-footer" role="note">
          <p>
            {t('safety.notDoctor')}{' '}
            <NavLink to="/legal" style={{ textDecoration: 'underline' }}>
              {t('legal.linkLabel')}
            </NavLink>
          </p>
        </footer>
      </div>

      {/* Mobile bottom navigation bar */}
      <nav className="bottom-nav" aria-label={t('app.name')}>
        {primaryMobileItems.map(({ to, labelKey, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              isActive ? 'bottom-nav__item bottom-nav__item--active' : 'bottom-nav__item'
            }
            onClick={() => setMoreOpen(false)}
          >
            <Icon size={20} aria-hidden="true" />
            <span className="bottom-nav__label">{t(labelKey)}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={moreOpen ? 'bottom-nav__item bottom-nav__item--active' : 'bottom-nav__item'}
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          aria-controls="mobile-more-sheet"
        >
          {moreOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          <span className="bottom-nav__label">{t('nav.more')}</span>
        </button>
      </nav>

      {/* Mobile drawer sheet for the remaining screens */}
      {moreOpen && (
        <div
          id="mobile-more-sheet"
          className="more-sheet-backdrop"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="more-sheet"
            role="dialog"
            aria-label={t('nav.more')}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="more-sheet__grid">
              {secondaryMobileItems.map(({ to, labelKey, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    isActive ? 'more-sheet__link more-sheet__link--active' : 'more-sheet__link'
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span>{t(labelKey)}</span>
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
