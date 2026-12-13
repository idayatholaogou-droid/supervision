import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import pg from 'pg';
import { POOL_SUPERVISION } from '../database/database.constants.js';
import { ChiffrementService } from '../securite/chiffrement.service.js';
import { REQUETES_METRIQUES } from './requetes-metriques.js';

interface InstanceSurveillee {
  id: number;
  nom: string;
  hote: string;
  port: number;
  nom_base: string;
  utilisateur: string;
  variable_mdp: string | null;
  mot_de_passe_chiffre: string | null;
}

interface Metrique {
  id: number;
  code: string;
}

@Injectable()
export class CollecteurService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CollecteurService.name);
  private readonly pools = new Map<number, pg.Pool>();
  private enCours = false;

  constructor(
    @Inject(POOL_SUPERVISION) private readonly supervision: pg.Pool,
    private readonly config: ConfigService,
    private readonly chiffrement: ChiffrementService,
  ) {}

  async onModuleInit() {
    await this.enregistrerCibleParDefaut();
    await this.collecter();
  }

  async onModuleDestroy() {
    await Promise.all([...this.pools.values()].map((pool) => pool.end()));
  }

  private async enregistrerCibleParDefaut() {
    const nomBase = this.config.get<string>('CIBLE_DB_NAME');
    const resultat = await this.supervision.query(
      `INSERT INTO instance (nom, hote, port, nom_base, utilisateur, variable_mdp)
       VALUES ($1, $2, $3, $4, $5, 'CIBLE_DB_PASSWORD')
       ON CONFLICT (nom) DO UPDATE
         SET hote = EXCLUDED.hote,
             port = EXCLUDED.port,
             nom_base = EXCLUDED.nom_base,
             utilisateur = EXCLUDED.utilisateur,
             variable_mdp = COALESCE(instance.variable_mdp, EXCLUDED.variable_mdp)
       RETURNING id`,
      [
        nomBase,
        this.config.get<string>('CIBLE_DB_HOST'),
        Number(this.config.get<string>('CIBLE_DB_PORT')),
        nomBase,
        this.config.get<string>('CIBLE_DB_USER'),
      ],
    );
    this.logger.log(`Instance par défaut enregistrée (id ${resultat.rows[0].id})`);
  }

  private poolPour(instance: InstanceSurveillee): pg.Pool {
    let pool = this.pools.get(instance.id);
    if (!pool) {
      let motDePasse: string | undefined;
      if (instance.mot_de_passe_chiffre) {
        motDePasse = this.chiffrement.dechiffrer(instance.mot_de_passe_chiffre);
      } else if (instance.variable_mdp) {
        motDePasse = this.config.get<string>(instance.variable_mdp);
      }
      if (motDePasse === undefined) {
        throw new Error('mot de passe introuvable (ni enregistré, ni dans le .env)');
      }
      pool = new pg.Pool({
        host: instance.hote,
        port: instance.port,
        database: instance.nom_base,
        user: instance.utilisateur,
        password: motDePasse,
        max: 2,
        connectionTimeoutMillis: 5000,
      });
      pool.on('error', (erreur) =>
        this.logger.warn(`[${instance.nom}] connexion inactive perdue : ${erreur.message}`),
      );
      this.pools.set(instance.id, pool);
    }
    return pool;
  }

  @Interval(30_000)
  async collecter() {
    if (this.enCours) return; 
    this.enCours = true;
    try {
      const [instances, metriques] = await Promise.all([
        this.supervision.query<InstanceSurveillee>(
          `SELECT id, nom, hote, port, nom_base, utilisateur, variable_mdp, mot_de_passe_chiffre
           FROM instance WHERE actif`,
        ),
        this.supervision.query<Metrique>('SELECT id, code FROM metrique'),
      ]);

      const idsActifs = new Set(instances.rows.map((i) => i.id));
      for (const [id, pool] of this.pools) {
        if (!idsActifs.has(id)) {
          void pool.end().catch(() => undefined);
          this.pools.delete(id);
        }
      }

      await Promise.allSettled(
        instances.rows.map((i) => this.collecterInstance(i, metriques.rows)),
      );
    } catch (erreur) {
      this.logger.error(`Échec de la collecte : ${(erreur as Error).message}`);
    } finally {
      this.enCours = false;
    }
  }

  private async collecterInstance(instance: InstanceSurveillee, metriques: Metrique[]) {
    try {
      const pool = this.poolPour(instance);
      await pool.query('SELECT 1'); 

      const ids: number[] = [];
      const valeurs: number[] = [];

      for (const { id, code } of metriques) {
        const sql = REQUETES_METRIQUES[code];
        if (!sql) continue; 
        try {
          const res = await pool.query(sql);
          const valeur = res.rows[0]?.valeur;
          if (valeur !== null && valeur !== undefined) {
            ids.push(id);
            valeurs.push(Number(valeur));
          }
        } catch (erreur) {
          this.logger.warn(`[${instance.nom}] métrique « ${code} » ignorée : ${(erreur as Error).message}`);
        }
      }

      if (ids.length > 0) {
        await this.supervision.query(
          `INSERT INTO mesure (instance_id, metrique_id, valeur)
           SELECT $1, unnest($2::int[]), unnest($3::float8[])`,
          [instance.id, ids, valeurs],
        );
      }
      this.logger.log(`[${instance.nom}] ${ids.length} mesures enregistrées`);
    } catch (erreur) {
      this.logger.warn(`[${instance.nom}] collecte impossible : ${(erreur as Error).message}`);
    }
  }
}