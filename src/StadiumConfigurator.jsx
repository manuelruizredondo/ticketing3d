import React, { useEffect, useRef } from 'react';

// ============================================================================
// Estadio (Spotify Camp Nou). Es una aplicación propia, con su versión de
// three.js (0.180, aquí se usa la 0.128) y sus estilos globales, así que vive
// aislada en un iframe. El código está en /camp-nou y se compila en
// /public/camp-nou con `npm run campnou:build`.
// ============================================================================

export default function StadiumConfigurator({ onExit }) {
  const frame = useRef(null);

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
      src="/camp-nou/index.html"
      title="Selector de entradas del Spotify Camp Nou"
      allow="fullscreen"
      // el teclado (flechas, Intro, Esc) debe llegar al estadio desde el principio
      onLoad={() => frame.current?.contentWindow?.focus()}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, background: '#070a16' }}
    />
  );
}
