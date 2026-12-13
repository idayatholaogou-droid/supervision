import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import pg from 'pg';
import { POOL_SUPERVISION } from '../database/database.constants.js';
import { ChiffrementService } from '../securite/chiffrement.service.js';

export interface NouvelleInstance {
  nom: string;
  hote: string;
  port: number;
  nom_base: string;
  utilisateur: string;
  mot_de_passe: string;
}

@Injectable()
export class ApiService {
  constructor(
    @Inject(POOL_SUPERVISION) private readonly supervision: pg.Pool,
    private readonly chiffrement: ChiffrementService,
  ) {}

  async instances() {
    const res = await this.supervision.query(
      `SELECT i.id, i.nom, i.hote, i.port, i.nom_base, i.actif,
              (SELECT max(releve_le) FROM mesure WHERE instance_id = i.id)
                AS derniere_collecte
       FROM instance i
       ORDER BY i.id`,
    );
    return res.rows;
  }

  async dernieresMesures(instanceId: number) {
    const res = await this.supervision.query(
      `SELECT DISTINCT ON (m.id)
              m.code, m.libelle, m.unite, me.valeur, me.releve_le,
              m.sens, m.seuil_avertissement, m.seuil_critique
       FROM metrique m
       JOIN mesure me ON me.metrique_id = m.id
       WHERE me.instance_id = $1
       ORDER BY m.id, me.releve_le DESC`,
      [instanceId],
    );
    return res.rows;
  }

  async historique(instanceId: number, code: string, limite: number) {
    const res = await this.supervision.query(
      `SELECT me.releve_le, me.valeur
       FROM mesure me
       JOIN metrique m ON m.id = me.metrique_id
       WHERE me.instance_id = $1 AND m.code = $2
       ORDER BY me.releve_le DESC
       LIMIT $3`,
      [instanceId, code, limite],
    );
    return res.rows;
  }

  async alertes(statut: string | undefined, limite: number) {
    const res = await this.supervision.query(
      `SELECT a.id, a.instance_id, m.code AS metrique, a.gravite, a.valeur,
              a.message, a.statut, a.declenchee_le, a.resolue_le
       FROM alerte a
       JOIN metrique m ON m.id = a.metrique_id
       WHERE ($1::text IS NULL OR a.statut = $1)
       ORDER BY a.declenchee_le DESC
       LIMIT $2`,
      [statut ?? null, limite],
    );
    return res.rows;
  }

  async creerInstance(donnees: NouvelleInstance) {
    const test = new pg.Client({
      host: donnees.hote,
      port: donnees.port,
      database: donnees.nom_base,
      user: donnees.utilisateur,
      password: this.chiffrement.dechiffrer(donnees.mot_de_passe),
      connectionTimeoutMillis: 5000,
    });
    try {
      await test.connect();
      await test.query('SELECT 1');
      await test.end();
    } catch (erreur) {
      void test.end().catch(() => undefined);
      throw new BadRequestException(
        `Connexion impossible : ${(erreur as Error).message}`,
      );
    }

    try {
      const res = await this.supervision.query(
        `INSERT INTO instance (nom, hote, port, nom_base, utilisateur, mot_de_passe_chiffre)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, nom, hote, port, nom_base, actif`,
        [
          donnees.nom,
          donnees.hote,
          donnees.port,
          donnees.nom_base,
          donnees.utilisateur,
          this.chiffrement.chiffrer(donnees.mot_de_passe),
        ],
      );
      return res.rows[0];
    } catch (erreur) {
      if ((erreur as { code?: string }).code === '23505') {
        throw new ConflictException('Une instance porte déjà ce nom');
      }
      throw erreur;
    }
  }

  async supprimerInstance(id: number) {
    const res = await this.supervision.query(
      'DELETE FROM instance WHERE id = $1 RETURNING id',
      [id],
    );
    if (res.rowCount === 0) throw new NotFoundException('Instance introuvable');
    return { supprimee: id };
  }
}