import {
  ChefHat,
  Package,
  BarChart3,
  UtensilsCrossed,
  ShieldCheck,
  Sparkles,
  LogOut,
} from 'lucide-react';

const ROLE_TABS = {
  Admin: ['pos', 'kitchen', 'inventory', 'summary'],
  Cashier: ['pos', 'summary'],
  Chef: ['kitchen', 'inventory'],
};

export function Navbar({
  activeTab,
  onChangeTab,
  kitchenCount,
  lowStockCount,
  role,
  user,
  onChangeRole,
  onLogout,
  happyHourActive,
  onToggleHappyHour,
}) {
  const allTabs = [
    { id: 'pos', label: 'Floor & Orders', icon: UtensilsCrossed },
    {
      id: 'kitchen',
      label: 'Kitchen Pass',
      icon: ChefHat,
      badge: kitchenCount > 0 ? kitchenCount : null,
      badgeType: 'normal',
    },
    {
      id: 'inventory',
      label: 'Menu & Pantry',
      icon: Package,
      badge: lowStockCount > 0 ? `${lowStockCount} Low` : null,
      badgeType: 'danger',
    },
    { id: 'summary', label: 'Daily Ledger', icon: BarChart3 },
  ];

  const allowed = ROLE_TABS[role] || ROLE_TABS.Admin;
  const visibleTabs = allTabs.filter((t) => allowed.includes(t.id));

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-icon" style={{ background: '#fff', padding: '2px', border: '1px solid var(--border)' }}>
          <img
            src="/logo.jpg"
            alt="The Jovix Cafe Logo"
            style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '8px' }}
          />
        </div>
        <div>
          <h1 className="brand-title">The Jovix Cafe</h1>
          <div className="brand-sub">Hospitality &amp; Operations</div>
        </div>
      </div>

      <nav className="nav-tabs" aria-label="Main navigation">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`nav-tab ${isActive ? 'active' : ''}`}
              onClick={() => onChangeTab(tab.id)}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className={`nav-badge ${tab.badgeType === 'danger' ? 'danger' : ''}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        {role === 'Admin' && (
          <button
            type="button"
            className={`btn btn-sm ${happyHourActive ? 'btn-accent' : ''}`}
            onClick={onToggleHappyHour}
            title="Toggle 15% Happy Hour privilege on Tea & Iced brews"
          >
            <Sparkles size={13} />
            <span>{happyHourActive ? 'Happy Hour · On' : 'Happy Hour'}</span>
          </button>
        )}

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            padding: '0.32rem 0.6rem',
          }}
        >
          <ShieldCheck size={14} color="#9a4a24" />
          {user?.role === 'Admin' ? (
            <select
              aria-label="Staff Role"
              value={role}
              onChange={(e) => onChangeRole(e.target.value)}
              style={{
                background: 'transparent',
                color: 'var(--ink)',
                border: 'none',
                fontSize: '0.8rem',
                fontWeight: 600,
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="Admin">Proprietor · Admin</option>
              <option value="Cashier">Steward · Cashier</option>
              <option value="Chef">Kitchen · Chef</option>
            </select>
          ) : (
            <span
              style={{
                color: 'var(--ink)',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              {user?.displayName || role} · {user?.username}
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={onLogout}
          title={`Sign out (${user?.username || role})`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
        >
          <LogOut size={13} />
          <span>Sign Out</span>
        </button>
      </div>
    </header>
  );
}
