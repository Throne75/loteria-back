import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { Usuario } from './usuario.entity.js';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario) private repo: Repository<Usuario>,
  ) {}

  async crear(username: string, password: string): Promise<Usuario> {
    const existe = await this.repo.findOne({ where: { username } });
    if (existe) throw new ConflictException('El usuario ya existe');

    const u = this.repo.create({
      username,
      passwordHash: await bcrypt.hash(password, 10),
    });
    return this.repo.save(u);
  }

  async validar(username: string, password: string) {
    const u = await this.repo.findOne({ where: { username } });
    if (!u) return null;
    return (await bcrypt.compare(password, u.passwordHash)) ? u : null;
  }
}