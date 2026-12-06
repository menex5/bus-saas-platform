import { useState, useEffect, useMemo } from 'react';
import { API_URL } from '../../services/api';
import './TripManifestModal.css';

interface TripManifestModalProps {
  tripId: string;
  token: string;
  onClose: () => void;
  onSessionExpired?: () => void;
}

interface ManifestPassenger {
  ticketId: string;
  seatNumber: number;
  passengerName: string;
  passengerCpf: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  qrCode: string;
  checkedInAt: string | null;
  purchasedAt: string;
}

interface ManifestData {
  trip: {
    id: string;
    origin: string;
    destination: string;
    departureTime: string;
    arrivalTime: string;
    price: number;
    companyName: string;
    companyCnpj: string;
    busModel: string;
    busPlate: string;
    seatType: string;
    totalSeats: number;
  };
  summary: {
    totalSeats: number;
    soldCount: number;
    checkedInCount: number;
    pendingCount: number;
    occupancyRate: number;
  };
  passengers: ManifestPassenger[];
}

function formatCPF(cpf: string) {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return cpf || 'Não informado';
  return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}

export function TripManifestModal({
  tripId,
  token,
  onClose,
  onSessionExpired,
}: TripManifestModalProps) {
  const [manifest, setManifest] = useState<ManifestData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchManifest = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await fetch(`${API_URL}/company/trips/${tripId}/manifest`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.status === 401) {
          onSessionExpired?.();
          return;
        }

        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Não foi possível carregar o manifesto.');
          return;
        }

        setManifest(data);
      } catch {
        setError('Erro de conexão ao buscar a lista de passageiros.');
      } finally {
        setLoading(false);
      }
    };

    fetchManifest();
  }, [tripId, token]);

  const filteredPassengers = useMemo(() => {
    if (!manifest) return [];
    const term = searchTerm.trim().toLowerCase();
    if (!term) return manifest.passengers;

    return manifest.passengers.filter((p) => {
      const seatStr = String(p.seatNumber).padStart(2, '0');
      return (
        p.passengerName.toLowerCase().includes(term) ||
        p.passengerCpf.includes(term.replace(/\D/g, '')) ||
        seatStr.includes(term) ||
        p.qrCode.toLowerCase().includes(term)
      );
    });
  }, [manifest, searchTerm]);

  const handleExportCSV = () => {
    if (!manifest) return;

    const headers = [
      'Poltrona',
      'Passageiro',
      'CPF',
      'Status Embarque',
      'Horario Check-in',
      'Comprador',
      'E-mail Comprador',
      'Codigo QR',
    ];

    const rows = manifest.passengers.map((p) => [
      String(p.seatNumber).padStart(2, '0'),
      p.passengerName,
      formatCPF(p.passengerCpf),
      p.checkedInAt ? 'Embarcado' : 'Aguardando Embarque',
      p.checkedInAt ? new Date(p.checkedInAt).toLocaleString('pt-BR') : '-',
      p.buyerName,
      p.buyerEmail,
      p.qrCode,
    ]);

    const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;

    // BOM UTF-8 (\uFEFF) + separador ';' garante acentuação e colunas corretas no Excel PT-BR
    const csvContent =
      '\uFEFF' +
      [headers.map(escapeCsv).join(';'), ...rows.map((r) => r.map(escapeCsv).join(';'))].join(
        '\n'
      );

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const slug = `${manifest.trip.origin}-${manifest.trip.destination}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-');

    const dateTag = new Date(manifest.trip.departureTime).toISOString().slice(0, 10);

    const link = document.createElement('a');
    link.href = url;
    link.download = `manifesto-${slug}-${dateTag}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="manifest-backdrop" onClick={onClose}>
      <div className="manifest-modal" onClick={(e) => e.stopPropagation()}>
        <div className="manifest-top-bar">
          <div>
            <h3>Manifesto de Passageiros (Lista de Embarque)</h3>
            {manifest && (
              <p className="muted">
                <strong>
                  {manifest.trip.origin} → {manifest.trip.destination}
                </strong>{' '}
                • Saída: {new Date(manifest.trip.departureTime).toLocaleString('pt-BR')} •{' '}
                {manifest.trip.busModel} ({manifest.trip.busPlate})
              </p>
            )}
          </div>
          <button type="button" className="btn-close-manifest" onClick={onClose}>
            ✕
          </button>
        </div>

        {loading ? (
          <p>Carregando lista de passageiros...</p>
        ) : error ? (
          <p className="error">{error}</p>
        ) : manifest ? (
          <>
            {/* Indicadores Rápidos da Viagem */}
            <div className="manifest-kpis">
              <div className="manifest-kpi-card">
                <span>Ocupação</span>
                <strong>
                  {manifest.summary.soldCount}/{manifest.summary.totalSeats} (
                  {manifest.summary.occupancyRate}%)
                </strong>
              </div>
              <div className="manifest-kpi-card boarded">
                <span>Embarcados</span>
                <strong>{manifest.summary.checkedInCount}</strong>
              </div>
              <div className="manifest-kpi-card pending">
                <span>Aguardando</span>
                <strong>{manifest.summary.pendingCount}</strong>
              </div>
              <div className="manifest-kpi-card">
                <span>Assentos Livres</span>
                <strong>{manifest.summary.totalSeats - manifest.summary.soldCount}</strong>
              </div>
            </div>

            {/* Barra de Filtro e Exportação CSV */}
            <div className="manifest-toolbar">
              <input
                type="text"
                placeholder="Filtrar por poltrona, nome, CPF ou QR Code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button
                type="button"
                className="btn-export-csv"
                disabled={manifest.passengers.length === 0}
                onClick={handleExportCSV}
              >
                Exportar CSV (Excel)
              </button>
            </div>

            {/* Tabela de Passageiros */}
            {filteredPassengers.length === 0 ? (
              <div className="manifest-empty">
                <p>
                  {manifest.passengers.length === 0
                    ? 'Nenhuma passagem vendida para esta viagem ainda.'
                    : 'Nenhum passageiro corresponde ao filtro digitado.'}
                </p>
              </div>
            ) : (
              <div className="manifest-table-wrapper">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Poltrona</th>
                      <th>Passageiro</th>
                      <th>CPF</th>
                      <th>Comprador</th>
                      <th>Código QR</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPassengers.map((p) => (
                      <tr key={p.ticketId}>
                        <td>
                          <strong>#{String(p.seatNumber).padStart(2, '0')}</strong>
                        </td>
                        <td>{p.passengerName}</td>
                        <td>{formatCPF(p.passengerCpf)}</td>
                        <td>
                          <div>{p.buyerName}</div>
                          <small className="muted">{p.buyerEmail}</small>
                        </td>
                        <td>
                          <code>{p.qrCode}</code>
                        </td>
                        <td>
                          {p.checkedInAt ? (
                            <span className="status-pill boarded">
                              ✓ Embarcado ({new Date(p.checkedInAt).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })})
                            </span>
                          ) : (
                            <span className="status-pill pending">Pendente</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}