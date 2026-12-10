import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsuariosService } from './usuarios.service.js';

@Injectable()
export class AuthService {
  private tokensInvalidos = new Set<string>();

  constructor(
    private usuarios: UsuariosService,
    private jwt: JwtService,
  ) {}

  async registrar(username: string, password: string) {
    const u = await this.usuarios.crear(username, password);
    return this.firmar(u.id, u.username);
  }

  async login(username: string, password: string) {
    const u = await this.usuarios.validar(username, password);
    if (!u) throw new UnauthorizedException('Usuario o contraseña incorrectos');
    return this.firmar(u.id, u.username);
  }

  logout(token: string) {
    this.tokensInvalidos.add(token);
    return { mensaje: 'Sesión cerrada' };
  }

  estaRevocado(token: string) {
    return this.tokensInvalidos.has(token);
  }

  private async firmar(id: number, username: string) {
    const access_token = await this.jwt.signAsync({ sub: id, username });
    return { access_token, usuario: { id, username } };
  }
}