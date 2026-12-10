import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { EventEmitter } from 'events';
import { CARTAS } from './cartas.data.js';
import { TABLEROS } from './tableros.data.js';

const PC_ID = 0;
const INTERVALO_MS = 4000; 


export type TipoJuego = 'horizontal' | 'vertical' | 'diagonal' | 'llena';
const TIPOS: TipoJuego[] = ['horizontal', 'vertical', 'diagonal', 'llena'];
const NOMBRE_TIPO: Record<TipoJuego, string> = {
  horizontal: 'línea horizontal',
  vertical: 'línea vertical',
  diagonal: 'diagonal',
  llena: 'tablero lleno',
};

interface Jugador {
  userId: number;
  tableroId: number;
  marcadas: boolean[][];
}

interface Partida {
  id: string;
  modo: 'pc' | 'jugador';
  tipo: TipoJuego; 
  iniciada: boolean;
  mazo: number[];
  cantadas: number[];
  jugadores: Jugador[];
  ganador: number | null; 
  patron: string | null;
  version: string;
}

@Injectable()
export class LoteriaService implements OnModuleDestroy {
  private partidas = new Map<string, Partida>();
  private timers = new Map<string, NodeJS.Timeout>();
  private emitter = new EventEmitter();

  onModuleDestroy() {
    this.timers.forEach(t => clearInterval(t));
  }

  tableros() {
    return TABLEROS.map((matriz, id) => ({ id, matriz }));
  }

  
  crear(
    userId: number,
    modo: 'pc' | 'jugador',
    tableroId: number,
    tipo?: TipoJuego,
  ) {
    this.validarTablero(tableroId);
    const mazo = CARTAS.map(c => c.id).sort(() => Math.random() - 0.5);

    const p: Partida = {
      id: randomUUID().slice(0, 6).toUpperCase(),
      modo,
      tipo: tipo && TIPOS.includes(tipo) ? tipo : 'llena', 
      iniciada: false,
      mazo,
      cantadas: [],
      jugadores: [this.nuevoJugador(userId, tableroId)],
      ganador: null,
      patron: null,
      version: '',
    };

    if (modo === 'pc') {
      const otros = TABLEROS.map((_, i) => i).filter(i => i !== tableroId);
      const tPc = otros[Math.floor(Math.random() * otros.length)];
      p.jugadores.push(this.nuevoJugador(PC_ID, tPc));
      p.iniciada = true;
    }

    this.partidas.set(p.id, p);
    this.actualizar(p);
    if (p.iniciada) this.arrancarCanto(p);
    return this.vista(p, userId);
  }

  unirse(id: string, userId: number, tableroId: number) {
    this.validarTablero(tableroId);
    const p = this.get(id);
    if (p.modo !== 'jugador' || p.jugadores.length >= 2) {
      throw new ForbiddenException('No puedes unirte a esta partida');
    }
    if (p.jugadores.some(j => j.userId === userId)) {
      throw new ForbiddenException('Ya estás en esta partida');
    }

    if (p.jugadores.some(j => j.tableroId === tableroId)) {
      throw new ForbiddenException(
        `El tablero ${tableroId + 1} ya lo eligió el otro jugador, elige otro`,
      );
    }
    p.jugadores.push(this.nuevoJugador(userId, tableroId));
    p.iniciada = true;
    this.actualizar(p);
    this.arrancarCanto(p);
    return this.vista(p, userId);
  }

  marcar(id: string, userId: number, fila: number, col: number) {
    const p = this.get(id);
    const j = this.jugador(p, userId);
    if (p.ganador !== null) throw new ForbiddenException('La partida ya terminó');

    const carta = TABLEROS[j.tableroId]?.[fila]?.[col];
    if (carta === undefined) throw new ForbiddenException('Casilla inválida');
    if (!p.cantadas.includes(carta)) {
      throw new ForbiddenException('Esa carta todavía no ha salido');
    }
    j.marcadas[fila][col] = true;
    this.actualizar(p);
    return this.vista(p, userId);
  }

  reclamar(id: string, userId: number) {
    const p = this.get(id);
    const j = this.jugador(p, userId);
    if (p.ganador !== null) throw new ForbiddenException('La partida ya terminó');

    const patron = this.validarPatron(j.marcadas, p.tipo);
    if (!patron) {
      throw new ForbiddenException(
        `Aún no cumples: en esta partida se gana con ${NOMBRE_TIPO[p.tipo]}`,
      );
    }

    this.terminar(p, userId, patron);
    return { ganaste: true, patron };
  }

