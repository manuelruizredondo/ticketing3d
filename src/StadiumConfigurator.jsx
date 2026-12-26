import React, { useEffect, useRef, useState } from 'react';

// ============================================================================
// Estadio (Spotify Camp Nou) y pabellón (Palau Blaugrana, en
// ArenaConfigurator.jsx). Son una aplicación propia, con su versión de
// three.js (0.180, aquí se usa la 0.128) y sus estilos globales, así que vive
// aislada en un iframe. El código está en /camp-nou y se compila en
// /public/camp-nou y /public/palau con `npm run campnou:build`.
// ============================================================================

// Un enlace compartido (#/estadio?asiento=…) lleva la butaca detrás de «?».
const seatInHash = () => window.location.hash.split('?')[1] || '';

export default function StadiumConfigurator({
  onExit,
  folder = 'camp-nou',
  title = 'Selector de entradas del Spotify Camp Nou',
}) {
  const frame = useRef(null);
  const [seat, setSeat] = useState(seatInHash);

  useEffect(() => {
    // solo si se pega otro enlace: así no se recarga al navegar
    const onHash = () => seatInHash() && setSeat(seatInHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin) return;
      if (e.source !== frame.current?.contentWindow) return;
      if (e.data === 't3d:exit') onExit();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onExit]);

  return (
    <iframe
      ref={frame}
      // con index.html explícito: en desarrollo, Vite no resuelve carpetas de public
      key={seat}
      src={`/${folder}/index.html${seat && `#${seat}`}`}
      title={title}
      allow="fullscreen; clipboard-write; web-share"
      // el teclado (flechas, Intro, Esc) debe llegar al recinto desde el principio
      onLoad={() => frame.current?.contentWindow?.focus()}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, background: '#070a16' }}
    />
  );
}
