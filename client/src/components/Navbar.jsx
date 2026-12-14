import { ShieldAlert, Building2, Siren, LogIn, LogOut, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({
  activeTab,
  onSelectTab,
  onOpenSosModal,
  onOpenAuthModal,
  dbHealthy,
}) {
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="brand">
          <div className="brand-mark">
            <ShieldAlert size={22} />
          </div>
          <div>
            <div className="brand-title-row">
              <span className="brand-title">ReliefGrid</span>
              <span className={`health-pill ${dbHealthy ? 'health-ok' : 'health-down'}`}>
                <Activity size={12} />
                {dbHealthy ? 'API & DB Live' : 'DB Offline'}
              </span>
            </div>
            <p className="brand-subtitle">Disaster Incident &amp; Resource Coordination</p>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Primary Views">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'incidents' ? 'nav-tab-active' : ''}`}
            onClick={() => onSelectTab('incidents')}
          >
            <Siren size={16} />
            Incidents Board
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'resources' ? 'nav-tab-active' : ''}`}
            onClick={() => onSelectTab('resources')}
          >
            <Building2 size={16} />
            Shelters &amp; Resources
          </button>
        </nav>

        <div className="nav-actions">
          <button type="button" className="btn btn-danger" onClick={onOpenSosModal}>
            <Siren size={16} />
            Report SOS
          </button>

          {isAuthenticated ? (
            <div className="user-chip">
              <div className="user-meta">
                <span className="user-name">{user.name}</span>
                <span className="user-role">{user.role}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={logout}
                title="Sign out"
              >
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={onOpenAuthModal}>
              <LogIn size={16} />
              Coordinator Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
