import React, { useEffect, useRef } from 'react';
import { CLASSES, FLIGHT, MAX_SEATS, euros, rowsOf } from './atlasSeats.js';
import { Ic, hash01, icons } from './shared.jsx';

// ============================================================================
// Compra de billetes del A380: clase → asiento → reserva. Es una demostración:
// el vuelo, los precios y la ocupación son inventados y no se cobra nada.
// ============================================================================

const deckName = (d) => (d === 'upper' ? 'Cubierta superior' : 'Cubierta principal');

function Map({ seats, cls, chosen, hover, onHover, onToggle }) {
  const box = useRef(null);
  const rows = rowsOf(seats, cls);
  // al señalar una butaca en 3D, el plano la acompaña
  useEffect(() => {
    if (hover?.from === 'scene') box.current?.querySelector(`[data-seat="${hover.id}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [hover]);
  let deck = null;
  return (
    <div className="ak-map" ref={box} style={{ '--n': cls.letters.length }} onPointerLeave={() => onHover(null)}>
      {rows.map((r) => {
        const head = r.deck !== deck;
        deck = r.deck;
        return (
          <React.Fragment key={r.row}>
            {head && (
              <>
                {cls.id === 'Y' && <h3>{deckName(r.deck)}</h3>}
                <div className="ak-row is-head" aria-hidden="true">
                  {cls.letters.map((l, i) => <span key={i}>{l}</span>)}
                </div>
              </>
            )}
            <div className="ak-row">
              {cls.letters.map((l, i) => {
                if (!l) return <span key={i} className="ak-aisle">{i === cls.letters.indexOf('') ? r.row : ''}</span>;
                const s = r.seats[l];
                if (!s) return <span key={i} />;
                const on = chosen.includes(s.id);
                return (
                  <button
                    key={i}
                    data-seat={s.id}
                    className={hover?.id === s.id ? 'is-over' : ''}
                    aria-pressed={on}
                    aria-label={`${s.id}, ${s.place.toLowerCase()}, ${s.taken ? 'ocupado' : euros(s.price)}`}
                    title={s.taken ? `${s.id} · Ocupado` : `${s.id} · ${s.place} · ${euros(s.price)}`}
                    disabled={s.taken}
                    onPointerEnter={() => onHover(s.id)}
                    onFocus={() => onHover(s.id)}
                    onClick={() => onToggle(s)}
                  />
                );
              })}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

const Bars = ({ code }) => {
  let x = 0;
  return (
    <svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => {
        const w = 1 + Math.floor(hash01(`${code}${i}`) * 4);
        const gap = 1 + Math.floor(hash01(`${i}${code}`) * 3);
        const bar = x < 196 && <rect key={i} x={x} width={Math.min(w, 200 - x)} height="40" />;
        x += w + gap;
        return bar;
      })}
    </svg>
  );
};

export default function AtlasTickets({ seats, cls, onClass, chosen, hover, onHover, onToggle, onSit, booked, onBook, onReset }) {
  const list = chosen.map((id) => seats.find((s) => s.id === id));
  const total = list.reduce((n, s) => n + s.price, 0);
  const last = list[list.length - 1];

  if (booked) {
    return (
      <div className="ak-done" aria-live="polite">
        <h1>{list.length > 1 ? 'Asientos reservados' : 'Asiento reservado'}</h1>
        <p className="at-lead">Es una reserva de ejemplo: no se ha cobrado nada ni existe el vuelo.</p>
        {list.map((s) => (
          <article key={s.id} className="ak-pass">
            <header>
              <span>{FLIGHT.code}</span>
              <span>{s.cls.label}</span>
            </header>
            <div className="ak-route">
              <b>{FLIGHT.from[0]}</b>
              <i />
              <b>{FLIGHT.to[0]}</b>
            </div>
            <dl>
              <div><dt>Asiento</dt><dd>{s.id}</dd></div>
              <div><dt>Salida</dt><dd>{FLIGHT.out}</dd></div>
              <div><dt>Cubierta</dt><dd>{s.deck === 'upper' ? 'Superior' : 'Principal'}</dd></div>
            </dl>
            <Bars code={s.id} />
            <button className="ak-text" onClick={() => onSit(s)}>Ver las vistas otra vez</button>
          </article>
        ))}
        <button className="at-main" onClick={onReset}>Hacer otra reserva</button>
      </div>
    );
  }

  return (
    <>
      <h1>{cls ? cls.label : 'Elige tu asiento'}</h1>
      <p className="at-lead">
        {cls ? 'Pulsa una butaca aquí o en el avión.' : `${FLIGHT.from[1]} – ${FLIGHT.to[1]}, ${FLIGHT.length}. Empieza por la cabina.`}
      </p>
      <div className={`ak-classes${cls ? ' is-small' : ''}`} role="group" aria-label="Clase">
        {CLASSES.map((c) => {
          const free = seats.filter((s) => s.cls === c && !s.taken).length;
          return (
            <button key={c.id} aria-pressed={cls === c} disabled={!seats.length} onClick={() => onClass(c)}>
              <b>{c.label}</b>
              <span>{euros(c.price)}</span>
              <small>{c.text}</small>
              <small>{free} libres</small>
            </button>
          );
        })}
      </div>

      {cls && (
        <>
          <p className="ak-key" aria-hidden="true"><i /> Libre <i className="is-on" /> Tuyo <i className="is-taken" /> Ocupado</p>
          <Map seats={seats} cls={cls} chosen={chosen} hover={hover} onHover={onHover} onToggle={onToggle} />
        </>
      )}

      {last && (
        <footer className="ak-cart">
          <div className="ak-last" key={last.id} aria-live="polite">
            <p><b>{last.id}</b> {last.place}, {last.cls.label}</p>
            <p>{last.about.join('. ')}.</p>
            <button className="ak-view" onClick={() => onSit(last)}>
              <Ic size={16}>{icons.eye}</Ic>
              Sentarme aquí
            </button>
          </div>
          <ul>
            {list.map((s) => (
              <li key={s.id}>
                <button onClick={() => onToggle(s)} aria-label={`Quitar ${s.id}`}>
                  {s.id}
                  <Ic size={12}>{icons.x}</Ic>
                </button>
              </li>
            ))}
          </ul>
          {list.length >= MAX_SEATS && <p className="ak-limit">Has llegado al máximo de {MAX_SEATS} asientos.</p>}
          <button className="at-main" onClick={onBook}>
            Reservar por {euros(total)}
          </button>
        </footer>
      )}
    </>
  );
}
