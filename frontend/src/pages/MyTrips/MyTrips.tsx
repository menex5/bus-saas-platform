import { useState, useEffect } from 'react';
import { API_URL } from '../../services/api';
import type { PurchasedTicket } from '../../types';
import './MyTrips.css';

interface MyTripsProps {
  token: string;
  onBack: () => void;
  onSessionExpired?: () => void;
}

export function MyTrips({ token, onBack, onSessionExpired }: MyTripsProps) {
  const [myTickets, setMyTickets] = useState<PurchasedTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const loadMyTickets = async () => {
      try {
        const res = await fetch(`${API_URL}/tickets/my`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.status === 401) {
          onSessionExpired?.();
          return;
        }

        if (res.ok) {
          const data: PurchasedTicket[] = await res.json();
          setMyTickets(data);
        }
      } finally {
        setLoading(false);
      }
    };

    loadMyTickets();
  }, [token]);

  const cancelTicket = async (ticket: PurchasedTicket) => {
    const formattedSeat = String(ticket.seatNumber).padStart(2, '0');
    if (
      !window.confirm(
        `Deseja realmente cancelar a passagem da poltrona ${formattedSeat} (${ticket.trip.route.origin} → ${ticket.trip.route.destination})?`
      )
    ) {
      return;
    }

    setCancellingId(ticket.id);
    setFeedback('');
    setErrorMsg('');

    try {
      const res = await fetch(`${API_URL}/tickets/${ticket.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Não foi possível cancelar a passagem.');
        return;
      }

      setMyTickets((current) => current.filter((item) => item.id !== ticket.id));
      setFeedback(data.message);
    } catch {
      setErrorMsg('Erro de conexão ao cancelar a passagem.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div>
      <div className="mytrips-header">
        <div>
          <h2>Minhas Viagens ({myTickets.length})</h2>
          <p className="subtitle">
            Consulte seus bilhetes confirmados e o histórico de embarques realizados
          </p>
        </div>
        <button type="button" className="btn-back-vitrine" onClick={onBack}>
          Voltar para Viagens
        </button>
      </div>

      {feedback && <p className="success-msg">{feedback}</p>}
      {errorMsg && <p className="error">{errorMsg}</p>}

      {loading ? (
        <p>Carregando suas passagens...</p>
      ) : myTickets.length === 0 ? (
        <div className="card">
          <p>Você ainda não possui passagens compradas.</p>
          <button type="button" className="btn-primary" onClick={onBack}>
            Explorar Viagens Disponíveis
          </button>
        </div>
      ) : (
        <div className="my-tickets-grid">
          {myTickets.map((item) => {
            const isPastTrip = new Date(item.trip.departureTime) <= new Date();
            const isBoarded = Boolean(item.checkedInAt);
            const hoursUntilDeparture =
              (new Date(item.trip.departureTime).getTime() - Date.now()) / (1000 * 60 * 60);
            const canCancel = !isBoarded && !isPastTrip && hoursUntilDeparture >= 3;

            return (
              <div key={item.id} className={`boarding-pass ${isPastTrip ? 'past' : ''}`}>
                <div className="boarding-header">
                  <strong>
                    {item.trip.route.origin} → {item.trip.route.destination}
                  </strong>
                  <span className="seat-badge">
                    Poltrona {String(item.seatNumber).padStart(2, '0')}
                  </span>
                </div>

                <div className="boarding-details">
                  <p>
                    <strong>Status:</strong>{' '}
                    {isBoarded
                      ? `Embarque Realizado (${new Date(item.checkedInAt!).toLocaleTimeString('pt-BR')})`
                      : isPastTrip
                        ? 'Viagem Encerrada'
                        : 'Embarque Confirmado'}
                  </p>
                  <p>
                    <strong>Viação:</strong> {item.trip.route.company.name}
                  </p>
                  <p>
                    <strong>Ônibus:</strong> {item.trip.bus.model} ({item.trip.bus.seatType}) • Placa{' '}
                    {item.trip.bus.plate}
                  </p>
                  <p>
                    <strong>Saída:</strong>{' '}
                    {new Date(item.trip.departureTime).toLocaleString('pt-BR')}
                  </p>
                  <p>
                    <strong>Previsão de Chegada:</strong>{' '}
                    {new Date(item.trip.arrivalTime).toLocaleString('pt-BR')}
                  </p>
                  <p>
                    <strong>Valor Pago:</strong> R$ {item.trip.price.toFixed(2)}
                  </p>
                </div>

                <div className="boarding-code">
                  <span>Código de Embarque</span>
                  <code>{item.qrCode}</code>
                </div>

                <div className="ticket-cancel-footer">
                  {canCancel ? (
                    <button
                      type="button"
                      className="btn-cancel-ticket"
                      disabled={cancellingId === item.id}
                      onClick={() => cancelTicket(item)}
                    >
                      {cancellingId === item.id ? 'Cancelando...' : 'Cancelar Passagem'}
                    </button>
                  ) : (
                    <span className="cancel-locked-info">
                      {isBoarded
                        ? 'Passagem já utilizada no embarque'
                        : isPastTrip
                          ? 'Viagem encerrada'
                          : 'Cancelamento indisponível (menos de 3h para a saída)'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}