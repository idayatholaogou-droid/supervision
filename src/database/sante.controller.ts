import { Controller, Get, Inject } from '@nestjs/common';
import pg from 'pg';
import { POOL_CIBLE, POOL_SUPERVISION } from './database.constants.js';

@Controller('sante')
export class SanteController {
  constructor(
    @Inject(POOL_SUPERVISION) private readonly supervision: pg.Pool,
    @Inject(POOL_CIBLE) private readonly cible: pg.Pool,
  ) {}

  @Get()
  async verifier() {
    const metriques = await this.supervision.query(
      'SELECT count(*)::int AS total FROM metrique',
    );
    const version = await this.cible.query('SELECT version()');
    return {
      supervision: { metriques: metriques.rows[0].total },
      cible: { version: version.rows[0].version },
    };
  }
}