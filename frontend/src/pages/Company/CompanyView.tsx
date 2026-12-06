import { useState, useEffect } from 'react';
import { API_URL } from '../../services/api';
import type { User } from '../../types';
import { TripManifestModal } from '../../components/TripManifestModal/TripManifestModal';
import { CompanyTripsSection } from './components/CompanyTripsSection';
import { CompanyFleetAndRoutesSection } from './components/CompanyFleetAndRoutesSection';
import { CompanyOperatorsSection } from './components/CompanyOperatorsSection';
import { CompanyAnalyticsCharts } from './components/CompanyAnalyticsCharts';
import './CompanyView.css';

interface CompanyViewProps {
  user: User;
  token: string;
  onSessionExpired?: () => void;
}

type CompanyAction =
  | 'list-trips'
  | 'list-buses'
  | 'list-routes'
  | 'create-bus'
  | 'create-route'
  | 'create-trip'
  | 'manage-operators';

export function CompanyView({ user, token, onSessionExpired }: CompanyViewProps) {
  const [data, setData] = useState<any | null>(null);
  const [operators, setOperators] = useState<any[]>([]);
  const [dashboardError, setDashboardError] = useState('');
  const [activeAction, setActiveAction] = useState<CompanyAction>('list-trips');
  const [feedback, setFeedback] = useState('');
  const [formError, setFormError] = useState('');
  const [manifestTripId, setManifestTripId] = useState<string | null>(null);

  const loadDashboard = async () => {
    if (!user.company?.id) {
      setDashboardError('Nenhuma empresa vinculada a este usuário.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/company/${user.company.id}/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.company) {
        setDashboardError(json.error || 'Erro ao carregar os dados da empresa.');
        return;
      }

      setDashboardError('');
      setData(json);

      const opRes = await fetch(`${API_URL}/company/${user.company.id}/operators`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (opRes.status === 401) {
        onSessionExpired?.();
        return;
      }

      if (opRes.ok) {
        setOperators(await opRes.json());
      }
    } catch {
      setDashboardError('Não foi possível conectar ao servidor backend (porta 3333).');
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user.company?.id]);

  const switchAction = (action: CompanyAction) => {
    setActiveAction(action);
    setFeedback('');
    setFormError('');
  };

  if (dashboardError) {
    return (
      <div className="card">
        <p className="error">{dashboardError}</p>
        <p className="muted">
          Clique em <strong>Sair</strong> no canto superior direito e faça login novamente.
        </p>
      </div>
    );
  }

  if (!data || !data.company) return <p>Carregando painel da empresa...</p>;

  const allTrips = data.company.routes.flatMap((r: any) =>
    r.trips.map((t: any) => ({ ...t, routeName: `${r.origin} → ${r.destination}` }))
  );

  return (
    <div>
      <h2>Painel da Viação — {data.company.name}</h2>
      <p className="muted">
        CNPJ: {data.company.cnpj} • Status: <strong>{data.company.status}</strong> • Comissão SaaS:{' '}
        {(data.company.commissionRate * 100).toFixed(0)}%
      </p>

      {data.company.status === 'BLOCKED' && (
        <div className="blocked-banner">
          <strong>Atenção:</strong> Esta viação está suspensa (<strong>BLOCKED</strong>) pela
          administração. Suas viagens foram ocultadas da vitrine e novos agendamentos estão
          bloqueados.
        </div>
      )}

      {/* Indicadores Financeiros */}
      <div className="metrics-grid">
        <div className="card metric">
          <span>Faturamento Bruto</span>
          <strong>R$ {data.metrics.grossRevenue.toFixed(2)}</strong>
        </div>
        <div className="card metric">
          <span>Taxa da Plataforma</span>
          <strong>R$ {data.metrics.platformFee.toFixed(2)}</strong>
        </div>
        <div className="card metric highlight">
          <span>Lucro Líquido</span>
          <strong>R$ {data.metrics.netRevenue.toFixed(2)}</strong>
        </div>
        <div className="card metric">
          <span>Passagens Vendidas</span>
          <strong>{data.metrics.totalTicketsSold}</strong>
        </div>
      </div>

      {/* Gráficos Gerenciais de Receita e Ocupação */}
      <CompanyAnalyticsCharts
        routes={data.company.routes}
        trips={allTrips}
        commissionRate={data.company.commissionRate}
      />

      {/* Menu de Navegação das Abas */}
      <div className="action-menu">
        <button
          type="button"
          className={`action-btn ${activeAction === 'list-trips' ? 'active' : ''}`}
          onClick={() => switchAction('list-trips')}
        >
          Viagens Agendadas ({allTrips.length})
        </button>
        <button
          type="button"
          className={`action-btn ${activeAction === 'list-buses' ? 'active' : ''}`}
          onClick={() => switchAction('list-buses')}
        >
          Gerenciar Frota ({data.company.buses.length})
        </button>
        <button
          type="button"
          className={`action-btn ${activeAction === 'list-routes' ? 'active' : ''}`}
          onClick={() => switchAction('list-routes')}
        >
          Gerenciar Rotas ({data.company.routes.length})
        </button>
        <button
          type="button"
          className={`action-btn ${activeAction === 'manage-operators' ? 'active' : ''}`}
          onClick={() => switchAction('manage-operators')}
        >
          Equipe Check-in ({operators.length})
        </button>
        <button
          type="button"
          className={`action-btn ${activeAction === 'create-bus' ? 'active' : ''}`}
          onClick={() => switchAction('create-bus')}
        >
          + Novo Ônibus
        </button>
        <button
          type="button"
          className={`action-btn ${activeAction === 'create-route' ? 'active' : ''}`}
          onClick={() => switchAction('create-route')}
        >
          + Nova Rota
        </button>
        <button
          type="button"
          className={`action-btn ${activeAction === 'create-trip' ? 'active' : ''}`}
          onClick={() => switchAction('create-trip')}
        >
          + Agendar Viagem
        </button>
      </div>

      {feedback && <p className="success-msg">{feedback}</p>}
      {formError && <p className="error">{formError}</p>}

      {(activeAction === 'list-trips' || activeAction === 'create-trip') && (
        <CompanyTripsSection
          mode={activeAction}
          companyId={user.company!.id}
          token={token}
          trips={allTrips}
          routes={data.company.routes}
          buses={data.company.buses}
          onRefresh={loadDashboard}
          onFeedback={setFeedback}
          onError={setFormError}
          onOpenManifest={setManifestTripId}
          onSessionExpired={onSessionExpired}
        />
      )}

      {(activeAction === 'list-buses' ||
        activeAction === 'list-routes' ||
        activeAction === 'create-bus' ||
        activeAction === 'create-route') && (
        <CompanyFleetAndRoutesSection
          mode={activeAction}
          companyId={user.company!.id}
          token={token}
          buses={data.company.buses}
          routes={data.company.routes}
          onRefresh={loadDashboard}
          onFeedback={setFeedback}
          onError={setFormError}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeAction === 'manage-operators' && (
        <CompanyOperatorsSection
          companyId={user.company!.id}
          token={token}
          operators={operators}
          onRefresh={loadDashboard}
          onFeedback={setFeedback}
          onError={setFormError}
          onSessionExpired={onSessionExpired}
        />
      )}

      {manifestTripId && (
        <TripManifestModal
          tripId={manifestTripId}
          token={token}
          onClose={() => setManifestTripId(null)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}