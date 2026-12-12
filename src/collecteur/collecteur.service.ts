import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import pg from 'pg';
import {
  POOL_CIBLE,
  POOL_SUPERVISION,
} from '../database/database.constants.js';
import { REQUETES_METRIQUES } from './requetes-metriques.js';

@Injectable()
export class CollecteurService implements OnModuleInit {
  private readonly logger = new Logger(CollecteurService.name);
  private instanceId!: number;
  private enCours = false;

  constructor(
    @Inject(POOL_SUPERVISION) private readonly supervision: pg.Pool,
    @Inject(POOL_CIBLE) private readonly cible: pg.Pool,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    const nomBase = this.config.get<string>('CIBLE_DB_NAME');
    const resultat = await this.supervision.query(
      `INSERT INTO instance (nom, hote, port, nom_base, utilisateur)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (nom) DO UPDATE
         SET hote = EXCLUDED.hote,
             port = EXCLUDED.port,
             nom_base = EXCLUDED.nom_base,
             utilisateur = EXCLUDED.utilisateur
       RETURNING id`,
      [
        nomBase,
        this.config.get<string>('CIBLE_DB_HOST'),
        Number(this.config.get<string>('CIBLE_DB_PORT')),
        nomBase,
        this.config.get<string>('CIBLE_DB_USER'),
      ],
    );
    this.instanceId = resultat.rows[0].id;
    this.logger.log(`Instance surveillée enregistrée (id ${this.instanceId})`);
    await this.collecter();
  }

  @Interval(30_000)
  async collecter() {
    if (this.enCours) return; 
    this.enCours = true;
    try {
      const metriques = await this.supervision.query(
        'SELECT id, code FROM metrique',
      );
      const ids: number[] = [];
      const valeurs: number[] = [];

      for (const { id, code } of metriques.rows) {
        const sql = REQUETES_METRIQUES[code];
        if (!sql) continue; 
        try {
          const res = await this.cible.query(sql);
          const valeur = res.rows[0]?.valeur;
          if (valeur !== null && valeur !== undefined) {
            ids.push(id);
            valeurs.push(Number(valeur));
          }
        } catch (erreur) {
          this.logger.warn(`Métrique « ${code} » ignorée : ${(erreur as Error).message}`);
        }
      }

      if (ids.length > 0) {
        await this.supervision.query(
          `INSERT INTO mesure (instance_id, metrique_id, valeur)
           SELECT $1, unnest($2::int[]), unnest($3::float8[])`,
          [this.instanceId, ids, valeurs],
        );
      }
      this.logger.log(`Collecte terminée : ${ids.length} mesures enregistrées`);
    } catch (erreur) {
      this.logger.error(`Échec de la collecte : ${(erreur as Error).message}`);
    } finally {
      this.enCours = false;
    }
  }
}