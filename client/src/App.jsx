import { useCallback, useEffect, useState } from 'react';
import { healthApi, incidentsApi, resourcesApi } from './api/client';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import MetricsOverview from './components/MetricsOverview';
import IncidentFilters from './components/IncidentFilters';
import IncidentList from './components/IncidentList';
import IncidentDetailModal from './components/IncidentDetailModal';
import ReportSosModal from './components/ReportSosModal';
import ResourcesPanel from './components/ResourcesPanel';
import AuthModal from './components/AuthModal';
import Toast from './components/Toast';

const DEFAULT_FILTERS = {
  search: '',
  status: '',
  severity: '',
  disasterType: '',
  zone: '',
  sort: 'newest',
  page: 1,
  limit: 12,
};

export default function App() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState('incidents');
  const [dbHealthy, setDbHealthy] = useState(true);

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [incidentsLoading, setIncidentsLoading] = useState(true);

  const [resources, setResources] = useState([]);
  const [resourcesLoading, setResourcesLoading] = useState(true);

  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [showSosModal, setShowSosModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const checkHealth = useCallback(async () => {
    try {
      const res = await healthApi.check();
      setDbHealthy(Boolean(res.success));
    } catch {
      setDbHealthy(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const res = await incidentsApi.stats();
      setStats(res.data);
    } catch (err) {
      notify(err.message || 'Failed to fetch operational metrics', 'error');
    } finally {
      setStatsLoading(false);
    }
  }, [notify]);

  const loadIncidents = useCallback(async () => {
    setIncidentsLoading(true);
    try {
      const res = await incidentsApi.list(filters);
      setIncidents(res.data);
      setPagination(res.pagination);
    } catch (err) {
      notify(err.message || 'Failed to load incidents', 'error');
    } finally {
      setIncidentsLoading(false);
    }
  }, [filters, notify]);

  const loadResources = useCallback(async () => {
    setResourcesLoading(true);
    try {
      const res = await resourcesApi.list();
      setResources(res.data);
    } catch (err) {
      notify(err.message || 'Failed to load relief resources', 'error');
    } finally {
      setResourcesLoading(false);
    }
  }, [notify]);

  const refreshAll = useCallback(async () => {
    await Promise.all([checkHealth(), loadStats(), loadIncidents(), loadResources()]);
  }, [checkHealth, loadStats, loadIncidents, loadResources]);

  useEffect(() => {
    checkHealth();
    loadStats();
    loadResources();
  }, [checkHealth, loadStats, loadResources]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const handleQuickVerify = async (incident) => {
    try {
      await incidentsApi.updateStatus(incident._id, {
        status: 'Verified',
        note: 'Verified from Operations Board.',
      });
      notify(`Verified incident: ${incident.title}`);
      await Promise.all([loadStats(), loadIncidents()]);
    } catch (err) {
      notify(err.message || 'Unable to verify incident', 'error');
    }
  };

  return (
    <div className="app-shell">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSosModal={() => setShowSosModal(true)}
        onOpenAuthModal={() => setShowAuthModal(true)}
        dbHealthy={dbHealthy}
      />

      <main className="main-container">
        <MetricsOverview stats={stats} loading={statsLoading} />

        {activeTab === 'incidents' ? (
          <section className="panel-section" aria-label="Incidents Triage Board">
            <div className="panel-header">
              <div>
                <h2>Live Incident Triage Board</h2>
                <p className="muted">
                  Track incoming SOS alerts, verify severity, dispatch shelter/supply units, and
                  audit response timelines.
                </p>
              </div>
            </div>

            <IncidentFilters
              filters={filters}
              zones={stats?.zones || []}
              onChange={setFilters}
              onReset={() => setFilters(DEFAULT_FILTERS)}
            />

            <IncidentList
              incidents={incidents}
              loading={incidentsLoading}
              pagination={pagination}
              isAuthenticated={isAuthenticated}
              onSelectIncident={setSelectedIncidentId}
              onQuickVerify={handleQuickVerify}
              onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
            />
          </section>
        ) : (
          <ResourcesPanel
            resources={resources}
            loading={resourcesLoading}
            onRefresh={async () => {
              await Promise.all([loadResources(), loadStats()]);
            }}
            onNotify={notify}
            onOpenAuthModal={() => setShowAuthModal(true)}
          />
        )}
      </main>

      {showSosModal && (
        <ReportSosModal
          zones={stats?.zones || []}
          onClose={() => setShowSosModal(false)}
          onCreated={async (created) => {
            notify(`SOS submitted: ${created.title}`);
            setActiveTab('incidents');
            await Promise.all([loadStats(), loadIncidents()]);
          }}
        />
      )}

      {selectedIncidentId && (
        <IncidentDetailModal
          incidentId={selectedIncidentId}
          resources={resources}
          onClose={() => setSelectedIncidentId(null)}
          onUpdated={refreshAll}
          onOpenAuthModal={() => setShowAuthModal(true)}
          onNotify={notify}
        />
      )}

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={(msg) => notify(msg)}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
