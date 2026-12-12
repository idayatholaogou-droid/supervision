import {
  BadRequestException,
  Controller,
  DefaultValuePipe,
  Get,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { ApiService } from './api.service.js';

const LIMITE_MAX = 1000;

@Controller('api')
export class ApiController {
  constructor(private readonly api: ApiService) {}

  @Get('instances')
  instances() {
    return this.api.instances();
  }

  @Get('mesures/dernieres')
  dernieres(@Query('instanceId', ParseIntPipe) instanceId: number) {
    return this.api.dernieresMesures(instanceId);
  }

  @Get('mesures/historique')
  historique(
    @Query('instanceId', ParseIntPipe) instanceId: number,
    @Query('metrique') metrique: string,
    @Query('limite', new DefaultValuePipe(100), ParseIntPipe) limite: number,
  ) {
    if (!metrique) {
      throw new BadRequestException('Le paramètre « metrique » est obligatoire');
    }
    return this.api.historique(instanceId, metrique, this.borner(limite));
  }

  @Get('alertes')
  alertes(
    @Query('statut') statut: string | undefined,
    @Query('limite', new DefaultValuePipe(50), ParseIntPipe) limite: number,
  ) {
    if (statut && !['OUVERTE', 'RESOLUE'].includes(statut)) {
      throw new BadRequestException('Le statut doit être OUVERTE ou RESOLUE');
    }
    return this.api.alertes(statut, this.borner(limite));
  }

  // Limite comprise entre 1 et LIMITE_MAX
  private borner(limite: number): number {
    return Math.min(Math.max(limite, 1), LIMITE_MAX);
  }
}