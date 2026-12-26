import React from 'react';
import './space.css';
import { Ic, icons } from './shared.jsx';

// Cabecera común: volver, nombre del espacio y pasos numerados. Es la misma
// que llevan el Camp Nou y el Palau (public/camp-nou/style.css).
// steps: [{ label, onClick, disabled }] · at: paso actual · right: hueco del panel
export default function SpaceHeader({ title, subtitle, onExit, steps, at = 0, right = 0, hideSteps, children }) {
  return (
    <header className={`sp-head${hideSteps ? ' is-busy' : ''}`} style={{ '--right': `${right}px` }}>
      <div className="sp-brand">
        <button className="sp-round" title="Menú principal" aria-label="Volver al menú principal" onClick={onExit}>
          <Ic size={20}><path d="m15 18-6-6 6-6" /></Ic>
        </button>
        <div>
          <strong>{title}</strong>
          <small>{subtitle}</small>
        </div>
      </div>
      {steps && (
        <nav className="sp-steps" aria-label="Pasos de la selección">
          {steps.map((s, i) => (
            <React.Fragment key={s.label}>
              {i > 0 && <em className={i <= at ? 'is-done' : ''} />}
              <button
                className={i === at ? 'is-current' : i < at ? 'is-done' : ''}
                aria-current={i === at ? 'step' : undefined}
                disabled={s.disabled}
                onClick={s.onClick}
              >
                <b>{i < at ? <Ic size={14}>{icons.check}</Ic> : i + 1}</b>
                {s.label}
              </button>
            </React.Fragment>
          ))}
        </nav>
      )}
      <div className="sp-tools">{children}</div>
    </header>
  );
}
