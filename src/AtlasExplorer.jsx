import React, { useEffect, useMemo, useRef, useState } from 'react';
import './atlas.css';
import { createAtlas } from './atlasScene.js';
import { FAMILIES, PARTS, partById } from './atlasParts.js';
import { Ic, icons, useKeys, useNarrow } from './shared.jsx';

// ============================================================================
// A380 por dentro: el avión entero, con el costado abierto o separado en
// piezas, y una ficha por parte. La geometría se genera con el código de
// A380 Atlas (Christian Schönlein, licencia MIT); ver tools/a380.
// ============================================================================

const MODES = [
  { id: 'entero', label: 'Entero' },
  { id: 'abierto', label: 'Abierto', slider: 'Hasta dónde se abre', start: 0.82 },
  { id: 'despiece', label: 'Despiece', slider: 'Separación de las piezas', start: 1 },
];
const amounts = (mode, v) => ({ cut: mode === 'abierto' ? v : 0, apart: mode === 'despiece' ? v : 0 });
const TOTAL = 3;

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
  const [hover, setHover] = useState(null);
  const [failure, setFailure] = useState(null);
  const part = selected && partById(selected);
  const current = MODES.find((m) => m.id === mode);
  const started = loaded.length > 0;
  const complete = loaded.length === TOTAL;

  // un fallo al crear la escena llega a la pantalla de aviso de App.jsx
  if (failure) throw failure;

  const pickRef = useRef(null);
  pickRef.current = (id) => {
    if (id) choose(id);
    else if (selected) choose(null);
  };

  useEffect(() => {
    let live = true;
    createAtlas(canvas.current, {
      onLoad: (files) => live && setLoaded(files),
      onHover: (h) => live && setHover(h),
      onPick: (id) => live && pickRef.current(id),
      onError: (err) => live && setFailure(err),
    }).then(
      (api) => {
        if (!live) return api.dispose();
        scene.current = api;
        api.setInset(...insetRef.current);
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
  const sheet = narrow && (listOpen || part);
  const inset = useMemo(
    () => (narrow ? [0, sheet ? window.innerHeight * 0.46 : 110] : [340, 90]),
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
    scene.current?.setInset(...(narrow ? [0, id ? window.innerHeight * 0.46 : 110] : [340, 90]));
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
    if (e.key === 'Escape') {
      if (selected) choose(null);
      else if (listOpen) setListOpen(false);
      else if (mode !== 'entero') changeMode('entero');
      return;
    }
    if (part && e.key === 'ArrowRight') step(1);
    if (part && e.key === 'ArrowLeft') step(-1);
    const m = MODES['123'.indexOf(e.key)];
    if (m) changeMode(m.id);
  });

  const showPanel = !narrow || listOpen || part;

  return (
    <div className="at">
      <canvas
        ref={canvas}
        className={started ? 'is-ready' : ''}
        aria-label="Airbus A380 en 3D. Arrastra para girar, acerca con la rueda y pulsa una pieza para saber qué es."
      />

      {!started && (
        <div className="at-wait" role="status">
          <i />
          Trayendo el avión…
        </div>
      )}

      <button className="at-round at-back" aria-label="Volver al menú" title="Volver al menú" onClick={onExit}>
        <Ic size={17}>{icons.back}</Ic>
      </button>
      {narrow && !showPanel && (
        <button className="at-pill at-open" onClick={() => setListOpen(true)}>Partes</button>
      )}

      {showPanel && (
        <aside className={`at-panel${narrow ? ' is-sheet' : ''}`} aria-label="Partes del avión" ref={panel}>
          {part ? (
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
              {part.cta && <a className="at-main" href="#/avion">Elegir asiento en el A380</a>}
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

      <div className={`at-dock${sheet ? ' is-hidden' : ''}`} {...(sheet ? { inert: '' } : {})}>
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
            <button key={m.id} aria-pressed={mode === m.id} disabled={!started || (m.id !== 'entero' && !complete)} onClick={() => changeMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        {started && !complete && <p className="at-loading" role="status">Cargando el interior…</p>}
      </div>

      {hover && !narrow && (
        <div className="at-tip" style={{ left: hover.x, top: hover.y }}>{partById(hover.id)?.label}</div>
      )}
    </div>
  );
}
