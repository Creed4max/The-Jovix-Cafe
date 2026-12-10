import {
  Coffee,
  ChefHat,
  Package,
  BarChart3,
  UtensilsCrossed,
  ShieldCheck,
  Sparkles,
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
  onChangeRole,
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
        <div className="brand-icon">
          <Coffee size={18} />
        </div>
        <div>
          <h1 className="brand-title">The Jovix Cafe</h1>
          <div className="brand-sub">Hospitality &amp; Operations Suite</div>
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
            className="nav-tab"
            style={
              happyHourActive
                ? {
                    background: '#f7e6cf',
                    color: '#181411',
                    borderColor: '#f7e6cf',
                    fontWeight: 600,
                  }
                : { borderColor: 'rgba(196, 149, 99, 0.25)' }
            }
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
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(196, 149, 99, 0.25)',
            borderRadius: '8px',
            padding: '0.3rem 0.55rem',
          }}
        >
          <ShieldCheck size={13} color="#e6c59c" />
          <select
            aria-label="Staff Role"
            value={role}
            onChange={(e) => onChangeRole(e.target.value)}
            style={{
              background: 'transparent',
              color: '#f6f3ec',
              border: 'none',
              fontSize: '0.8rem',
              fontWeight: 500,
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="Admin" style={{ color: '#1a1613' }}>Proprietor · Admin</option>
            <option value="Cashier" style={{ color: '#1a1613' }}>Steward · Cashier</option>
            <option value="Chef" style={{ color: '#1a1613' }}>Kitchen · Chef</option>
          </select>
        </div>
      </div>
    </header>
  );
}
