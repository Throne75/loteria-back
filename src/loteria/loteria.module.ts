import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { LoteriaController } from './loteria.controller.js';
import { LoteriaService } from './loteria.service.js';

@Module({
  imports: [AuthModule],
  controllers: [LoteriaController],
  providers: [LoteriaService],
})
export class LoteriaModule {}