import { NavLink, Outlet } from 'react-router-dom';
import './Layout.css';

interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly end?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Decks', end: true },
  { to: '/study', label: 'Study Session' },
  { to: '/cards', label: 'All Cards' },
  { to: '/settings', label: 'Settings' },
];

export function Layout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <NavLink to="/" className="app-brand">
            Leitner Box
          </NavLink>

          <nav className="app-nav" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive ? 'app-nav-link app-nav-link--active' : 'app-nav-link'
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}