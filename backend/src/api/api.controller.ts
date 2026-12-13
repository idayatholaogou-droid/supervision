import {
  BadRequestException,
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../securite/admin.guard.js';
import { ApiService, type NouvelleInstance } from './api.service.js';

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

  @Post('instances')
  @UseGuards(AdminGuard)
  creer(@Body() corps: unknown) {
    return this.api.creerInstance(this.validerInstance(corps));
  }

  @Delete('instances/:id')
  @UseGuards(AdminGuard)
  supprimer(@Param('id', ParseIntPipe) id: number) {
    return this.api.supprimerInstance(id);
  }

  private validerInstance(corps: unknown): NouvelleInstance {
    const c = (corps ?? {}) as Record<string, unknown>;
    const texte = (cle: string): string => {
      const v = c[cle];
      if (typeof v !== 'string' || v.trim() === '' || v.length > 255) {
        throw new BadRequestException(`Champ « ${cle} » invalide ou manquant`);
      }
      return v.trim();
    };
    const port = Number(c.port ?? 5432);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new BadRequestException('Le port doit être un entier entre 1 et 65535');
    }
    if (typeof c.mot_de_passe !== 'string') {
      throw new BadRequestException('Champ « mot_de_passe » manquant');
    }
    return {
      nom: texte('nom'),
      hote: texte('hote'),
      port,
      nom_base: texte('nom_base'),
      utilisateur: texte('utilisateur'),
      mot_de_passe: c.mot_de_passe,
    };
  }

  private borner(limite: number): number {
    return Math.min(Math.max(limite, 1), LIMITE_MAX);
  }
}