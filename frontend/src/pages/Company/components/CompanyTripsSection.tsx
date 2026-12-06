import { useState, useEffect, type FormEvent } from 'react';
import { API_URL } from '../../../services/api';

interface CompanyTripsSectionProps {
  mode: 'list-trips' | 'create-trip';
  companyId: string;
  token: string;
  trips: any[];
  routes: any[];
  buses: any[];
  onRefresh: () => void;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
  onOpenManifest: (tripId: string) => void;
  onSessionExpired?: () => void;
}

export function CompanyTripsSection({
  mode,
  companyId,
  token,
  trips,
  routes,
  buses,
  onRefresh,
  onFeedback,
  onError,
  onOpenManifest,
  onSessionExpired,
}: CompanyTripsSectionProps) {
  const [routeId, setRouteId] = useState(routes[0]?.id || '');
  const [busId, setBusId] = useState(buses[0]?.id || '');
  const [departureTime, setDepartureTime] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [price, setPrice] = useState('');

  useEffect(() => {
    if (routes.length > 0 && !routeId) setRouteId(routes[0].id);
  }, [routes, routeId]);

  useEffect(() => {
    if (buses.length > 0 && !busId) setBusId(buses[0].id);
  }, [buses, busId]);

  const handleCreateTrip = async (e: FormEvent) => {
    e.preventDefault();
    onFeedback('');
    onError('');

    const res = await fetch(`${API_URL}/company/${companyId}/trips`, {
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
      onError(result.error);
      return;
    }

    setDepartureTime('');
    setArrivalTime('');
    setPrice('');
    onFeedback('Nova viagem publicada! Já está disponível na vitrine do Cliente.');
    onRefresh();
  };

  const handleDeleteTrip = async (tripId: string, routeName: string) => {
    if (!window.confirm(`Deseja realmente excluir a viagem ${routeName}?`)) return;
    onFeedback('');
    onError('');

    const res = await fetch(`${API_URL}/company/${companyId}/trips/${tripId}`, {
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

  if (mode === 'create-trip') {
    return (
      <div className="card">
        <h3>Agendar Nova Viagem</h3>
        <form onSubmit={handleCreateTrip} className="form-grid">
          <div>
            <label>Rota</label>
            <select value={routeId} onChange={(e) => setRouteId(e.target.value)} required>
              <option value="" disabled>
                Selecione uma rota
              </option>
              {routes.map((r) => (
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
              {buses.map((b) => (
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
    );
  }

  return (
    <div className="card">
      <h3>Viagens Agendadas e Histórico ({trips.length})</h3>
      {trips.length === 0 ? (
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
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {trips.map((trip) => {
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
                    <div className="trip-actions-cell">
                      <button
                        type="button"
                        className="btn-manifest"
                        onClick={() => onOpenManifest(trip.id)}
                      >
                        Manifesto ({trip.tickets.length})
                      </button>

                      {!isPast && (
                        <button
                          type="button"
                          className="btn-delete"
                          onClick={() => handleDeleteTrip(trip.id, trip.routeName)}
                        >
                          Excluir
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}