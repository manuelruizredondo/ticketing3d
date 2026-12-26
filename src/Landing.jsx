import React, { useEffect } from 'react';
import './landing.css';

// Portada: título fijo a la izquierda y los espacios a la derecha.
// Los enlaces cambian el hash y App.jsx carga el configurador.

const SPACES = [
  {
    route: 'cine',
    nav: 'Cine',
    title: 'Sala de cine',
    img: '/portada/cine.webp',
    size: [990, 633],
    alt: 'Patio de butacas de la sala de cine en 3D, con dos filas VIP en rojo',
    text: 'Butacas 3D inspiradas en el cine Splau, con el tráiler en pantalla gigante. Comprueba cómo se ve desde cada una y busca los mejores asientos juntos.',
    cta: 'Entrar en la sala',
  },
  {
    route: 'a380',
    nav: 'A380',
    title: 'Airbus A380',
    img: '/portada/a380.webp',
    size: [1200, 768],
    alt: 'Vista desde un asiento de First en el A380, con la pantalla, la mesa y las ventanillas',
    text: 'Cuatro clases en dos cubiertas. Elige tu butaca, siéntate y mira qué se ve antes de reservar. También puedes abrir el avión pieza a pieza.',
    cta: 'Elegir asiento',
  },
  {
    route: 'estadio',
    nav: 'Estadio',
    title: 'Spotify Camp Nou',
    img: '/portada/estadio.webp',
    size: [1200, 768],
    alt: 'Spotify Camp Nou de noche visto desde una butaca, con el anillo de luz y las gradas rojas',
    text: 'El estadio reformado, con los sectores del plano oficial. De noche con sus luces o de día: mira el campo desde tu butaca y consulta si te dará el sol.',
    cta: 'Entrar en el estadio',
  },
  {
    route: 'palau',
    nav: 'Palau',
    title: 'Palau Blaugrana',
    img: '/portada/palau.webp',
    size: [1200, 768],
    alt: 'Futuro Palau Blaugrana visto desde la grada, con la pista de baloncesto, los palcos y el videomarcador',
    text: 'El futuro pabellón, con 15.019 butacas recreadas a partir de las imágenes del proyecto. Mira la pista de baloncesto desde la tuya, a pie de pista o en lo más alto.',
    cta: 'Entrar en el Palau',
  },
];

export default function Landing() {
  useEffect(() => {
    // la barra del navegador móvil acompaña al fondo claro solo en la portada
    const meta = document.querySelector('meta[name="theme-color"]');
    const before = meta?.content;
    if (meta) meta.content = '#ffffff';
    return () => {
      if (meta) meta.content = before;
    };
  }, []);

  return (
    <div className="lp">
      <header className="lp-bar">
        <span className="lp-logo">
          <svg width="26" height="24" viewBox="0 0 26 24" fill="currentColor" aria-hidden="true">
            <rect x="5" y="1" width="16" height="11" rx="3" />
            <rect x="0" y="9" width="4" height="12" rx="2" />
            <rect x="22" y="9" width="4" height="12" rx="2" />
            <rect x="5" y="14" width="16" height="7" rx="2" />
          </svg>
          Ticketing3D
        </span>
        <nav className="lp-nav" aria-label="Espacios">
          {SPACES.map((s) => (
            <a key={s.route} href={`#/${s.route}`}>{s.nav}</a>
          ))}
        </nav>
        <a className="lp-featured" href="#/estadio">
          <img src="/portada/estadio.webp" alt="" width="56" height="52" />
          <span>
            Spotify Camp Nou
            <small>Desde 45 €</small>
          </span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </a>
      </header>

      <main className="lp-main">
        <div className="lp-intro">
          <p className="lp-tag">Elige espacio</p>
          <h1>Cuatro espacios. Mira desde tu asiento antes de elegirlo.</h1>
        </div>

        <ul className="lp-list">
          {SPACES.map((s) => (
            <li key={s.route}>
              <a className="lp-row" href={`#/${s.route}`}>
                <div className="lp-pic">
                  <img src={s.img} alt={s.alt} width={s.size[0]} height={s.size[1]} />
                </div>
                <div className="lp-copy">
                  <h2>{s.title}</h2>
                  <p>{s.text}</p>
                  <span className="lp-cta">{s.cta}</span>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
