import React, { useEffect, useMemo, useRef, useState } from 'react';
import './atlas.css';
import { createAtlas } from './atlasScene.js';
import { FAMILIES, PARTS, partById } from './atlasParts.js';
import { FLIGHT, MAX_SEATS, euros } from './atlasSeats.js';
import AtlasTickets from './AtlasTickets.jsx';
import SpaceHeader from './SpaceHeader.jsx';
import { CompareDialog, SeatActions, shareSeat, useCompare } from './SeatCompare.jsx';
import { Ic, icons, useKeys, useNarrow, useToast } from './shared.jsx';

// ============================================================================
// A380 en dos pestañas. Asientos: se elige clase y butaca, uno se sienta a ver
// las vistas y reserva. Partes: el avión entero, abierto o separado en piezas,
// con una ficha por parte. La geometría se genera con el código de
// A380 Atlas (Christian Schönlein, licencia MIT); ver tools/a380.
// ============================================================================

const MODES = [
  { id: 'entero', label: 'Entero' },
  { id: 'abierto', label: 'Abierto', slider: 'Hasta dónde se abre', start: 0.82 },
  { id: 'despiece', label: 'Despiece', slider: 'Separación de las piezas', start: 1 },
];
const amounts = (mode, v) => ({ cut: mode === 'abierto' ? v : 0, apart: mode === 'despiece' ? v : 0 });
const WIDE = 384; // lo que ocupa el panel en escritorio

