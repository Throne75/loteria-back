import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private auth: AuthService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers['authorization'] ?? '';
    const [tipo, token] = header.split(' ');

    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Falta el token');
    }
    if (this.auth.estaRevocado(token)) {
      throw new UnauthorizedException('La sesión ya fue cerrada');
    }
    try {
      const payload = await this.jwt.verifyAsync(token);
      req.user = { userId: payload.sub, username: payload.username };
      req.token = token;
      return true;
    } catch {
      throw new UnauthorizedException('Token inválido o expirado');
    }
  }
}