import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import pg from 'pg';
import { POOL_SUPERVISION } from '../database/database.constants.js';

type Gravite = 'AVERTISSEMENT' | 'CRITIQUE';

interface DerniereMesure {
  instance_id: number;
  metrique_id: number;
  valeur: number;
  libelle: string;
  unite: string | null;
  sens: 'HAUT' | 'BAS';
  seuil_avertissement: number | null;
  seuil_critique: number | null;
}

@Injectable()
export class AlertesService {
  private readonly logger = new Logger(AlertesService.name);
  private enCours = false;

  constructor(
    @Inject(POOL_SUPERVISION) private readonly supervision: pg.Pool,
  ) {}

  @Interval(30_000)
  async evaluer() {
    if (this.enCours) return;
    this.enCours = true;
    try {
      const mesures = await this.supervision.query<DerniereMesure>(
        `SELECT DISTINCT ON (me.instance_id, me.metrique_id)
                me.instance_id, me.metrique_id, me.valeur,
                m.libelle, m.unite, m.sens,
                m.seuil_avertissement, m.seuil_critique
         FROM mesure me
         JOIN metrique m ON m.id = me.metrique_id
         ORDER BY me.instance_id, me.metrique_id, me.releve_le DESC`,
      );

      const ouvertes = await this.supervision.query(
        `SELECT id, instance_id, metrique_id, gravite
         FROM alerte WHERE statut = 'OUVERTE'`,
      );
      const ouvertesParCle = new Map<string, { id: string; gravite: Gravite }>();
      for (const a of ouvertes.rows) {
        ouvertesParCle.set(`${a.instance_id}-${a.metrique_id}`, {
          id: a.id,
          gravite: a.gravite,
        });
      }

      const aResoudre: string[] = [];

      for (const m of mesures.rows) {
        const cle = `${m.instance_id}-${m.metrique_id}`;
        const ouverte = ouvertesParCle.get(cle);
        const depassement = this.determinerGravite(m);

        if (!depassement) {
          if (ouverte) aResoudre.push(ouverte.id); 
          continue;
        }
        if (ouverte?.gravite === depassement.gravite) continue; 
        if (ouverte) aResoudre.push(ouverte.id); 

        const message = `${m.libelle} : ${Number(m.valeur).toFixed(2)} ${m.unite ?? ''} (seuil ${depassement.seuil})`.replace(/\s+\(/, ' (');
        await this.supervision.query(
          `INSERT INTO alerte (instance_id, metrique_id, gravite, valeur, message)
           VALUES ($1, $2, $3, $4, $5)`,
          [m.instance_id, m.metrique_id, depassement.gravite, m.valeur, message],
        );
        this.logger.warn(`[${depassement.gravite}] ${message}`);
      }

      if (aResoudre.length > 0) {
        await this.supervision.query(
          `UPDATE alerte SET statut = 'RESOLUE', resolue_le = now()
           WHERE id = ANY($1::bigint[])`,
          [aResoudre],
        );
        this.logger.log(`${aResoudre.length} alerte(s) résolue(s)`);
      }
    } catch (erreur) {
      this.logger.error(`Échec de l'évaluation : ${(erreur as Error).message}`);
    } finally {
      this.enCours = false;
    }
  }

  private determinerGravite(
    m: DerniereMesure,
  ): { gravite: Gravite; seuil: number } | null {
    const valeur = Number(m.valeur);
    const depasse = (seuil: number | null): seuil is number =>
      seuil !== null &&
      seuil !== undefined &&
      (m.sens === 'HAUT' ? valeur >= Number(seuil) : valeur <= Number(seuil));

    if (depasse(m.seuil_critique)) {
      return { gravite: 'CRITIQUE', seuil: Number(m.seuil_critique) };
    }
    if (depasse(m.seuil_avertissement)) {
      return { gravite: 'AVERTISSEMENT', seuil: Number(m.seuil_avertissement) };
    }
    return null;
  }
}