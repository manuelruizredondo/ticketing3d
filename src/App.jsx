import React, { Component, Suspense, lazy, useEffect, useState } from 'react';
import Landing from './Landing.jsx';

// cada configurador (y three.js con él) se descarga solo al entrar en él
const CinemaConfigurator = lazy(() => import('./CinemaConfigurator.jsx'));
const StadiumConfigurator = lazy(() => import('./StadiumConfigurator.jsx'));
const ArenaConfigurator = lazy(() => import('./ArenaConfigurator.jsx'));
const AtlasExplorer = lazy(() => import('./AtlasExplorer.jsx'));

// ============================================================================
// Página de entrada: elige experiencia (cine, A380, estadio o palau).
// Rutas por hash: #/cine, #/a380, #/estadio y #/palau, para que recargar mantenga la experiencia
// y el botón "atrás" del navegador vuelva a esta página. Una configuración de
// sala compartida (#c=...) entra directamente al cine para restaurarla.
// ============================================================================

const routeFromHash = () => {
  const h = window.location.hash;
  // #/avion era la cabina antigua: sus enlaces llevan al A380
  if (h.startsWith('#/a380') || h.startsWith('#/avion')) return 'a380';
  if (h.startsWith('#/estadio')) return 'estadio';
  if (h.startsWith('#/palau')) return 'palau';
  if (h.startsWith('#/cine') || h.includes('c=')) return 'cine';
  return null;
};

const TITLES = {
  cine: 'Sala de cine · Ticketing3D',
  a380: 'Asientos del A380 · Ticketing3D',
  estadio: 'Spotify Camp Nou · Ticketing3D',
  palau: 'Palau Blaugrana · Ticketing3D',
};

const APPS = {
  cine: { Comp: CinemaConfigurator, label: 'Preparando la sala…' },
  a380: { Comp: AtlasExplorer, label: 'Preparando el avión…' },
  estadio: { Comp: StadiumConfigurator, label: 'Preparando el estadio…' },
  palau: { Comp: ArenaConfigurator, label: 'Preparando el Palau…' },
};

const Loader = ({ label }) => (
  <div style={st.loader} role="status">
    <div className="t3d-spin" style={st.spinner} />
    <span>{label}</span>
  </div>
);

// Sin WebGL (o si falla la descarga de un configurador) React desmontaría todo
// y quedaría la pantalla en negro: se explica y se ofrece volver.
class Guard extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={st.loader} role="alert">
        <p style={st.error}>
          No se ha podido abrir este espacio. Necesita gráficos 3D (WebGL):
          comprueba que tu navegador tiene activada la aceleración por hardware.
        </p>
        <button style={st.errorBtn} onClick={this.props.onExit}>Volver al menú</button>
      </div>
    );
  }
}

export default function App() {
  const [app, setApp] = useState(routeFromHash);

  useEffect(() => {
    const onHash = () => setApp(routeFromHash());
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);

  useEffect(() => {
    document.title = TITLES[app] || 'Ticketing3D · Elige tu asiento en 3D';
  }, [app]);

  const go = (route) => {
    // Dentro de otra web (manuelruiz.es) la flecha no lleva a esta portada: avisa
    // a quien la muestra para que vuelva a la suya.
    if (!route && window.parent !== window) {
      window.parent.postMessage('t3d:salir', '*');
      return;
    }
    const hash = route ? `#/${route}` : '';
    if (hash === window.location.hash) return;
    if (route) window.location.hash = hash;
    else {
      // volver a la landing sin dejar un "#" colgando en la URL
      window.history.pushState(null, '', window.location.pathname);
    }
    setApp(route);
  };

  if (app) {
    const { Comp, label } = APPS[app];
    return (
      <Guard key={app} onExit={() => go(null)}>
        <Suspense fallback={<Loader label={label} />}>
          <Comp onExit={() => go(null)} />
        </Suspense>
      </Guard>
    );
  }

  return <Landing />;
}

const st = {
  loader: {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    background: '#0b0a0e',
    color: 'rgba(232,230,236,.7)',
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: 14,
  },
  error: { maxWidth: '34em', margin: '0 24px', textAlign: 'center', fontSize: 16, lineHeight: 1.5, color: '#e8e6ec' },
  errorBtn: {
    padding: '12px 22px',
    border: 0,
    borderRadius: 99,
    background: '#fff',
    color: '#14171d',
    font: 'inherit',
    fontWeight: 600,
    cursor: 'pointer',
  },
  spinner: {
    width: 34,
    height: 34,
    borderRadius: '50%',
    border: '3px solid rgba(255,255,255,.12)',
    borderTopColor: '#d8232a',
  },
};
