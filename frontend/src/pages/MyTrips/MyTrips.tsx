import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { API_URL } from '../../services/api';
import type { PurchasedTicket } from '../../types';
import './MyTrips.css';

interface MyTripsProps {
  token: string;
  onBack: () => void;
  onSessionExpired?: () => void;
}

function formatCPF(cpf: string) {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return cpf;
  return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}

export function MyTrips({ token, onBack, onSessionExpired }: MyTripsProps) {
  const [myTickets, setMyTickets] = useState<PurchasedTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);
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

  // Dispara a janela de impressão assim que o bilhete alvo é marcado no DOM
  useEffect(() => {
    if (!printingId) return;

    const handleAfterPrint = () => setPrintingId(null);
    window.addEventListener('afterprint', handleAfterPrint);

    const timer = setTimeout(() => {
      window.print();
    }, 50);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [printingId]);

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
    <div className={printingId ? 'mytrips-printing-mode' : ''}>
      <div className="mytrips-header no-print">
        <div>
          <h2>Minhas Viagens ({myTickets.length})</h2>
          <p className="subtitle">
            Apresente o QR Code no embarque ou imprima seu comprovante individual
          </p>
        </div>
        <button type="button" className="btn-back-vitrine" onClick={onBack}>
          Voltar para Viagens
        </button>
      </div>

      {feedback && <p className="success-msg no-print">{feedback}</p>}
      {errorMsg && <p className="error no-print">{errorMsg}</p>}

      {loading ? (
        <p className="no-print">Carregando suas passagens...</p>
      ) : myTickets.length === 0 ? (
        <div className="card no-print">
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
            const isPrintingThis = printingId === item.id;

            return (
              <div
                key={item.id}
                className={`boarding-pass ${isPastTrip ? 'past' : ''} ${
                  isPrintingThis ? 'printing-target' : ''
                }`}
              >
                <div className="boarding-header">
                  <strong>
                    {item.trip.route.origin} → {item.trip.route.destination}
                  </strong>
                  <span className="seat-badge">
                    Poltrona {String(item.seatNumber).padStart(2, '0')}
                  </span>
                </div>

                <div className="boarding-details">
                  {item.passengerName && (
                    <p>
                      <strong>Passageiro:</strong> {item.passengerName}
                    </p>
                  )}
                  {item.passengerCpf && (
                    <p>
                      <strong>CPF:</strong> {formatCPF(item.passengerCpf)}
                    </p>
                  )}
                  <p>
                    <strong>Status:</strong>{' '}
                    {isBoarded
                      ? `Embarque Realizado (${new Date(item.checkedInAt!).toLocaleTimeString('pt-BR')})`
                      : isPastTrip
                        ? 'Viagem Encerrada'
                        : 'Embarque Confirmado'}
                  </p>
                  <p>
                    <strong>Viação:</strong> {item.trip.route.company.name} (CNPJ:{' '}
                    {item.trip.route.company.cnpj})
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

                {/* Área do QR Code Escaneável */}
                <div className="boarding-code">
                  <div className="qr-white-frame">
                    <QRCodeSVG
                      value={item.qrCode}
                      size={116}
                      bgColor="#ffffff"
                      fgColor="#0f172a"
                      level="M"
                    />
                  </div>
                  <span className="qr-caption">Código de Embarque</span>
                  <code>{item.qrCode}</code>
                </div>

                {/* Rodapé de Ações (oculto automaticamente na impressão) */}
                <div className="ticket-cancel-footer no-print">
                  <button
                    type="button"
                    className="btn-print-ticket"
                    onClick={() => setPrintingId(item.id)}
                  >
                    Imprimir Bilhete
                  </button>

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
                        ? 'Passagem já utilizada'
                        : isPastTrip
                          ? 'Viagem encerrada'
                          : 'Prazo de cancelamento (<3h) encerrado'}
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