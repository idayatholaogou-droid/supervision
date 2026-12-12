var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AlertesService_1;
var _a;
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import pg from 'pg';
import { POOL_SUPERVISION } from '../database/database.constants.js';
let AlertesService = AlertesService_1 = class AlertesService {
    supervision;
    logger = new Logger(AlertesService_1.name);
    enCours = false;
    constructor(supervision) {
        this.supervision = supervision;
    }
    async evaluer() {
        if (this.enCours)
            return;
        this.enCours = true;
        try {
            const mesures = await this.supervision.query(`SELECT DISTINCT ON (me.instance_id, me.metrique_id)
                me.instance_id, me.metrique_id, me.valeur,
                m.libelle, m.unite, m.sens,
                m.seuil_avertissement, m.seuil_critique
         FROM mesure me
         JOIN metrique m ON m.id = me.metrique_id
         ORDER BY me.instance_id, me.metrique_id, me.releve_le DESC`);
            const ouvertes = await this.supervision.query(`SELECT id, instance_id, metrique_id, gravite
         FROM alerte WHERE statut = 'OUVERTE'`);
            const ouvertesParCle = new Map();
            for (const a of ouvertes.rows) {
                ouvertesParCle.set(`${a.instance_id}-${a.metrique_id}`, {
                    id: a.id,
                    gravite: a.gravite,
                });
            }
            const aResoudre = [];
            for (const m of mesures.rows) {
                const cle = `${m.instance_id}-${m.metrique_id}`;
                const ouverte = ouvertesParCle.get(cle);
                const depassement = this.determinerGravite(m);
                if (!depassement) {
                    if (ouverte)
                        aResoudre.push(ouverte.id);
                    continue;
                }
                if (ouverte?.gravite === depassement.gravite)
                    continue;
                if (ouverte)
                    aResoudre.push(ouverte.id);
                const message = `${m.libelle} : ${Number(m.valeur).toFixed(2)} ${m.unite ?? ''} (seuil ${depassement.seuil})`.replace(/\s+\(/, ' (');
                await this.supervision.query(`INSERT INTO alerte (instance_id, metrique_id, gravite, valeur, message)
           VALUES ($1, $2, $3, $4, $5)`, [m.instance_id, m.metrique_id, depassement.gravite, m.valeur, message]);
                this.logger.warn(`[${depassement.gravite}] ${message}`);
            }
            if (aResoudre.length > 0) {
                await this.supervision.query(`UPDATE alerte SET statut = 'RESOLUE', resolue_le = now()
           WHERE id = ANY($1::bigint[])`, [aResoudre]);
                this.logger.log(`${aResoudre.length} alerte(s) résolue(s)`);
            }
        }
        catch (erreur) {
            this.logger.error(`Échec de l'évaluation : ${erreur.message}`);
        }
        finally {
            this.enCours = false;
        }
    }
    determinerGravite(m) {
        const valeur = Number(m.valeur);
        const depasse = (seuil) => seuil !== null &&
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
};
__decorate([
    Interval(30_000),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AlertesService.prototype, "evaluer", null);
AlertesService = AlertesService_1 = __decorate([
    Injectable(),
    __param(0, Inject(POOL_SUPERVISION)),
    __metadata("design:paramtypes", [typeof (_a = typeof pg !== "undefined" && pg.Pool) === "function" ? _a : Object])
], AlertesService);
export { AlertesService };
//# sourceMappingURL=alertes.service.js.map