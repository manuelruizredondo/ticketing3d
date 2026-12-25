import React, { useEffect, useRef } from 'react';
import './planeFlow.css';

// Capa de compra del avión: portada en vuelo, selector de clase, rótulo de
// clase, tarjeta de embarque y despedida. La escena vive en PlaneConfigurator.

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
const PlaneIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M22 12c0-.9-.8-1.5-1.8-1.5h-5.4L9.6 2.5H7.7l2.6 8H5.4L3.6 8H2.2l1.1 4-1.1 4h1.4l1.8-2.5h4.9l-2.6 8h1.9l5.2-8h5.4c1 0 1.8-.6 1.8-1.5z" />
  </svg>
);

const Barcode = ({ seed }) => {
  const bars = [];
  let x = 0;
  for (let i = 0; x < 118; i++) {
    const w = 1 + ((seed.charCodeAt(i % seed.length) * (i + 3)) % 3);
    bars.push(<rect key={i} x={x} y="0" width={w} height="30" />);
    x += w + 1 + ((i * 7 + seed.length) % 2);
  }
  return <svg className="pf-code" viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true">{bars}</svg>;
};

export const priceText = (n) => (n ? `${n.toLocaleString('es-ES')} €` : 'Incluido');

export function PlaneFlow({
  stage, model, flight, zones, title, pick, upgrade, looking,
  onStart, onZone, onBook, onUpgrade, onAnother, onFinish,
}) {
  // en móvil la lista se desplaza: la clase activa siempre a la vista
  const nav = useRef(null);
  const active = zones.find((z) => z.active)?.id;
  useEffect(() => {
    const on = nav.current?.querySelector('.is-on');
    if (on) nav.current.scrollTo({ left: on.offsetLeft - 60, behavior: 'smooth' });
  }, [active]);

  return (
    <div className={`pf${looking ? ' is-looking' : ''}`}>
      {(stage === 'intro' || stage === 'end') && (
        <div className="pf-hero" key={stage}>
          <h1>{stage === 'end' ? 'Buen viaje' : 'Elige tu asiento'}</h1>
          <p>
            {stage === 'end' && pick
              ? `Tu asiento ${pick.num}${pick.letter} está reservado en esta demostración.`
              : `Vuelo de demostración ${flight.from[1]}–${flight.to[1]}, ${model}. Mira por tu ventanilla antes de decidir.`}
          </p>
          <button className="pf-btn is-main" onClick={onStart}>
            {stage === 'end' ? 'Elegir otro asiento' : 'Abrir la cabina'}
          </button>
        </div>
      )}

      {(stage === 'map' || stage === 'zone') && (
        <nav ref={nav} className="pf-zones" aria-label="Clases">
          {zones.map((z) => (
            <button
              key={z.id}
              className={z.active ? 'is-on' : ''}
              aria-pressed={z.active}
              onClick={() => onZone(z.id)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && z.onHover(true)}
              onPointerLeave={() => z.onHover(false)}
              onFocus={() => z.onHover(true)}
              onBlur={() => z.onHover(false)}
            >
              <b>{z.label}</b>
              <span>{z.free ? priceText(z.price) : 'Completa'}</span>
            </button>
          ))}
        </nav>
      )}

      {title && (
        <div className="pf-title" key={title.id} role="status">
          <h2>{title.label}</h2>
          <i />
          <p>{title.detail}</p>
        </div>
      )}

      {stage === 'seat' && <div className="pf-dusk" />}
      {stage === 'seat' && pick && (
        <div className="pf-seat">
          <article className="pf-pass" aria-label={`Tarjeta de embarque, asiento ${pick.num}${pick.letter}`}>
            <div className="pf-main">
              <header>
                <span><PlaneIcon size={15} /> Tarjeta de embarque</span>
                <span>{pick.zoneLabel}</span>
              </header>
              <div className="pf-route">
                <div><strong>{flight.from[0]}</strong><small>{flight.from[1]}</small><b>{flight.from[2]}</b></div>
                <div className="pf-line"><PlaneIcon /><small>{flight.time}</small></div>
                <div><strong>{flight.to[0]}</strong><small>{flight.to[1]}</small><b>{flight.to[2]}</b></div>
              </div>
              <dl>
                <div><dt>Asiento</dt><dd className="is-hot">{pick.num}{pick.letter}</dd></div>
                <div><dt>Posición</dt><dd className="is-cap">{pick.kind}</dd></div>
                <div><dt>Puerta</dt><dd>{flight.gate}</dd></div>
                <div><dt>Embarque</dt><dd>{flight.boarding}</dd></div>
              </dl>
            </div>
            <div className="pf-stub">
              <header>{flight.code}</header>
              <strong>{pick.num}{pick.letter}</strong>
              <em className={pick.booked ? 'is-booked' : pick.taken ? 'is-taken' : ''}>
                {pick.booked ? 'Reservado' : pick.taken ? 'Ocupado' : 'Disponible'}
              </em>
              <Barcode seed={`${pick.num}${pick.letter}${pick.zone}`} />
              <b>{priceText(pick.price)}</b>
            </div>
          </article>
          <div className="pf-actions">
            {pick.booked ? (
              <>
                <button className="pf-btn is-main" onClick={onFinish}>Terminar</button>
                <button className="pf-btn" onClick={onAnother}>Elegir otro asiento</button>
              </>
            ) : (
              <>
                {!pick.taken && (
                  <button className="pf-btn is-main" onClick={onBook}>Reservar {pick.num}{pick.letter}</button>
                )}
                {pick.taken && <button className="pf-btn is-main" onClick={onAnother}>Elegir otro asiento</button>}
                {upgrade && (
                  <button className="pf-btn" onClick={onUpgrade}>Ver {upgrade} <Arrow /></button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
