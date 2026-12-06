import { useState, useEffect, useMemo, type FormEvent } from 'react';
import { API_URL } from '../../services/api';
import type { Trip, PurchasedTicket } from '../../types';
import { CitySelector } from '../../components/CitySelector/CitySelector';
import { BusSeatMap } from '../../components/BusSeatMap/BusSeatMap';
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

interface PassengerFormItem {
  name: string;
  cpf: string;
}

type ShiftFilter = '' | 'madrugada' | 'manha' | 'tarde' | 'noite';
type SortOption = 'departure-asc' | 'price-asc' | 'price-desc' | 'seats-desc';

const MAX_SEATS_PER_ORDER = 4;

function formatCPFMask(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function getDepartureShift(isoDate: string): { key: Exclude<ShiftFilter, ''>; label: string } {
  const hour = new Date(isoDate).getHours();
  if (hour < 6) return { key: 'madrugada', label: 'Madrugada' };
  if (hour < 12) return { key: 'manha', label: 'Manhã' };
  if (hour < 18) return { key: 'tarde', label: 'Tarde' };
  return { key: 'noite', label: 'Noite' };
}

export function ClientView({
  token,
  onRequireAuth,
  onOpenMyTrips,
  onSessionExpired,
}: ClientViewProps) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<number[]>([]);
  const [passengerForms, setPassengerForms] = useState<Record<number, PassengerFormItem>>({});
  const [issuedTickets, setIssuedTickets] = useState<PurchasedTicket[]>([]);
  const [msg, setMsg] = useState('');
  const [buying, setBuying] = useState(false);
  const [acceptPreferentialTerms, setAcceptPreferentialTerms] = useState(false);

  const [myProfile, setMyProfile] = useState<{ name: string; cpf: string } | null>(null);

  // Filtros principais (submetidos no botão Pesquisar)
  const [originInput, setOriginInput] = useState('');
  const [destinationInput, setDestinationInput] = useState('');
  const [dateInput, setDateInput] = useState('');

  const [appliedSearch, setAppliedSearch] = useState<SearchFilters>({
    origin: '',
    destination: '',
    date: '',
  });

  // Filtros avançados instantâneos (categoria, turno, preço máximo e ordenação)
  const [seatTypeFilter, setSeatTypeFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState<ShiftFilter>('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('departure-asc');

  // Define as poltronas preferenciais da 1ª fileira conforme a categoria do ônibus
  const isSelectedTripLeito = Boolean(
    selectedTrip &&
      selectedTrip.bus.seatType.toLowerCase().includes('leito') &&
      !selectedTrip.bus.seatType.toLowerCase().includes('semi')
  );
  const preferentialSeatNumbers = isSelectedTripLeito ? [1, 2, 3] : [1, 2, 3, 4];
  const hasPreferentialSeatSelected = selectedSeats.some((s) =>
    preferentialSeatNumbers.includes(s)
  );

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

  // Carrega dados do titular logado para agilizar o preenchimento da primeira poltrona
  useEffect(() => {
    if (!token) {
      setMyProfile(null);
      return;
    }

    fetch(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.name && data?.cpf) {
          setMyProfile({ name: data.name, cpf: formatCPFMask(data.cpf) });
        }
      })
      .catch(() => {});
  }, [token]);

  const handleToggleSeat = (seatNumber: number) => {
    setMsg('');

    if (selectedSeats.includes(seatNumber)) {
      const remainingSeats = selectedSeats.filter((s) => s !== seatNumber);
      setSelectedSeats(remainingSeats);
      setPassengerForms((prev) => {
        const copy = { ...prev };
        delete copy[seatNumber];
        return copy;
      });

      if (!remainingSeats.some((s) => preferentialSeatNumbers.includes(s))) {
        setAcceptPreferentialTerms(false);
      }
      return;
    }

    if (selectedSeats.length >= MAX_SEATS_PER_ORDER) {
      setMsg(`Você pode selecionar no máximo ${MAX_SEATS_PER_ORDER} poltronas por compra.`);
      return;
    }

    const updatedSeats = [...selectedSeats, seatNumber].sort((a, b) => a - b);
    setSelectedSeats(updatedSeats);

    const isFirstSeat = selectedSeats.length === 0;
    setPassengerForms((prev) => ({
      ...prev,
      [seatNumber]:
        isFirstSeat && myProfile
          ? { name: myProfile.name, cpf: myProfile.cpf }
          : { name: '', cpf: '' },
    }));
  };

  const updatePassengerField = (seatNumber: number, field: 'name' | 'cpf', value: string) => {
    setPassengerForms((prev) => ({
      ...prev,
      [seatNumber]: {
        ...(prev[seatNumber] || { name: '', cpf: '' }),
        [field]: field === 'cpf' ? formatCPFMask(value) : value,
      },
    }));
  };

  const fillWithMyData = (seatNumber: number) => {
    if (!myProfile) return;
    setPassengerForms((prev) => ({
      ...prev,
      [seatNumber]: { name: myProfile.name, cpf: myProfile.cpf },
    }));
  };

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
    setSeatTypeFilter('');
    setShiftFilter('');
    setMaxPriceInput('');
    setSortBy('departure-asc');
    setSelectedTrip(null);
  };

  const filteredTrips = useMemo(() => {
    const maxPriceNum = Number(maxPriceInput);

    const list = trips.filter((trip) => {
      const matchesOrigin = !appliedSearch.origin || trip.route.origin === appliedSearch.origin;
      const matchesDestination =
        !appliedSearch.destination || trip.route.destination === appliedSearch.destination;

      let matchesDate = true;
      if (appliedSearch.date) {
        const d = new Date(trip.departureTime);
        const localTripDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          '0'
        )}-${String(d.getDate()).padStart(2, '0')}`;
        matchesDate = localTripDate === appliedSearch.date;
      }

      const matchesSeatType = !seatTypeFilter || trip.bus.seatType === seatTypeFilter;
      const matchesShift =
        !shiftFilter || getDepartureShift(trip.departureTime).key === shiftFilter;
      const matchesPrice = !maxPriceInput || maxPriceNum <= 0 || trip.price <= maxPriceNum;

      return (
        matchesOrigin &&
        matchesDestination &&
        matchesDate &&
        matchesSeatType &&
        matchesShift &&
        matchesPrice
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'seats-desc') {
        const freeA = a.bus.totalSeats - a.tickets.length;
        const freeB = b.bus.totalSeats - b.tickets.length;
        return freeB - freeA;
      }
      return new Date(a.departureTime).getTime() - new Date(b.departureTime).getTime();
    });
  }, [trips, appliedSearch, seatTypeFilter, shiftFilter, maxPriceInput, sortBy]);

  const hasActiveFilters = Boolean(
    appliedSearch.origin ||
      appliedSearch.destination ||
      appliedSearch.date ||
      seatTypeFilter ||
      shiftFilter ||
      maxPriceInput ||
      sortBy !== 'departure-asc'
  );

  const buyTickets = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTrip || selectedSeats.length === 0) return;

    if (!token) {
      onRequireAuth();
      return;
    }

    if (hasPreferentialSeatSelected && !acceptPreferentialTerms) {
      setMsg('Confirme a ciência das regras de uso do assento preferencial antes de concluir.');
      return;
    }

    setMsg('');
    setBuying(true);

    const passengersPayload = selectedSeats.map((seat) => ({
      seatNumber: seat,
      passengerName: passengerForms[seat]?.name || '',
      passengerCpf: passengerForms[seat]?.cpf || '',
    }));

    try {
      const res = await fetch(`${API_URL}/tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tripId: selectedTrip.id,
          passengers: passengersPayload,
        }),
      });

      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || 'Não foi possível concluir a compra.');
        return;
      }

      setIssuedTickets(data.tickets || []);
      setSelectedSeats([]);
      setPassengerForms({});
      setAcceptPreferentialTerms(false);
      loadTrips();
    } catch {
      setMsg('Erro de conexão ao emitir passagens.');
    } finally {
      setBuying(false);
    }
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

        {/* Barra de Refinamento Avançado Instantâneo */}
        <div className="advanced-filters-grid">
          <div>
            <label>Categoria do Ônibus</label>
            <select value={seatTypeFilter} onChange={(e) => setSeatTypeFilter(e.target.value)}>
              <option value="">Todas as categorias</option>
              <option value="Convencional">Convencional</option>
              <option value="Executivo">Executivo</option>
              <option value="Semi-Leito">Semi-Leito</option>
              <option value="Leito Cama">Leito Cama</option>
            </select>
          </div>

          <div>
            <label>Turno de Embarque</label>
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value as ShiftFilter)}
            >
              <option value="">Qualquer horário</option>
              <option value="madrugada">Madrugada (00h – 05h59)</option>
              <option value="manha">Manhã (06h – 11h59)</option>
              <option value="tarde">Tarde (12h – 17h59)</option>
              <option value="noite">Noite (18h – 23h59)</option>
            </select>
          </div>

          <div>
            <label>Preço Máximo (R$)</label>
            <input
              type="number"
              min={1}
              step="10"
              placeholder="Ex: 200"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
            />
          </div>

          <div>
            <label>Ordenar por</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortOption)}>
              <option value="departure-asc">Próximas saídas</option>
              <option value="price-asc">Menor preço</option>
              <option value="price-desc">Maior preço</option>
              <option value="seats-desc">Mais assentos livres</option>
            </select>
          </div>
        </div>

        <div className="search-actions">
          <span>
            Exibindo <strong>{filteredTrips.length}</strong> de {trips.length} viagens disponíveis
          </span>
          {hasActiveFilters && (
            <button type="button" className="btn-clear-filter" onClick={clearFilters}>
              Limpar Todos os Filtros
            </button>
          )}
        </div>
      </form>

      <h2>Viagens Disponíveis</h2>
      <p className="subtitle">
        {token
          ? 'Selecione uma viagem, escolha até 4 poltronas e identifique os passageiros.'
          : 'Explore as rotas e analise os assentos livres. Faça login ou cadastre-se para comprar.'}
      </p>

      {filteredTrips.length === 0 ? (
        <div className="card">
          <p>Nenhuma viagem encontrada para os filtros selecionados.</p>
          <button type="button" className="btn-clear-filter" onClick={clearFilters}>
            Mostrar todas as viagens
          </button>
        </div>
      ) : (
        <div className="trips-grid">
          {filteredTrips.map((trip) => {
            const shift = getDepartureShift(trip.departureTime);
            const isLeito =
              trip.bus.seatType.toLowerCase().includes('leito') &&
              !trip.bus.seatType.toLowerCase().includes('semi');

            return (
              <div key={trip.id} className="card">
                <div className="trip-card-badges">
                  <span className={`category-badge ${isLeito ? 'leito' : ''}`}>
                    {trip.bus.seatType}
                  </span>
                  <span className="shift-badge">{shift.label}</span>
                </div>

                <h3>
                  {trip.route.origin} → {trip.route.destination}
                </h3>
                <p className="muted">
                  {trip.route.company.name} • {trip.bus.model}
                </p>
                <p>
                  <strong>Saída:</strong> {new Date(trip.departureTime).toLocaleString('pt-BR')}
                </p>
                <p className="price">R$ {trip.price.toFixed(2)}</p>
                <button
                  className="btn-primary"
                  onClick={() => {
                    setSelectedTrip(trip);
                    setIssuedTickets([]);
                    setSelectedSeats([]);
                    setPassengerForms({});
                    setAcceptPreferentialTerms(false);
                    setMsg('');
                  }}
                >
                  {token ? 'Escolher Assentos' : 'Analisar Assentos'} (
                  {trip.bus.totalSeats - trip.tickets.length} livres)
                </button>
              </div>
            );
          })}
        </div>
      )}

      {selectedTrip && (
        <div className="card">
          <h3>
            Mapa de Assentos — {selectedTrip.route.origin} → {selectedTrip.route.destination}
          </h3>
          <p className="muted">
            {selectedTrip.route.company.name} • {selectedTrip.bus.model} ({selectedTrip.bus.seatType})
          </p>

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
              <BusSeatMap
                totalSeats={selectedTrip.bus.totalSeats}
                occupiedSeats={selectedTrip.tickets.map((t) => t.seatNumber)}
                selectedSeats={selectedSeats}
                onToggleSeat={handleToggleSeat}
                seatType={selectedTrip.bus.seatType}
                maxSelection={MAX_SEATS_PER_ORDER}
                preferentialSeats={preferentialSeatNumbers}
              />

              {msg && <p className="error">{msg}</p>}

              {selectedSeats.length > 0 && (
                <form onSubmit={buyTickets} className="nominal-passengers-box">
                  <h4>Identificação dos Passageiros (Obrigatório para Embarque)</h4>

                  {token ? (
                    <div className="nominal-list">
                      {selectedSeats.map((seat) => (
                        <div key={seat} className="nominal-seat-card">
                          <div className="nominal-seat-header">
                            <div className="nominal-seat-title">
                              <strong>Poltrona #{String(seat).padStart(2, '0')}</strong>
                              {preferentialSeatNumbers.includes(seat) && (
                                <span className="preferential-pill">Assento Preferencial</span>
                              )}
                            </div>
                            {myProfile && (
                              <button
                                type="button"
                                className="btn-fill-self"
                                onClick={() => fillWithMyData(seat)}
                              >
                                Preencher com meus dados
                              </button>
                            )}
                          </div>

                          <div className="nominal-fields">
                            <div>
                              <label>Nome Completo do Passageiro</label>
                              <input
                                required
                                placeholder="Ex: Maria Oliveira Silva"
                                value={passengerForms[seat]?.name || ''}
                                onChange={(e) =>
                                  updatePassengerField(seat, 'name', e.target.value)
                                }
                              />
                            </div>
                            <div>
                              <label>CPF do Passageiro</label>
                              <input
                                required
                                placeholder="000.000.000-00"
                                value={passengerForms[seat]?.cpf || ''}
                                onChange={(e) =>
                                  updatePassengerField(seat, 'cpf', e.target.value)
                                }
                              />
                            </div>
                          </div>
                        </div>
                      ))}

                      {hasPreferentialSeatSelected && (
                        <label className="preferential-consent-box">
                          <input
                            type="checkbox"
                            checked={acceptPreferentialTerms}
                            onChange={(e) => setAcceptPreferentialTerms(e.target.checked)}
                          />
                          <span>
                            Declaro estar ciente de que a poltrona preferencial (1ª fileira) é
                            destinada prioritariamente a idosos, gestantes, lactantes e pessoas com
                            deficiência ou mobilidade reduzida.
                          </span>
                        </label>
                      )}

                      <button type="submit" className="btn-primary" disabled={buying}>
                        {buying
                          ? 'Emitindo passagens...'
                          : `Confirmar Compra (${selectedSeats.length} ${
                              selectedSeats.length === 1 ? 'passagem' : 'passagens'
                            }) — Total R$ ${(selectedSeats.length * selectedTrip.price).toFixed(2)}`}
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="btn-primary" onClick={onRequireAuth}>
                      Entrar ou Cadastrar-se para Comprar ({selectedSeats.length}{' '}
                      {selectedSeats.length === 1 ? 'poltrona' : 'poltronas'} — Total R${' '}
                      {(selectedSeats.length * selectedTrip.price).toFixed(2)})
                    </button>
                  )}
                </form>
              )}
            </>
          )}
        </div>
      )}

      {issuedTickets.length > 0 && (
        <div className="card ticket-confirm">
          <h3>
            {issuedTickets.length === 1
              ? 'Passagem Emitida com Sucesso!'
              : `${issuedTickets.length} Passagens Emitidas com Sucesso!`}
          </h3>

          <div className="issued-tickets-list">
            {issuedTickets.map((t) => (
              <div key={t.id} className="issued-ticket-item">
                <p>
                  <strong>Poltrona #{String(t.seatNumber).padStart(2, '0')}</strong> —{' '}
                  {t.passengerName}
                </p>
                <p>
                  <strong>Código QR:</strong> <code>{t.qrCode}</code>
                </p>
              </div>
            ))}
          </div>

          {onOpenMyTrips && (
            <button type="button" className="btn-primary" onClick={onOpenMyTrips}>
              Ir para Minhas Viagens (Ver QR Codes)
            </button>
          )}
        </div>
      )}
    </div>
  );
}