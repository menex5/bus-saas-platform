import { useState, useEffect, useRef, type FormEvent } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { API_URL } from '../../services/api';
import type { User } from '../../types';
import './CheckInView.css';

interface CheckInViewProps {
  user?: User;
  token: string;
  onSessionExpired?: () => void;
}

function formatCPF(cpf?: string | null) {
  if (!cpf) return '';
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return cpf;
  return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}

export function CheckInView({ user, token, onSessionExpired }: CheckInViewProps) {
  const [qrCode, setQrCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const [validationResult, setValidationResult] = useState<{
    status: 'success' | 'error';
    message: string;
    ticket?: any;
  } | null>(null);

  const [recentCheckIns, setRecentCheckIns] = useState<any[]>([]);
  const scanLockRef = useRef(false);

  const loadRecentCheckIns = async () => {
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
      // Falha silenciosa na atualização secundária do histórico
    }
  };

  useEffect(() => {
    loadRecentCheckIns();
  }, [token]);

  const validateTicketCode = async (codeToValidate: string) => {
    const cleanCode = codeToValidate.trim().toUpperCase();
    if (!cleanCode) return;

    setLoading(true);
    setValidationResult(null);

    try {
      const res = await fetch(`${API_URL}/checkin/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ qrCode: cleanCode }),
      });

      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }

      const data = await res.json();

      if (!res.ok) {
        setValidationResult({
          status: 'error',
          message: data.error || 'Falha ao validar bilhete.',
        });
        return;
      }

      setValidationResult({
        status: 'success',
        message: data.message,
        ticket: data.ticket,
      });
      setQrCode('');
      loadRecentCheckIns();
    } catch {
      setValidationResult({
        status: 'error',
        message: 'Erro de conexão com o servidor de embarque.',
      });
    } finally {
      setLoading(false);
    }
  };

  // Controla o ciclo de vida da câmera quando o leitor é aberto ou fechado
  useEffect(() => {
    if (!scannerOpen) return;

    scanLockRef.current = false;
    setCameraError('');
    const html5QrCode = new Html5Qrcode('qr-reader-viewport');

    html5QrCode
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          if (scanLockRef.current) return;
          scanLockRef.current = true;

          setQrCode(decodedText);
          setScannerOpen(false);
          validateTicketCode(decodedText);
        },
        () => {
          // Ignora frames em que nenhum QR Code ainda entrou no enquadramento
        }
      )
      .catch(() => {
        setCameraError(
          'Não foi possível acessar a câmera. Verifique a permissão do navegador ou digite o código manualmente.'
        );
        setScannerOpen(false);
      });

    return () => {
      if (html5QrCode.isScanning) {
        html5QrCode
          .stop()
          .then(() => html5QrCode.clear())
          .catch(() => {});
      }
    };
  }, [scannerOpen]);

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    validateTicketCode(qrCode);
  };

  return (
    <div className="checkin-container">
      <div className="checkin-header">
        <h2>Terminal de Embarque (Check-in)</h2>
        <p className="muted">
          {user?.company?.name ? `Viação: ${user.company.name} • ` : ''}
          Leia o QR Code com a câmera ou digite o código impresso no bilhete do passageiro
        </p>
      </div>

      {/* Painel de Leitura por Câmera + Entrada Manual */}
      <div className="card checkin-scanner-card">
        <div className="scanner-toggle-row">
          <button
            type="button"
            className={`btn-camera-toggle ${scannerOpen ? 'active' : ''}`}
            onClick={() => {
              setValidationResult(null);
              setScannerOpen((prev) => !prev);
            }}
          >
            {scannerOpen ? 'Fechar Câmera' : 'Ler QR Code pela Câmera'}
          </button>
        </div>

        {cameraError && <p className="error">{cameraError}</p>}

        {scannerOpen && (
          <div className="camera-box">
            <div id="qr-reader-viewport" />
            <p className="camera-hint">
              Aponte o QR Code da passagem para o quadrado central
            </p>
          </div>
        )}

        <form onSubmit={handleManualSubmit} className="checkin-form">
          <label>Código de Embarque (Leitura ou Digitação Manual)</label>
          <div className="checkin-input-group">
            <input
              placeholder="Ex: BUS-A1B2C3-S04-173345..."
              value={qrCode}
              onChange={(e) => setQrCode(e.target.value)}
              disabled={loading}
            />
            <button type="submit" className="btn-primary" disabled={loading || !qrCode.trim()}>
              {loading ? 'Validando...' : 'Validar Embarque'}
            </button>
          </div>
        </form>

        {/* Cartão de Resposta Visual (Verde = Liberado / Vermelho = Negado) */}
        {validationResult && (
          <div className={`validation-banner ${validationResult.status}`}>
            <strong>
              {validationResult.status === 'success'
                ? '✓ EMBARQUE AUTORIZADO'
                : '✕ EMBARQUE NEGADO'}
            </strong>
            <p>{validationResult.message}</p>

            {validationResult.ticket && (
              <div className="validated-ticket-info">
                <span>
                  <strong>Passageiro:</strong>{' '}
                  {validationResult.ticket.passengerName || validationResult.ticket.user.name}
                </span>
                {(validationResult.ticket.passengerCpf ||
                  validationResult.ticket.user.cpf) && (
                  <span>
                    <strong>CPF:</strong>{' '}
                    {formatCPF(
                      validationResult.ticket.passengerCpf ||
                        validationResult.ticket.user.cpf
                    )}
                  </span>
                )}
                <span>
                  <strong>Poltrona:</strong>{' '}
                  {String(validationResult.ticket.seatNumber).padStart(2, '0')}
                </span>
                <span>
                  <strong>Trajeto:</strong> {validationResult.ticket.trip.route.origin} →{' '}
                  {validationResult.ticket.trip.route.destination}
                </span>
                <span>
                  <strong>Ônibus:</strong> {validationResult.ticket.trip.bus.plate} (
                  {validationResult.ticket.trip.bus.model})
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Histórico Recente de Embarques */}
      <div className="card">
        <h3>Últimos Embarques Validados ({recentCheckIns.length})</h3>
        {recentCheckIns.length === 0 ? (
          <p className="muted">Nenhum embarque registrado nesta viação ainda.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Horário</th>
                <th>Passageiro</th>
                <th>Poltrona</th>
                <th>Trajeto</th>
                <th>Ônibus</th>
              </tr>
            </thead>
            <tbody>
              {recentCheckIns.map((item) => (
                <tr key={item.id}>
                  <td>{new Date(item.checkedInAt).toLocaleString('pt-BR')}</td>
                  <td>{item.passengerName || item.user.name}</td>
                  <td>
                    <strong>#{String(item.seatNumber).padStart(2, '0')}</strong>
                  </td>
                  <td>
                    {item.trip.route.origin} → {item.trip.route.destination}
                  </td>
                  <td>{item.trip.bus.plate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}