export default function AtlasExplorer({ onExit }) {
  const canvas = useRef(null);
  const scene = useRef(null);
  const panel = useRef(null);
  const narrow = useNarrow('(max-width: 820px)');
  const [mode, setMode] = useState('entero');
  const [amount, setAmount] = useState(0);
  const [selected, setSelected] = useState(null);
  const [listOpen, setListOpen] = useState(false);
  const [loaded, setLoaded] = useState([]);
  const [progress, setProgress] = useState({}); // archivo → parte descargada
  const [hover, setHover] = useState(null);
  const [failure, setFailure] = useState(null);
  const [tab, setTab] = useState('asientos');
  const [seats, setSeats] = useState([]);
  const [cls, setCls] = useState(null);
  const [deck, setDeck] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [over, setOver] = useState(null); // { id, from: 'map' | 'scene' }
  const [sitting, setSitting] = useState(null);
  const [booked, setBooked] = useState(false);
  const [curtain, setCurtain] = useState(false);
  const compare = useCompare();
  const { toast, showToast } = useToast();
  const booking = tab === 'asientos';
  const part = selected && partById(selected);
  const current = MODES.find((m) => m.id === mode);
  const started = loaded.length > 0;
  const complete = loaded.includes('sistemas');
  const cabin = loaded.includes('cabina');

  // un fallo al crear la escena llega a la pantalla de aviso de App.jsx
  if (failure) throw failure;

  const pickRef = useRef(null);
  pickRef.current = (found) => {
    if (booking) {
      if (found?.seat && !booked) toggle(found.seat);
    } else if (found) choose(found.id);
    else if (selected) choose(null);
  };

  useEffect(() => {
    let live = true;
    createAtlas(canvas.current, {
      onLoad: (files) => live && setLoaded(files),
      // de cinco en cinco, para no repintar con cada trozo que llega
      onProgress: (file, f) => {
        const pct = Math.floor(f * 20) * 5;
        if (live) setProgress((p) => (p[file] === pct ? p : { ...p, [file]: pct }));
      },
      onSeats: (list) => live && setSeats(list),
      onHover: (h) => {
        if (!live) return;
        setHover(h);
        if (h?.seat) setOver({ id: h.seat.id, from: 'scene' });
        else setOver((o) => (o?.from === 'scene' ? null : o));
      },
      onPick: (found) => live && pickRef.current(found),
      onError: (err) => live && setFailure(err),
    }).then(
      (api) => {
        if (!live) return api.dispose();
        scene.current = api;
        api.setInset(...insetRef.current);
        api.book({ cls: null, deck: null, chosen: [] }, 0);
      },
      (err) => live && setFailure(err)
    );
    return () => {
      live = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  // el avión se centra en lo que deja libre la interfaz
  const sheet = narrow && (listOpen || part || booking) && !sitting;
  const inset = useMemo(
    () => (narrow ? [0, sheet ? window.innerHeight * 0.46 : 110] : [WIDE, 0]),
    [narrow, sheet]
  );
  const insetRef = useRef(inset);
  insetRef.current = inset;
  useEffect(() => {
    scene.current?.setInset(...inset);
    scene.current?.reframe(500);
  }, [inset]);

  const choose = (id) => {
    setSelected(id);
    setHover(null);
    if (narrow) setListOpen(false);
    // primero el hueco de la interfaz y luego el encuadre
    scene.current?.setInset(...(narrow ? [0, id ? window.innerHeight * 0.46 : 110] : [WIDE, 0]));
    scene.current?.select(id);
    panel.current?.scrollTo({ top: 0 });
  };
  const changeMode = (id) => {
    const m = MODES.find((x) => x.id === id);
    const v = m.start || 0;
    setMode(id);
    setAmount(v);
    if (selected) {
      setSelected(null);
      scene.current?.select(null);
    }
    scene.current?.setMode(id, amounts(id, v));
  };
  // ---- billetes ----
  useEffect(() => {
    if (!booking) return;
    scene.current?.book({ cls: cls?.id, deck, chosen, hover: over?.id });
  }, [booking, cls, deck, chosen, over]);

  const changeTab = (t) => {
    if (t === tab) return;
    setTab(t);
    setHover(null);
    setOver(null);
    setListOpen(false);
    if (t === 'partes') {
      setCls(null);
      setDeck(null);
      scene.current?.book(null);
      scene.current?.load('sistemas');
    } else {
      setSelected(null);
      setMode('entero');
      scene.current?.select(null);
      scene.current?.setMode('entero');
    }
    panel.current?.scrollTo({ top: 0 });
  };
  const changeClass = (c) => {
    setOver(null);
    setCls(c);
    setDeck(c.deck);
  };
  const toggle = (s) => {
    if (s.taken) return;
    if (chosen.includes(s.id)) return setChosen(chosen.filter((id) => id !== s.id));
    if (chosen.length >= MAX_SEATS) return;
    setChosen([...chosen, s.id]);
    if (s.cls !== cls) setCls(s.cls);
    if (s.deck !== deck) setDeck(s.deck);
    scene.current?.goTo(s.id);
  };
  // un fundido tapa el salto de la cámara y la preparación de la luz
  const fade = (then) => {
    setCurtain(true);
    window.setTimeout(() => {
      then();
      window.setTimeout(() => setCurtain(false), 60);
    }, 260);
  };
  const sit = (s) => fade(() => {
    setHover(null);
    setOver(null);
    setSitting(s);
    scene.current?.sit(s?.id);
  });
  // un enlace compartido (#/a380?asiento=12A) sienta directamente en esa butaca
  const linkRef = useRef(null);
  linkRef.current = () => {
    const id = new URLSearchParams(window.location.hash.split('?')[1]).get('asiento');
    if (!id) return;
    const s = seats.find((x) => x.id === id);
    if (!s) return showToast('Ese enlace no lleva a ninguna butaca');
    if (tab !== 'asientos') changeTab('asientos');
    setCls(s.cls);
    setDeck(s.deck);
    sit(s);
  };
  const ready = cabin && seats.length > 0;
  useEffect(() => {
    if (!ready) return undefined;
    const go = () => linkRef.current();
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, [ready]);
  const share = () => shareSeat(`A380 · Asiento ${sitting.id}`, `#/a380?asiento=${sitting.id}`, showToast);
  const keep = () => compare.keep({
    id: sitting.id,
    photo: scene.current.photo(),
    title: `Asiento ${sitting.id}`,
    price: sitting.price,
    euros: euros(sitting.price),
    lines: [sitting.cls.label, sitting.place, sitting.taken ? 'Ya está ocupada' : sitting.about[0]],
  });
  // la butaca de al lado, en el orden del plano
  const move = (d) => {
    const near = seats.filter((s) => s.cls === sitting.cls && s.deck === sitting.deck).sort((a, b) => a.row - b.row || b.z - a.z);
    sit(near[(near.indexOf(sitting) + d + near.length) % near.length]);
  };

  const slide = (v) => {
    setAmount(v);
    scene.current?.setAmount(...Object.values(amounts(mode, v)));
  };
  const step = (d) => {
    const i = PARTS.findIndex((p) => p.id === selected);
    choose(PARTS[(i + d + PARTS.length) % PARTS.length].id);
  };

  useKeys((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (sitting) {
      if (e.key === 'Escape') sit(null);
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
      return;
    }
    if (e.key === 'Escape') {
      if (booking && !booked && cls) { setCls(null); setDeck(null); return; }
      if (selected) choose(null);
      else if (listOpen) setListOpen(false);
      else if (mode !== 'entero') changeMode('entero');
      return;
    }
    if (part && e.key === 'ArrowRight') step(1);
    if (part && e.key === 'ArrowLeft') step(-1);
    const m = MODES['123'.indexOf(e.key)];
    if (m && !booking && complete) changeMode(m.id);
  });

  const last = seats.find((s) => s.id === chosen[chosen.length - 1]);
  const toCabins = () => { if (sitting) sit(null); setCls(null); setDeck(null); };
  const steps = [
    { label: 'Cabina', onClick: toCabins, disabled: booked },
    { label: 'Asiento', onClick: () => sitting && sit(null), disabled: !cls || booked },
    { label: 'Vista', onClick: () => sit(last), disabled: !last },
    { label: 'Reserva', onClick: () => sitting && sit(null), disabled: !booked },
  ];
  const showPanel = !sitting && (!narrow || listOpen || part || booking);
  const tip = hover && !narrow && (hover.seat
    ? `${hover.seat.id} · ${hover.seat.taken ? 'Ocupado' : `${hover.seat.place} · ${euros(hover.seat.price)}`}`
    : partById(hover.id)?.label);
  const tabs = (
    <div className="ak-tabs" role="group" aria-label="Qué quieres hacer">
      <button aria-pressed={booking} onClick={() => changeTab('asientos')}>Asientos</button>
      <button aria-pressed={!booking} disabled={!cabin} onClick={() => changeTab('partes')}>Partes</button>
    </div>
  );

  return (
    <div className="at">
      <canvas
        ref={canvas}
        className={started ? 'is-ready' : ''}
        aria-label="Airbus A380 en 3D. Arrastra para girar, acerca con la rueda y pulsa una butaca o una pieza."
      />

      {!started && (
        <div className="at-wait" role="status">
          <span>Trayendo el avión… {progress.exterior || 0} %</span>
          <i><b style={{ width: `${progress.exterior || 0}%` }} /></i>
        </div>
      )}

      {started && !cabin && booking && (
        <p className="at-cabin" role="status">Trayendo las butacas… {progress.cabina || 0} %</p>
      )}

      <div className={`ak-curtain${curtain ? ' is-down' : ''}`} />

      <SpaceHeader
        title="Airbus A380" subtitle={booking ? `${FLIGHT.from[1]} – ${FLIGHT.to[1]}` : 'Por dentro'} onExit={onExit}
        steps={booking ? steps : null} at={sitting ? 2 : booked ? 3 : cls ? 1 : 0} hideSteps={!!sitting}
      />
      {narrow && !sitting && <div className="ak-top">{tabs}</div>}
      {narrow && !showPanel && !sitting && (
        <button className="at-pill at-open" onClick={() => setListOpen(true)}>Lista</button>
      )}

      {sitting && (
        <div className="ak-seat" key={sitting.id}>
          <button className="ak-step" aria-label="Butaca anterior" onClick={() => move(-1)}><Ic size={18}>{icons.back}</Ic></button>
          <div>
            <p><b>{sitting.id}</b> {sitting.place}, {sitting.cls.label}</p>
            <p>{sitting.taken ? 'Ya está ocupada' : sitting.about[0]}</p>
          </div>
          {!booked && (
            <button className="at-main" disabled={sitting.taken} onClick={() => toggle(sitting)}>
              {chosen.includes(sitting.id) ? 'Quitar' : sitting.taken ? 'Ocupada' : `Elegir, ${euros(sitting.price)}`}
            </button>
          )}
          <button className="ak-step is-next" aria-label="Butaca siguiente" onClick={() => move(1)}><Ic size={18}>{icons.back}</Ic></button>
        </div>
      )}

      {sitting && <SeatActions back="Asientos" onBack={() => sit(null)} count={compare.items.length} onCompare={keep} onShare={share} />}
      <CompareDialog
        compare={compare} here={sitting?.id}
        onGo={(id) => sit(seats.find((s) => s.id === id))}
        onMore={() => sit(null)}
      />
      {toast}

      {showPanel && (
        <aside className={`at-panel${narrow ? ' is-sheet' : ''}`} aria-label={booking ? 'Elegir asiento' : 'Partes del avión'} ref={panel}>
          {!narrow && tabs}
          {booking ? (
            <AtlasTickets
              seats={seats} cls={cls} onClass={changeClass} chosen={chosen} hover={over}
              onHover={(id) => setOver(id && { id, from: 'map' })}
              onToggle={toggle} onSit={sit} booked={booked}
              onBook={() => { setBooked(true); panel.current?.scrollTo({ top: 0 }); }}
              onReset={() => { setBooked(false); setChosen([]); setCls(null); setDeck(null); panel.current?.scrollTo({ top: 0 }); }}
            />
          ) : part ? (
            <article className="at-card" key={part.id} aria-live="polite">
              <button className="at-link" onClick={() => { choose(null); if (narrow) setListOpen(true); }}>
                <Ic size={14}>{icons.back}</Ic>
                Todas las partes
              </button>
              <h2>{part.label}</h2>
              <p>{part.text}</p>
              <dl>
                {part.facts.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {part.cta && <button className="at-main" onClick={() => changeTab('asientos')}>Elegir asiento</button>}
              <div className="at-steps">
                <button onClick={() => step(-1)}>Anterior</button>
                <button onClick={() => step(1)}>Siguiente</button>
              </div>
            </article>
          ) : (
            <>
              {narrow && (
                <button className="at-close" aria-label="Cerrar la lista" onClick={() => setListOpen(false)}>
                  <Ic size={16}>{icons.x}</Ic>
                </button>
              )}
              <h1>A380 por dentro</h1>
              <p className="at-lead">Ábrelo, sepáralo en piezas o elige una parte para verla sola.</p>
              {FAMILIES.map((f) => (
                <section key={f.id}>
                  <h2>{f.label}</h2>
                  <ul>
                    {f.parts.map((p) => (
                      <li key={p.id}>
                        <button
                          className={hover?.id === p.id ? 'is-hover' : ''}
                          disabled={!complete}
                          onClick={() => choose(p.id)}
                        >
                          {p.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <p className="at-credit">
                Modelo generado con el código de{' '}
                <a href="https://github.com/Christian-Schoenlein/a380-atlas" target="_blank" rel="noreferrer">A380 Atlas</a>, de
                Christian Schönlein (<a href="/a380/LICENSE.txt" target="_blank" rel="noreferrer">licencia MIT</a>). Es una
                recreación visual: parte del interior está deducida. Sin relación con Airbus ni con ninguna aerolínea.
              </p>
            </>
          )}
        </aside>
      )}

      <div className={`at-dock${sheet || booking ? ' is-hidden' : ''}`} {...(sheet || booking ? { inert: '' } : {})}>
        {current.slider && !part && (
          <label className="at-slider">
            <span>{current.slider}</span>
            <input
              type="range" min="0" max="1" step="0.005" value={amount}
              style={{ '--p': `${amount * 100}%` }}
              aria-valuetext={`${Math.round(amount * 100)} %`}
              onChange={(e) => slide(+e.target.value)}
            />
          </label>
        )}
        <div className="at-modes" role="group" aria-label="Cómo ver el avión">
          {MODES.map((m) => (
            <button key={m.id} aria-pressed={mode === m.id} disabled={m.id !== 'entero' && !complete} onClick={() => changeMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        {started && !complete && <p className="at-loading" role="status">Trayendo las piezas de dentro…</p>}
      </div>

      {tip && (
        <div className="at-tip" style={{ left: hover.x, top: hover.y }}>{tip}</div>
      )}
    </div>
  );
}
