import { useState, useEffect, type FormEvent } from 'react';
import { API_URL } from '../../services/api';
import type { User } from '../../types';
import { formatCPF } from '../../utils/validators';
import './CheckInView.css';

interface CheckInViewProps {
  user: User;
  token: string;
  onSessionExpired?: () => void;
}

export function CheckInView({ user, token, onSessionExpired }: CheckInViewProps) {
  const [qrCode, setQrCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [validatedTicket, setValidatedTicket] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [recentCheckIns, setRecentCheckIns] = useState<any[]>([]);

  const loadRecent = async () => {
    try {
      const res = await fetch(`${API_URL}/checkin/recent`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setRecentCheckIns(await res.json());
      }
    } catch {
      // ignora falha silenciosa de rede na listagem
    }
  };

  useEffect(() => {
    loadRecent();
  }, [token]);

  const handleValidate = async (e: FormEvent) => {
    e.preventDefault();
    if (!qrCode.trim()) return;

    setLoading(true);
    setValidatedTicket(null);
    setErrorMsg('');

    try {
      const res = await fetch(`${API_URL}/checkin/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ qrCode }),
      });

      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Falha ao validar bilhete.');
        return;
      }

      setValidatedTicket(data.ticket);
      setQrCode('');
      loadRecent();
    } catch {
      setErrorMsg('Erro de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="checkin-container">
      <h2>Terminal de Embarque — {user.company?.name || 'Viação'}</h2>
      <p className="subtitle">
        Operador: <strong>{user.name}</strong> • Valide o código do bilhete antes de liberar o acesso ao ônibus
      </p>

      <div className="card checkin-scanner-card">
        <form onSubmit={handleValidate}>
          <label>Código de Embarque (QR Code)</label>
          <div className="checkin-input-row">
            <input
              className="checkin-code-input"
              placeholder="Ex: BUS-A1B2C3-S12-1735000000"
              value={qrCode}
              onChange={(e) => setQrCode(e.target.value)}
              autoFocus
              required
            />
            <button type="submit" className="btn-validate-checkin" disabled={loading}>
              {loading ? 'Validando...' : 'Validar Embarque'}
            </button>
          </div>
        </form>
      </div>

      {/* Cartão de Embarque Autorizado */}
      {validatedTicket && (
        <div className="checkin-result-valid">
          <h3>Embarque Autorizado — Poltrona {validatedTicket.seatNumber}</h3>
          <div className="checkin-passenger-grid">
            <div>
              <strong>Passageiro:</strong> {validatedTicket.user.name}
            </div>
            <div>
              <strong>CPF:</strong>{' '}
              {validatedTicket.user.cpf ? formatCPF(validatedTicket.user.cpf) : 'Não informado'}
            </div>
            <div>
              <strong>Trajeto:</strong> {validatedTicket.trip.route.origin} →{' '}
              {validatedTicket.trip.route.destination}
            </div>
            <div>
              <strong>Ônibus / Placa:</strong> {validatedTicket.trip.bus.plate}
            </div>
            <div>
              <strong>Saída:</strong>{' '}
              {new Date(validatedTicket.trip.departureTime).toLocaleString('pt-BR')}
            </div>
            <div>
              <strong>Horário do Check-in:</strong>{' '}
              {new Date(validatedTicket.checkedInAt).toLocaleTimeString('pt-BR')}
            </div>
          </div>
        </div>
      )}

      {/* Cartão de Embarque Negado */}
      {errorMsg && (
        <div className="checkin-result-error">
          <h3>Embarque Negado</h3>
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Histórico Recente de Embarques */}
      <div className="card">
        <h3>Últimos Embarques Confirmados ({recentCheckIns.length})</h3>
        {recentCheckIns.length === 0 ? (
          <p className="muted">Nenhum embarque validado recentemente.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Passageiro</th>
                <th>Poltrona</th>
                <th>Trajeto</th>
                <th>Código</th>
                <th>Check-in</th>
              </tr>
            </thead>
            <tbody>
              {recentCheckIns.map((item) => (
                <tr key={item.id}>
                  <td>{item.user.name}</td>
                  <td>
                    <strong>#{item.seatNumber}</strong>
                  </td>
                  <td>
                    {item.trip.route.origin} → {item.trip.route.destination}
                  </td>
                  <td>
                    <code>{item.qrCode}</code>
                  </td>
                  <td>
                    <span className="badge-boarded">
                      {new Date(item.checkedInAt).toLocaleTimeString('pt-BR')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}