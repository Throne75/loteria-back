import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { LoteriaModule } from './loteria/loteria.module.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root',
      password: '1234',
      database: 'loteria',
      autoLoadEntities: true,
      synchronize: true, 
    }),
    AuthModule,
    LoteriaModule,
  ],
})
export class AppModule {}