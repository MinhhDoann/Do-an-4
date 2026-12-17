import { seatStates } from "../api/showTimes";
import type { Seat, SeatPlan } from "../api/showTimes";
import { price } from "../utils/booking";

interface Props {
  plan: SeatPlan;
  selected: Seat[];
  disabled: boolean;
  onToggle: (seat: Seat) => void;
}

export default function SeatMap({ plan, selected, disabled, onToggle }: Props) {
  const { seats, map } = plan;
  const areas = [...new Map(seats.map(s => [s.areaId, s])).values()];
  const size = Math.min(map.width / 15, map.height / 8, Math.sqrt(map.width * map.height / Math.max(1, seats.length)) * 0.68);
  const full = selected.length >= 6;
  return <section className="map-panel" aria-label="Sơ đồ ghế">
    <div className="area-prices">
      {areas.map(area => <span key={area.areaId}>
        <i style={{ background: area.color }} />{area.areaName} <b>{price(area.price)}</b>
      </span>)}
    </div>
    {seats.length ? <>
      <div className="map-scroll">
        <div className="map-canvas" style={{ minWidth: Math.ceil(map.width / size * 40) }}>
          <div className="map-stage">SÂN KHẤU</div>
          <svg viewBox={[-size / 2, -size / 2, map.width + size, map.height + size].join(" ")}
            role="group" aria-label={map.name}>
            {seats.map(seat => {
              const chosen = selected.some(s => s.id === seat.id);
              const locked = disabled || seat.state !== "AVAILABLE" || (full && !chosen);
              const label = [seat.name, seat.areaName, price(seat.price), chosen ? "Đang chọn" : seatStates[seat.state]].join(", ");
              return <g key={seat.id} transform={`translate(${seat.x} ${seat.y}) scale(${size / 50})`}
                className={`map-seat seat-${chosen ? "selected" : seat.state}`}
                role="button" aria-label={label} aria-pressed={chosen} aria-disabled={locked} tabIndex={locked ? -1 : 0}
                onClick={() => { if (!locked) onToggle(seat); }}
                onKeyDown={event => {
                  if (!locked && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    onToggle(seat);
                  }
                }}>
                <title>{label}</title>
                <rect x="-25" y="-23" width="50" height="46" rx="11" />
                <path d="M-14 17H14" stroke={chosen ? "#fff" : seat.color} strokeWidth="4" strokeLinecap="round" />
                <text textAnchor="middle" y="4" fontSize={Math.min(17, 64 / seat.name.length)}>{seat.name}</text>
              </g>;
            })}
          </svg>
        </div>
      </div>
      <div className="map-key">
        {Object.entries({ ...seatStates, selected: "Đang chọn" }).map(([state, label]) =>
          <span key={state}><i className={"seat-" + state} />{label}</span>)}
      </div>
    </> : <p role="status">Suất này chưa có ghế được mở bán.</p>}
  </section>;
}
