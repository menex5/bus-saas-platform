import { useMemo } from 'react';
import './BusSeatMap.css';

interface BusSeatMapProps {
  totalSeats: number;
  occupiedSeats: number[];
  selectedSeat: number | null;
  onSelectSeat: (seatNumber: number) => void;
}

interface SeatRow {
  leftWindow: number | null;
  leftAisle: number | null;
  rightAisle: number | null;
  rightWindow: number | null;
}

export function BusSeatMap({
  totalSeats,
  occupiedSeats,
  selectedSeat,
  onSelectSeat,
}: BusSeatMapProps) {
  // Organiza os assentos em fileiras de 4 seguindo o padrão rodoviário brasileiro:
  // Ímpares = Janela | Pares = Corredor
  const rows = useMemo<SeatRow[]>(() => {
    const result: SeatRow[] = [];
    for (let base = 0; base < totalSeats; base += 4) {
      result.push({
        leftWindow: base + 1 <= totalSeats ? base + 1 : null,
        leftAisle: base + 2 <= totalSeats ? base + 2 : null,
        rightAisle: base + 4 <= totalSeats ? base + 4 : null,
        rightWindow: base + 3 <= totalSeats ? base + 3 : null,
      });
    }
    return result;
  }, [totalSeats]);

  const formatSeat = (num: number) => String(num).padStart(2, '0');

  const getSeatPositionLabel = (num: number) =>
    num % 2 !== 0 ? 'Janela' : 'Corredor';

  const renderSeatButton = (seatNum: number | null) => {
    if (seatNum === null) {
      return <div className="seat-empty-slot" />;
    }

    const isOccupied = occupiedSeats.includes(seatNum);
    const isSelected = selectedSeat === seatNum;
    const isWindow = seatNum % 2 !== 0;

    return (
      <button
        type="button"
        disabled={isOccupied}
        onClick={() => onSelectSeat(seatNum)}
        title={`Poltrona ${formatSeat(seatNum)} — ${isWindow ? 'Janela' : 'Corredor'}${
          isOccupied ? ' (Ocupada)' : ''
        }`}
        className={`bus-seat ${isWindow ? 'window' : 'aisle'} ${
          isOccupied ? 'occupied' : ''
        } ${isSelected ? 'selected' : ''}`}
      >
        <span className="seat-number">{formatSeat(seatNum)}</span>
        <span className="seat-headrest" />
      </button>
    );
  };

  return (
    <div className="bus-map-wrapper">
      {/* Legenda de cores e posições */}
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
          <span className="legend-box selected" />
          <span>Selecionada</span>
        </div>
        <div className="legend-item">
          <span className="legend-box occupied" />
          <span>Ocupada</span>
        </div>
      </div>

      {/* Carroceria do Ônibus */}
      <div className="bus-chassis">
        {/* Para-brisa */}
        <div className="bus-windshield">FRENTE DO ÔNIBUS</div>

        {/* Cabine: Motorista à esquerda e Porta à direita */}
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

        {/* Cabeçalho das colunas */}
        <div className="bus-columns-header">
          <span>Janela</span>
          <span>Corredor</span>
          <span className="aisle-label">Corredor</span>
          <span>Corredor</span>
          <span>Janela</span>
        </div>

        {/* Fileiras de Poltronas */}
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

              <div className="seat-pair">
                {renderSeatButton(row.rightAisle)}
                {renderSeatButton(row.rightWindow)}
              </div>
            </div>
          ))}
        </div>

        {/* Fundo do Ônibus */}
        <div className="bus-rear">
          <span>WC / Fundo do Ônibus</span>
        </div>
      </div>

      {/* Resumo da poltrona escolhida */}
      {selectedSeat && (
        <div className="selected-seat-banner">
          Poltrona selecionada: <strong>#{formatSeat(selectedSeat)}</strong> (
          {getSeatPositionLabel(selectedSeat)})
        </div>
      )}
    </div>
  );
}