  private arrancarCanto(p: Partida) {
    if (this.timers.has(p.id)) return;
    const t = setInterval(() => this.tick(p.id), INTERVALO_MS);
    this.timers.set(p.id, t);
  }

  private detenerCanto(id: string) {
    const t = this.timers.get(id);
    if (t) clearInterval(t);
    this.timers.delete(id);
  }

  private tick(id: string) {
    const p = this.partidas.get(id);
    if (!p || p.ganador !== null || p.cantadas.length >= p.mazo.length) {
      this.detenerCanto(id);
      return;
    }

    const carta = p.mazo[p.cantadas.length];
    p.cantadas.push(carta);

    
    if (p.modo === 'pc') {
      const pc = p.jugadores.find(j => j.userId === PC_ID);
      if (pc) {
        TABLEROS[pc.tableroId].forEach((fila, f) =>
          fila.forEach((c, col) => {
            if (c === carta) pc.marcadas[f][col] = true;
          }),
        );
        
        const patron = this.validarPatron(pc.marcadas, p.tipo);
        if (patron) {
          this.terminar(p, PC_ID, patron);
          return;
        }
      }
    }

    this.actualizar(p);
  }

  private terminar(p: Partida, ganador: number, patron: string) {
    p.ganador = ganador;
    p.patron = patron;
    this.detenerCanto(p.id);
    this.actualizar(p);
  }

  // NUEVO: valida únicamente el patrón del tipo de juego
  private validarPatron(m: boolean[][], tipo: TipoJuego): string | null {
    const n = m.length;
    let cumple = false;

    switch (tipo) {
      case 'llena':
        cumple = m.every(f => f.every(Boolean));
        break;
      case 'horizontal':
        cumple = m.some(f => f.every(Boolean));
        break;
      case 'vertical':
        cumple = Array.from({ length: n }, (_, c) => c).some(c =>
          m.every(f => f[c]),
        );
        break;
      case 'diagonal':
        cumple =
          m.every((f, i) => f[i]) || m.every((f, i) => f[n - 1 - i]);
        break;
    }

    return cumple ? NOMBRE_TIPO[tipo] : null;
  }



  esperarCambio(id: string, userId: number, versionCliente?: string) {
    const p = this.get(id);
    this.jugador(p, userId);
    if (versionCliente !== p.version) {
      return Promise.resolve(this.vista(p, userId));
    }
    return new Promise(resolve => {
      const evento = `partida:${id}`;
      const handler = () => {
        clearTimeout(t);
        resolve(this.vista(this.get(id), userId));
      };
      const t = setTimeout(() => {
        this.emitter.off(evento, handler);
        resolve(this.vista(this.get(id), userId)); 
      }, 25000);
      this.emitter.once(evento, handler);
    });
  }

  private actualizar(p: Partida) {
    p.version = createHash('sha1')
      .update(JSON.stringify([p.cantadas, p.jugadores, p.ganador, p.iniciada]))
      .digest('hex');
    this.emitter.emit(`partida:${p.id}`);
  }

  
  private nuevoJugador(userId: number, tableroId: number): Jugador {
    return {
      userId,
      tableroId,
      marcadas: Array.from({ length: 4 }, () => Array(4).fill(false)),
    };
  }

  private validarTablero(tableroId: number) {
    if (!TABLEROS[tableroId]) throw new NotFoundException('Ese tablero no existe');
  }

  private get(id: string) {
    const p = this.partidas.get(id);
    if (!p) throw new NotFoundException('La partida no existe');
    return p;
  }

  private jugador(p: Partida, userId: number) {
    const j = p.jugadores.find(x => x.userId === userId);
    if (!j) throw new ForbiddenException('No juegas en esta partida');
    return j;
  }

  private vista(p: Partida, userId: number) {
    const yo = this.jugador(p, userId);
    return {
      id: p.id,
      modo: p.modo,
      tipo: p.tipo, 
      iniciada: p.iniciada,
      version: p.version,
      cantadas: p.cantadas,
      ultimaCarta: p.cantadas[p.cantadas.length - 1] ?? null,
      ganador: p.ganador, 
      patron: p.patron,
      miTablero: {
        id: yo.tableroId,
        matriz: TABLEROS[yo.tableroId],
        marcadas: yo.marcadas,
      },
    };
  }
}