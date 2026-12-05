import { useState, useEffect, type FormEvent } from 'react';
import { API_URL } from '../../services/api';
import type { User } from '../../types';
import { CitySelector } from '../../components/CitySelector/CitySelector';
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
  const [dashboardError, setDashboardError] = useState('');
  const [activeAction, setActiveAction] = useState<CompanyAction>('list-trips');
  const [feedback, setFeedback] = useState('');
  const [formError, setFormError] = useState('');

  // Estados: Novo Ônibus
  const [plate, setPlate] = useState('');
  const [model, setModel] = useState('');
  const [seatType, setSeatType] = useState('Semi-Leito');
  const [totalSeats, setTotalSeats] = useState(40);

  // Estados: Nova Rota
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [distanceKm, setDistanceKm] = useState('');

  // Estados: Nova Viagem
  const [routeId, setRouteId] = useState('');
  const [busId, setBusId] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [price, setPrice] = useState('');

  // Estados: Operadores de Check-in
  const [operators, setOperators] = useState<any[]>([]);
  const [opName, setOpName] = useState('');
  const [opEmail, setOpEmail] = useState('');
  const [opPassword, setOpPassword] = useState('');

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

      if (json.company.routes?.length && !routeId) {
        setRouteId(json.company.routes[0].id);
      }
      if (json.company.buses?.length && !busId) {
        setBusId(json.company.buses[0].id);
      }

      // Carrega a equipe de check-in da empresa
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

  // ==================== CADASTROS (POST) ====================

  const handleCreateBus = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setFormError('');

    const res = await fetch(`${API_URL}/company/${user.company!.id}/buses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ plate, model, seatType, totalSeats }),
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      setFormError(result.error);
      return;
    }

    setPlate('');
    setModel('');
    setTotalSeats(40);
    setFeedback(`Ônibus ${result.plate} cadastrado na frota com sucesso!`);
    loadDashboard();
  };

  const handleCreateRoute = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setFormError('');

    if (!origin || !destination) {
      setFormError('Selecione o estado e a cidade de origem e de destino.');
      return;
    }
    if (origin === destination) {
      setFormError('A cidade de origem e de destino não podem ser iguais.');
      return;
    }

    const res = await fetch(`${API_URL}/company/${user.company!.id}/routes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ origin, destination, distanceKm }),
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      setFormError(result.error);
      return;
    }

    setOrigin('');
    setDestination('');
    setDistanceKm('');
    setFeedback(`Rota ${result.origin} → ${result.destination} criada com sucesso!`);
    loadDashboard();
  };

  const handleCreateTrip = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setFormError('');

    const res = await fetch(`${API_URL}/company/${user.company!.id}/trips`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ routeId, busId, departureTime, arrivalTime, price }),
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      setFormError(result.error);
      return;
    }

    setDepartureTime('');
    setArrivalTime('');
    setPrice('');
    setFeedback('Nova viagem publicada! Já está disponível na vitrine do Cliente.');
    loadDashboard();
  };

  const handleCreateOperator = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setFormError('');

    const res = await fetch(`${API_URL}/company/${user.company!.id}/operators`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: opName,
        email: opEmail,
        password: opPassword,
      }),
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      setFormError(result.error);
      return;
    }

    setOpName('');
    setOpEmail('');
    setOpPassword('');
    setFeedback(`Operador "${result.name}" criado! Ele já pode fazer login com ${result.email}.`);
    loadDashboard();
  };

  // ==================== EXCLUSÕES (DELETE) ====================

  const handleDeleteTrip = async (tripId: string, routeName: string) => {
    if (!window.confirm(`Deseja realmente excluir a viagem ${routeName}?`)) return;
    setFeedback('');
    setFormError('');

    const res = await fetch(`${API_URL}/company/${user.company!.id}/trips/${tripId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      setFormError(result.error);
      return;
    }

    setFeedback(result.message);
    loadDashboard();
  };

  const handleDeleteBus = async (busId: string, plateName: string) => {
    if (!window.confirm(`Deseja realmente remover o ônibus ${plateName} da frota?`)) return;
    setFeedback('');
    setFormError('');

    const res = await fetch(`${API_URL}/company/${user.company!.id}/buses/${busId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      setFormError(result.error);
      return;
    }

    setFeedback(result.message);
    loadDashboard();
  };

  const handleDeleteRoute = async (routeIdToDelete: string, label: string) => {
    if (!window.confirm(`Deseja realmente excluir a rota ${label}?`)) return;
    setFeedback('');
    setFormError('');

    const res = await fetch(`${API_URL}/company/${user.company!.id}/routes/${routeIdToDelete}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      setFormError(result.error);
      return;
    }

    setFeedback(result.message);
    loadDashboard();
  };

  const handleDeleteOperator = async (operatorId: string, operatorName: string) => {
    if (!window.confirm(`Remover o acesso de check-in de ${operatorName}?`)) return;
    setFeedback('');
    setFormError('');

    const res = await fetch(`${API_URL}/company/${user.company!.id}/operators/${operatorId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      setFormError(result.error);
      return;
    }

    setFeedback(result.message);
    loadDashboard();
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

      {/* Menu de Botões Separando Todas as Ações */}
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

      {/* ==================== AÇÃO 1: LISTAR E EXCLUIR VIAGENS ==================== */}
      {activeAction === 'list-trips' && (
        <div className="card">
          <h3>Viagens Agendadas e Histórico ({allTrips.length})</h3>
          {allTrips.length === 0 ? (
            <p className="muted">Nenhuma viagem cadastrada no momento.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Trajeto</th>
                  <th>Ônibus</th>
                  <th>Saída</th>
                  <th>Preço</th>
                  <th>Ocupação</th>
                  <th>Status</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {allTrips.map((trip: any) => {
                  const isPast = new Date(trip.departureTime) <= new Date();

                  return (
                    <tr key={trip.id}>
                      <td>{trip.routeName}</td>
                      <td>{trip.bus?.plate}</td>
                      <td>{new Date(trip.departureTime).toLocaleString('pt-BR')}</td>
                      <td>R$ {trip.price.toFixed(2)}</td>
                      <td>
                        {trip.tickets.length} / {trip.bus?.totalSeats}
                      </td>
                      <td>
                        <span className={`trip-status ${isPast ? 'finished' : 'upcoming'}`}>
                          {isPast ? 'Encerrada' : 'Agendada'}
                        </span>
                      </td>
                      <td>
                        {isPast ? (
                          <span className="locked-label">Somente leitura</span>
                        ) : (
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDeleteTrip(trip.id, trip.routeName)}
                          >
                            Excluir
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ==================== AÇÃO 2: LISTAR E EXCLUIR ÔNIBUS ==================== */}
      {activeAction === 'list-buses' && (
        <div className="card">
          <h3>Frota Cadastrada ({data.company.buses.length})</h3>
          {data.company.buses.length === 0 ? (
            <p className="muted">Nenhum ônibus cadastrado na frota.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Placa</th>
                  <th>Modelo</th>
                  <th>Categoria</th>
                  <th>Assentos</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {data.company.buses.map((bus: any) => (
                  <tr key={bus.id}>
                    <td>
                      <strong>{bus.plate}</strong>
                    </td>
                    <td>{bus.model}</td>
                    <td>{bus.seatType}</td>
                    <td>{bus.totalSeats} lugares</td>
                    <td>
                      <button
                        type="button"
                        className="btn-delete"
                        onClick={() => handleDeleteBus(bus.id, bus.plate)}
                      >
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ==================== AÇÃO 3: LISTAR E EXCLUIR ROTAS ==================== */}
      {activeAction === 'list-routes' && (
        <div className="card">
          <h3>Rotas Ativas ({data.company.routes.length})</h3>
          {data.company.routes.length === 0 ? (
            <p className="muted">Nenhuma rota cadastrada.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Origem</th>
                  <th>Destino</th>
                  <th>Distância</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {data.company.routes.map((route: any) => (
                  <tr key={route.id}>
                    <td>{route.origin}</td>
                    <td>{route.destination}</td>
                    <td>{route.distanceKm} km</td>
                    <td>
                      <button
                        type="button"
                        className="btn-delete"
                        onClick={() =>
                          handleDeleteRoute(route.id, `${route.origin} → ${route.destination}`)
                        }
                      >
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ==================== AÇÃO 4: CADASTRAR ÔNIBUS ==================== */}
      {activeAction === 'create-bus' && (
        <div className="card">
          <h3>Cadastrar Novo Ônibus</h3>
          <form onSubmit={handleCreateBus} className="form-grid">
            <div>
              <label>Placa do Veículo</label>
              <input
                placeholder="Ex: XYZ-9K88"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                required
              />
            </div>
            <div>
              <label>Modelo</label>
              <input
                placeholder="Ex: Volvo Marcopolo G8"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                required
              />
            </div>
            <div>
              <label>Categoria de Assento</label>
              <select value={seatType} onChange={(e) => setSeatType(e.target.value)}>
                <option value="Convencional">Convencional</option>
                <option value="Executivo">Executivo</option>
                <option value="Semi-Leito">Semi-Leito</option>
                <option value="Leito Cama">Leito Cama</option>
              </select>
            </div>
            <div>
              <label>Total de Assentos</label>
              <input
                type="number"
                min={10}
                max={64}
                value={totalSeats}
                onChange={(e) => setTotalSeats(Number(e.target.value))}
                required
              />
            </div>
            <div className="form-full">
              <button type="submit" className="btn-primary">
                Salvar Ônibus na Frota
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== AÇÃO 5: CADASTRAR ROTA ==================== */}
      {activeAction === 'create-route' && (
        <div className="card">
          <h3>Cadastrar Nova Rota</h3>
          <form onSubmit={handleCreateRoute} className="form-grid">
            <CitySelector
              label="Origem (Estado e Cidade)"
              value={origin}
              onChange={setOrigin}
              required
            />

            <CitySelector
              label="Destino (Estado e Cidade)"
              value={destination}
              onChange={setDestination}
              required
            />

            <div>
              <label>Distância (km)</label>
              <input
                type="number"
                min={1}
                placeholder="Ex: 360"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                required
              />
            </div>

            <div className="form-full">
              <button type="submit" className="btn-primary">
                Salvar Nova Rota
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== AÇÃO 6: AGENDAR VIAGEM ==================== */}
      {activeAction === 'create-trip' && (
        <div className="card">
          <h3>Agendar Nova Viagem</h3>
          <form onSubmit={handleCreateTrip} className="form-grid">
            <div>
              <label>Rota</label>
              <select value={routeId} onChange={(e) => setRouteId(e.target.value)} required>
                <option value="" disabled>
                  Selecione uma rota
                </option>
                {data.company.routes.map((r: any) => (
                  <option key={r.id} value={r.id}>
                    {r.origin} → {r.destination} ({r.distanceKm} km)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Ônibus Escalado</label>
              <select value={busId} onChange={(e) => setBusId(e.target.value)} required>
                <option value="" disabled>
                  Selecione um ônibus
                </option>
                {data.company.buses.map((b: any) => (
                  <option key={b.id} value={b.id}>
                    {b.plate} — {b.model} ({b.seatType})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Data e Hora de Saída</label>
              <input
                type="datetime-local"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                required
              />
            </div>
            <div>
              <label>Previsão de Chegada</label>
              <input
                type="datetime-local"
                value={arrivalTime}
                onChange={(e) => setArrivalTime(e.target.value)}
                required
              />
            </div>
            <div>
              <label>Valor da Passagem (R$)</label>
              <input
                type="number"
                step="0.01"
                min={1}
                placeholder="Ex: 145.00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
            <div className="form-full">
              <button type="submit" className="btn-primary">
                Publicar Viagem para Venda
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== AÇÃO 7: EQUIPE DE CHECK-IN ==================== */}
      {activeAction === 'manage-operators' && (
        <div className="operators-split">
          <div className="card">
            <h3>Novo Operador de Check-in</h3>
            <p className="muted">
              Crie um usuário exclusivo para validar passagens no embarque.
            </p>
            <form onSubmit={handleCreateOperator}>
              <label>Nome do Funcionário</label>
              <input
                placeholder="Ex: Marcos Fiscal"
                value={opName}
                onChange={(e) => setOpName(e.target.value)}
                required
              />

              <label>E-mail de Acesso</label>
              <input
                type="email"
                placeholder="embarque@suaviacao.com"
                value={opEmail}
                onChange={(e) => setOpEmail(e.target.value)}
                required
              />

              <label>Senha de Acesso (mín. 8 caracteres)</label>
              <input
                type="password"
                placeholder="••••••••"
                value={opPassword}
                onChange={(e) => setOpPassword(e.target.value)}
                required
              />

              <button type="submit" className="btn-primary">
                Criar Acesso de Check-in
              </button>
            </form>
          </div>

          <div className="card">
            <h3>Operadores Ativos ({operators.length})</h3>
            {operators.length === 0 ? (
              <p className="muted">Nenhum operador de check-in cadastrado ainda.</p>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>E-mail</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {operators.map((op) => (
                    <tr key={op.id}>
                      <td>{op.name}</td>
                      <td>{op.email}</td>
                      <td>
                        <button
                          type="button"
                          className="btn-delete"
                          onClick={() => handleDeleteOperator(op.id, op.name)}
                        >
                          Remover
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}