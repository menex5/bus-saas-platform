import { useState, useEffect, type FormEvent } from 'react';
import { API_URL } from '../../services/api';
import type { Trip } from '../../types';
import { CitySelector } from '../../components/CitySelector/CitySelector';
import './ClientView.css';

interface ClientViewProps {
  token: string | null;
  onRequireAuth: () => void;
  onOpenMyTrips?: () => void;
  onSessionExpired?: () => void;
}

interface SearchFilters {
  origin: string;
  destination: string;
  date: string;
}

export function ClientView({
  token,
  onRequireAuth,
  onOpenMyTrips,
  onSessionExpired,
}: ClientViewProps) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [ticket, setTicket] = useState<any | null>(null);
  const [msg, setMsg] = useState('');

  const [originInput, setOriginInput] = useState('');
  const [destinationInput, setDestinationInput] = useState('');
  const [dateInput, setDateInput] = useState('');

  const [appliedSearch, setAppliedSearch] = useState<SearchFilters>({
    origin: '',
    destination: '',
    date: '',
  });

  const loadTrips = async () => {
    const res = await fetch(`${API_URL}/trips`);
    const data: Trip[] = await res.json();
    setTrips(data);
    if (selectedTrip) {
      const updated = data.find((t) => t.id === selectedTrip.id);
      if (updated) setSelectedTrip(updated);
    }
  };

  useEffect(() => {
    loadTrips();
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setAppliedSearch({
      origin: originInput,
      destination: destinationInput,
      date: dateInput,
    });
    setSelectedTrip(null);
  };

  const clearFilters = () => {
    setOriginInput('');
    setDestinationInput('');
    setDateInput('');
    setAppliedSearch({ origin: '', destination: '', date: '' });
    setSelectedTrip(null);
  };

  const filteredTrips = trips.filter((trip) => {
    const matchesOrigin = !appliedSearch.origin || trip.route.origin === appliedSearch.origin;
    const matchesDestination =
      !appliedSearch.destination || trip.route.destination === appliedSearch.destination;

    let matchesDate = true;
    if (appliedSearch.date) {
      const d = new Date(trip.departureTime);
      const localTripDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      matchesDate = localTripDate === appliedSearch.date;
    }

    return matchesOrigin && matchesDestination && matchesDate;
  });

  const hasActiveFilters = Boolean(
    appliedSearch.origin || appliedSearch.destination || appliedSearch.date
  );

  const buyTicket = async () => {
    if (!selectedTrip || !selectedSeat) return;

    if (!token) {
      onRequireAuth();
      return;
    }

    setMsg('');

    const res = await fetch(`${API_URL}/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tripId: selectedTrip.id,
        seatNumber: selectedSeat,
      }),
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error);
      return;
    }

    setTicket(data);
    setSelectedSeat(null);
    loadTrips();
  };

  return (
    <div>
      <form onSubmit={handleSearch} className="card search-box">
        <h3>Para onde você quer viajar?</h3>
        <div className="search-grid">
          <CitySelector label="Saída (Origem)" value={originInput} onChange={setOriginInput} />

          <CitySelector
            label="Chegada (Destino)"
            value={destinationInput}
            onChange={setDestinationInput}
          />

          <div className="date-field">
            <label>Dia da Viagem</label>
            <input type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)} />
          </div>

          <div>
            <button type="submit" className="btn-search">
              Pesquisar
            </button>
          </div>
        </div>

        <div className="search-actions">
          <span>
            Exibindo <strong>{filteredTrips.length}</strong> de {trips.length} viagens disponíveis
          </span>
          {hasActiveFilters && (
            <button type="button" className="btn-clear-filter" onClick={clearFilters}>
              Limpar Filtros
            </button>
          )}
        </div>
      </form>

      <h2>Viagens Disponíveis</h2>
      <p className="subtitle">
        {token
          ? 'Selecione uma viagem e escolha seu assento para emitir a passagem.'
          : 'Explore as rotas e analise os assentos livres. Faça login ou cadastre-se para comprar.'}
      </p>

      {filteredTrips.length === 0 ? (
        <div className="card">
          <p>Nenhuma viagem encontrada para a pesquisa informada.</p>
          <button type="button" className="btn-clear-filter" onClick={clearFilters}>
            Mostrar todas as viagens
          </button>
        </div>
      ) : (
        <div className="trips-grid">
          {filteredTrips.map((trip) => (
            <div key={trip.id} className="card">
              <h3>
                {trip.route.origin} → {trip.route.destination}
              </h3>
              <p className="muted">
                {trip.route.company.name} • {trip.bus.model} ({trip.bus.seatType})
              </p>
              <p>
                <strong>Saída:</strong> {new Date(trip.departureTime).toLocaleString('pt-BR')}
              </p>
              <p className="price">R$ {trip.price.toFixed(2)}</p>
              <button
                className="btn-primary"
                onClick={() => {
                  setSelectedTrip(trip);
                  setTicket(null);
                  setSelectedSeat(null);
                }}
              >
                {token ? 'Escolher Assento' : 'Analisar Assentos'} (
                {trip.bus.totalSeats - trip.tickets.length} livres)
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedTrip && (
        <div className="card">
          <h3>
            Mapa de Assentos — {selectedTrip.route.origin} → {selectedTrip.route.destination}
          </h3>

          {new Date(selectedTrip.departureTime) <= new Date() ? (
            <div>
              <p className="error">
                O horário desta viagem já passou e a venda de passagens foi encerrada.
              </p>
              <button
                type="button"
                className="btn-clear-filter"
                onClick={() => {
                  setSelectedTrip(null);
                  loadTrips();
                }}
              >
                Atualizar lista de viagens
              </button>
            </div>
          ) : (
            <>
              <div className="seats-grid">
                {Array.from({ length: selectedTrip.bus.totalSeats }, (_, i) => i + 1).map((seat) => {
                  const occupied = selectedTrip.tickets.some((t) => t.seatNumber === seat);
                  const isSelected = selectedSeat === seat;
                  return (
                    <button
                      key={seat}
                      disabled={occupied}
                      className={`seat ${occupied ? 'occupied' : ''} ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedSeat(seat)}
                    >
                      {seat}
                    </button>
                  );
                })}
              </div>

              {msg && <p className="error">{msg}</p>}

              {selectedSeat && (
                <button className="btn-primary" onClick={buyTicket}>
                  {token
                    ? `Confirmar Compra — Assento ${selectedSeat} (R$ ${selectedTrip.price.toFixed(2)})`
                    : `Entrar ou Cadastrar-se para Comprar — Assento ${selectedSeat} (R$ ${selectedTrip.price.toFixed(2)})`}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {ticket && (
        <div className="card ticket-confirm">
          <h3>Passagem Emitida com Sucesso!</h3>
          <p>
            <strong>Assento:</strong> {ticket.seatNumber}
          </p>
          <p>
            <strong>Código QR de Embarque:</strong> <code>{ticket.qrCode}</code>
          </p>
          {onOpenMyTrips && (
            <button type="button" className="btn-primary" onClick={onOpenMyTrips}>
              Ir para Minhas Viagens
            </button>
          )}
        </div>
      )}
    </div>
  );
}