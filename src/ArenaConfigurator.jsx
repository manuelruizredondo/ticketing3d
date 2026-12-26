import React from 'react';
import StadiumConfigurator from './StadiumConfigurator.jsx';

// Palau Blaugrana: el mismo selector que el estadio, con su propio recinto.
export default function ArenaConfigurator({ onExit }) {
  return <StadiumConfigurator onExit={onExit} folder="palau" title="Selector de entradas del Palau Blaugrana" />;
}
