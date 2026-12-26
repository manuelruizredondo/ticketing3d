import React, { useEffect, useRef, useState } from 'react';
import './compare.css';
import { Ic, icons } from './shared.jsx';

// ============================================================================
// Comparar y compartir butacas, igual en el cine y en el A380. El Camp Nou y
// el Palau tienen lo mismo dentro de su propia página (camp-nou/src/app.js).
// Una butaca comparada: { id, photo, title, price, euros, away?, lines }
// ============================================================================

const MOST = 3;

export function useCompare() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const keep = (item) => {
    setItems((list) => {
      const same = list.some((x) => x.id === item.id);
      return same ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item].slice(-MOST);
    });
    setOpen(true);
  };
  const drop = (id) => {
    setItems((list) => list.filter((x) => x.id !== id));
    if (items.length === 1) setOpen(false);
  };
  return { items, open, keep, drop, close: () => setOpen(false), clear: () => { setItems([]); setOpen(false); } };
}

// Móvil: menú de compartir. Ordenador: copia el enlace. Si no se puede copiar,
// lo deja en la barra de direcciones y lo dice.
export async function shareSeat(title, hash, say) {
  const url = `${window.location.origin}${window.location.pathname}${hash}`;
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    say('Enlace copiado: abre esta misma vista');
  } catch (err) {
    window.history.replaceState(null, '', hash);
    say('No se ha podido copiar. El enlace está en la barra de direcciones');
  }
}

export const SeatActions = ({ count, back, onBack, onCompare, onShare, children }) => (
  <div className="sc-actions">
    <button className="sc-pill" onClick={onBack}>
      <Ic size={17}><path d="m15 18-6-6 6-6" /></Ic>
      <span>{back}</span>
    </button>
    {children}
    <button className="sc-pill" onClick={onCompare}>
      <Ic size={17}>{icons.compare}</Ic>
      <span>Comparar</span>
      {count > 0 && <b aria-label={`${count} guardadas`}>{count}</b>}
    </button>
    <button className="sc-pill is-round" aria-label="Compartir esta butaca" title="Compartir esta butaca" onClick={onShare}>
      <Ic size={17}>{icons.shareUp}</Ic>
    </button>
  </div>
);

export function CompareDialog({ compare, here, onGo, onMore }) {
  const { items, open, drop, close } = compare;
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const many = items.length > 1;
  const cheap = Math.min(...items.map((x) => x.price));
  const near = Math.min(...items.map((x) => x.away ?? Infinity));
  return (
    <dialog
      ref={ref}
      className="sc-dialog"
      aria-labelledby="sc-title"
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <div>
          <h2 id="sc-title">Comparar butacas</h2>
          <p>{many ? 'Lo que se ve de frente desde cada una' : 'Elige otra butaca y pulsa de nuevo «Comparar»'}</p>
        </div>
        <button className="sc-round" aria-label="Cerrar" onClick={close}><Ic size={17}>{icons.x}</Ic></button>
      </header>
      <div className="sc-cards">
        {items.map((x) => (
          <article key={x.id}>
            <img src={x.photo} alt={`Vista desde ${x.title}`} />
            <div className="sc-name"><h3>{x.title}</h3><strong>{x.euros}</strong></div>
            <p>
              {many && x.price === cheap && items.some((o) => o.price > cheap) && <mark>La más barata</mark>}
              {many && x.away === near && items.some((o) => o.away > near) && <mark>La más cercana</mark>}
              {x.lines.join(' · ')}
            </p>
            <div className="sc-foot">
              {x.id === here
                ? <span><Ic size={16}>{icons.eye}</Ic>Estás aquí</span>
                : <button className="sc-go" onClick={() => { close(); onGo(x.id); }}>Sentarme aquí</button>}
              <button className="sc-round" aria-label={`Quitar ${x.title}`} title="Quitar de la comparación" onClick={() => drop(x.id)}>
                <Ic size={16}>{icons.trash}</Ic>
              </button>
            </div>
          </article>
        ))}
        {items.length < MOST && (
          <button className="sc-more" onClick={() => { close(); onMore(); }}>
            <Ic size={22}>{icons.plus}</Ic>
            {many ? 'Añadir otra butaca' : 'Elegir otra butaca'}
          </button>
        )}
      </div>
    </dialog>
  );
}
