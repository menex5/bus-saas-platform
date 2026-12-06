import { useMemo } from 'react';
import './BusSeatMap.css';

interface BusSeatMapProps {
  totalSeats: number;
  occupiedSeats: number[];
  selectedSeats: number[];
  onToggleSeat: (seatNumber: number) => void;
  seatType?: string;
  maxSelection?: number;
  preferentialSeats?: number[];
}

interface SeatRow {
  leftWindow: number | null;
  leftAisle: number | null;
  rightAisle: number | null;
  rightWindow: number | null;
  rightSingle: number | null;
}

export function BusSeatMap({
  totalSeats,
  occupiedSeats,
  selectedSeats,
  onToggleSeat,
  seatType = 'Convencional',
  maxSelection = 4,
  preferentialSeats,
}: BusSeatMapProps) {
  const isLeitoLayout = useMemo(() => {
    const normalized = seatType.toLowerCase();
    return normalized.includes('leito') && !normalized.includes('semi');
  }, [seatType]);

  // Primeira fileira atrás da cabine é preferencial por padrão (01-03 no Leito, 01-04 nos demais)
  const effectivePreferentialSeats = useMemo(() => {
    if (preferentialSeats) return preferentialSeats;
    return isLeitoLayout ? [1, 2, 3] : [1, 2, 3, 4];
  }, [preferentialSeats, isLeitoLayout]);

  const rows = useMemo<SeatRow[]>(() => {
    const result: SeatRow[] = [];

    if (isLeitoLayout) {
      for (let base = 0; base < totalSeats; base += 3) {
        result.push({
          leftWindow: base + 1 <= totalSeats ? base + 1 : null,
          leftAisle: base + 2 <= totalSeats ? base + 2 : null,
          rightAisle: null,
          rightWindow: null,
          rightSingle: base + 3 <= totalSeats ? base + 3 : null,
        });
      }
      return result;
    }

    for (let base = 0; base < totalSeats; base += 4) {
      result.push({
        leftWindow: base + 1 <= totalSeats ? base + 1 : null,
        leftAisle: base + 2 <= totalSeats ? base + 2 : null,
        rightAisle: base + 4 <= totalSeats ? base + 4 : null,
        rightWindow: base + 3 <= totalSeats ? base + 3 : null,
        rightSingle: null,
      });
    }
    return result;
  }, [totalSeats, isLeitoLayout]);

  const formatSeat = (num: number) => String(num).padStart(2, '0');

  const getSeatPositionLabel = (num: number) => {
    const isPref = effectivePreferentialSeats.includes(num);
    const prefix = isPref ? 'Preferencial • ' : '';

    if (isLeitoLayout) {
      const mod = num % 3;
      if (mod === 1) return `${prefix}Janela`;
      if (mod === 2) return `${prefix}Corredor`;
      return `${prefix}Individual Leito`;
    }
    return `${prefix}${num % 2 !== 0 ? 'Janela' : 'Corredor'}`;
  };

  const renderSeatButton = (seatNum: number | null, isSingleLeito = false) => {
    if (seatNum === null) {
      return <div className="seat-empty-slot" />;
    }

    const isOccupied = occupiedSeats.includes(seatNum);
    const isSelected = selectedSeats.includes(seatNum);
    const isPreferential = effectivePreferentialSeats.includes(seatNum);
    const isWindow = isLeitoLayout ? seatNum % 3 === 1 : seatNum % 2 !== 0;

    const positionClass = isSingleLeito
      ? 'single-leito'
      : isWindow
        ? 'window'
        : 'aisle';

    return (
      <button
        type="button"
        disabled={isOccupied}
        onClick={() => onToggleSeat(seatNum)}
        title={`Poltrona ${formatSeat(seatNum)} — ${getSeatPositionLabel(seatNum)}${
          isOccupied ? ' (Ocupada)' : ''
        }`}
        className={`bus-seat ${positionClass} ${isPreferential ? 'preferential' : ''} ${
          isOccupied ? 'occupied' : ''
        } ${isSelected ? 'selected' : ''}`}
      >
        {isPreferential && <span className="preferential-badge">P</span>}
        <span className="seat-number">{formatSeat(seatNum)}</span>
        <span className="seat-headrest" />
      </button>
    );
  };

  const selectedPreferentialCount = selectedSeats.filter((s) =>
    effectivePreferentialSeats.includes(s)
  ).length;

  return (
    <div className="bus-map-wrapper">
      <div className={`layout-mode-badge ${isLeitoLayout ? 'leito' : ''}`}>
        Configuração:{' '}
        <strong>
          {isLeitoLayout ? 'Leito 2 + 1 (Poltrona Individual)' : `${seatType} 2 + 2`}
        </strong>{' '}
        • Selecione até {maxSelection} poltronas
      </div>

      <div className="bus-legend">
        <div className="legend-item">
          <span className="legend-box free-window" />
          <span>Livre (Janela)</span>
        </div>
        <div className="legend-item">
          <span className="legend-box free-aisle" />
          <span>Livre (Corredor)</span>
        </div>
        <div className="legend-item">
          <span className="legend-box preferential">P</span>
          <span>Preferencial (1ª Fileira)</span>
        </div>
        {isLeitoLayout && (
          <div className="legend-item">
            <span className="legend-box free-single" />
            <span>Individual (Leito)</span>
          </div>
        )}
        <div className="legend-item">
          <span className="legend-box selected" />
          <span>Selecionada</span>
        </div>
        <div className="legend-item">
          <span className="legend-box occupied" />
          <span>Ocupada</span>
        </div>
      </div>

      <div className="bus-chassis">
        <div className="bus-windshield">FRENTE DO ÔNIBUS</div>

        <div className="bus-cabin">
          <div className="driver-area" title="Motorista">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="2" />
              <line x1="12" y1="3" x2="12" y2="10" />
              <line x1="4.5" y1="16.5" x2="10.3" y2="13" />
              <line x1="19.5" y1="16.5" x2="13.7" y2="13" />
            </svg>
            <span>Motorista</span>
          </div>

          <div className="door-area">
            <span>Porta / Escada</span>
          </div>
        </div>

        {isLeitoLayout ? (
          <div className="bus-columns-header leito-header">
            <span>Janela</span>
            <span>Corredor</span>
            <span className="aisle-label">Corredor</span>
            <span>Individual</span>
          </div>
        ) : (
          <div className="bus-columns-header">
            <span>Janela</span>
            <span>Corredor</span>
            <span className="aisle-label">Corredor</span>
            <span>Corredor</span>
            <span>Janela</span>
          </div>
        )}

        <div className="bus-rows">
          {rows.map((row, index) => (
            <div key={index} className="bus-row">
              <div className="seat-pair">
                {renderSeatButton(row.leftWindow)}
                {renderSeatButton(row.leftAisle)}
              </div>

              <div className="bus-aisle-walkway">
                <span>{index + 1}</span>
              </div>

              {isLeitoLayout ? (
                <div className="seat-single-wrapper">
                  {renderSeatButton(row.rightSingle, true)}
                </div>
              ) : (
                <div className="seat-pair">
                  {renderSeatButton(row.rightAisle)}
                  {renderSeatButton(row.rightWindow)}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="bus-rear">
          <span>WC / Fundo do Ônibus</span>
        </div>
      </div>

      {selectedSeats.length > 0 && (
        <div className="selected-seat-banner">
          Poltronas selecionadas ({selectedSeats.length}/{maxSelection}):{' '}
          <strong>
            {selectedSeats
              .map((s) => `#${formatSeat(s)} (${getSeatPositionLabel(s)})`)
              .join(' • ')}
          </strong>
        </div>
      )}

      {selectedPreferentialCount > 0 && (
        <div className="preferential-notice">
          <strong>Assento Preferencial Selecionado:</strong> As poltronas da 1ª fileira são
          destinadas prioritariamente a idosos (60+), gestantes, lactantes e pessoas com
          deficiência ou mobilidade reduzida.
        </div>
      )}
    </div>
  );
}