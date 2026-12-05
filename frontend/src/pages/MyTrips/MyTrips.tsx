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

            return (
              <div key={item.id} className={`boarding-pass ${isPastTrip ? 'past' : ''}`}>
                <div className="boarding-header">
                  <strong>
                    {item.trip.route.origin} → {item.trip.route.destination}
                  </strong>
                  <span className="seat-badge">Poltrona {item.seatNumber}</span>
                </div>

                <div className="boarding-details">
                  <p>
                    <strong>Status:</strong>{' '}
                    {isPastTrip ? 'Viagem Realizada' : 'Embarque Confirmado'}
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
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}