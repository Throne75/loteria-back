import { CARTAS } from './cartas.data.js';

export const NUM_TABLEROS = 15;
const TAM = 4;


function crearRandom(semilla: number) {
  let s = semilla;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generarTableros(): number[][][] {
  const random = crearRandom(2024);
  const ids = CARTAS.map(c => c.id);
  const firmas = new Set<string>();
  const tableros: number[][][] = [];

  while (tableros.length < NUM_TABLEROS) {
    const mezcla = [...ids];
    for (let i = mezcla.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [mezcla[i], mezcla[j]] = [mezcla[j], mezcla[i]];
    }

    const elegidas = mezcla.slice(0, TAM * TAM);
    const firma = elegidas.join('-');
    if (firmas.has(firma)) continue; 
    firmas.add(firma);

    const matriz: number[][] = [];
    for (let f = 0; f < TAM; f++) {
      matriz.push(elegidas.slice(f * TAM, f * TAM + TAM));
    }
    tableros.push(matriz);
  }
  return tableros;
}


export const TABLEROS: number[][][] = generarTableros();