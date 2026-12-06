import { useState, type FormEvent } from 'react';
import { API_URL } from '../../../services/api';
import { CitySelector } from '../../../components/CitySelector/CitySelector';

interface CompanyFleetAndRoutesSectionProps {
  mode: 'list-buses' | 'list-routes' | 'create-bus' | 'create-route';
  companyId: string;
  token: string;
  buses: any[];
  routes: any[];
  onRefresh: () => void;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
  onSessionExpired?: () => void;
}

export function CompanyFleetAndRoutesSection({
  mode,
  companyId,
  token,
  buses,
  routes,
  onRefresh,
  onFeedback,
  onError,
  onSessionExpired,
}: CompanyFleetAndRoutesSectionProps) {
  // Estados: Novo Ônibus
  const [plate, setPlate] = useState('');
  const [model, setModel] = useState('');
  const [seatType, setSeatType] = useState('Semi-Leito');
  const [totalSeats, setTotalSeats] = useState(40);

  // Estados: Nova Rota
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [distanceKm, setDistanceKm] = useState('');

  const handleCreateBus = async (e: FormEvent) => {
    e.preventDefault();
    onFeedback('');
    onError('');

    const res = await fetch(`${API_URL}/company/${companyId}/buses`, {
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
      onError(result.error);
      return;
    }

    setPlate('');
    setModel('');
    setTotalSeats(40);
    onFeedback(`Ônibus ${result.plate} cadastrado na frota com sucesso!`);
    onRefresh();
  };

  const handleDeleteBus = async (busId: string, plateName: string) => {
    if (!window.confirm(`Deseja realmente remover o ônibus ${plateName} da frota?`)) return;
    onFeedback('');
    onError('');

    const res = await fetch(`${API_URL}/company/${companyId}/buses/${busId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      onError(result.error);
      return;
    }

    onFeedback(result.message);
    onRefresh();
  };

  const handleCreateRoute = async (e: FormEvent) => {
    e.preventDefault();
    onFeedback('');
    onError('');

    if (!origin || !destination) {
      onError('Selecione o estado e a cidade de origem e de destino.');
      return;
    }
    if (origin === destination) {
      onError('A cidade de origem e de destino não podem ser iguais.');
      return;
    }

    const res = await fetch(`${API_URL}/company/${companyId}/routes`, {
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
      onError(result.error);
      return;
    }

    setOrigin('');
    setDestination('');
    setDistanceKm('');
    onFeedback(`Rota ${result.origin} → ${result.destination} criada com sucesso!`);
    onRefresh();
  };

  const handleDeleteRoute = async (routeIdToDelete: string, label: string) => {
    if (!window.confirm(`Deseja realmente excluir a rota ${label}?`)) return;
    onFeedback('');
    onError('');

    const res = await fetch(`${API_URL}/company/${companyId}/routes/${routeIdToDelete}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      onError(result.error);
      return;
    }

    onFeedback(result.message);
    onRefresh();
  };

  if (mode === 'list-buses') {
    return (
      <div className="card">
        <h3>Frota Cadastrada ({buses.length})</h3>
        {buses.length === 0 ? (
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
              {buses.map((bus) => (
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
    );
  }

  if (mode === 'list-routes') {
    return (
      <div className="card">
        <h3>Rotas Ativas ({routes.length})</h3>
        {routes.length === 0 ? (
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
              {routes.map((route) => (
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
    );
  }

  if (mode === 'create-bus') {
    return (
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
    );
  }

  return (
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
  );
}