import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { CARTAS } from './cartas.data.js';
import { LoteriaService, TipoJuego } from './loteria.service.js';

@UseGuards(AuthGuard)
@Controller()
export class LoteriaController {
  constructor(private loteria: LoteriaService) {}

  @Get('cartas')
  cartas() {
    return CARTAS;
  }

  @Get('tableros')
  tableros() {
    return this.loteria.tableros();
  }

  @Post('partidas')
  crear(
    @Req() req: any,
    @Body() body: { modo: 'pc' | 'jugador'; tableroId: number; tipo?: TipoJuego },
  ) {
    return this.loteria.crear(
      req.user.userId,
      body.modo,
      body.tableroId,
      body.tipo,
    );
  }

  @Post('partidas/:id/unirse')
  unirse(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { tableroId: number },
  ) {
    return this.loteria.unirse(id, req.user.userId, body.tableroId);
  }

  @Post('partidas/:id/marcar')
  marcar(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { fila: number; col: number },
  ) {
    return this.loteria.marcar(id, req.user.userId, body.fila, body.col);
  }

  @Post('partidas/:id/ganar')
  ganar(@Req() req: any, @Param('id') id: string) {
    return this.loteria.reclamar(id, req.user.userId);
  }

  // Long polling
  @Get('partidas/:id/estado')
  estado(
    @Req() req: any,
    @Param('id') id: string,
    @Query('version') version?: string,
  ) {
    return this.loteria.esperarCambio(id, req.user.userId, version);
  }
}