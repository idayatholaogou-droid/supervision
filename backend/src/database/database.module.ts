import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pg from 'pg';
import { POOL_CIBLE, POOL_SUPERVISION } from './database.constants.js';
import { SanteController } from './sante.controller.js';

function creerPool(config: ConfigService, prefixe: string): pg.Pool {
  return new pg.Pool({
    host: config.get<string>(`${prefixe}_HOST`),
    port: Number(config.get<string>(`${prefixe}_PORT`)),
    database: config.get<string>(`${prefixe}_NAME`),
    user: config.get<string>(`${prefixe}_USER`),
    password: config.get<string>(`${prefixe}_PASSWORD`),
  });
}

@Global()
@Module({
  controllers: [SanteController],
  providers: [
    {
      provide: POOL_SUPERVISION,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => creerPool(config, 'SUPERVISION_DB'),
    },
    {
      provide: POOL_CIBLE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => creerPool(config, 'CIBLE_DB'),
    },
  ],
  exports: [POOL_SUPERVISION, POOL_CIBLE],
})
export class DatabaseModule {}