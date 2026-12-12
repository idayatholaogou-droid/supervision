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
var CollecteurService_1;
var _a, _b, _c;
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import pg from 'pg';
import { POOL_CIBLE, POOL_SUPERVISION, } from '../database/database.constants.js';
import { REQUETES_METRIQUES } from './requetes-metriques.js';
let CollecteurService = CollecteurService_1 = class CollecteurService {
    supervision;
    cible;
    config;
    logger = new Logger(CollecteurService_1.name);
    instanceId;
    enCours = false;
    constructor(supervision, cible, config) {
        this.supervision = supervision;
        this.cible = cible;
        this.config = config;
    }
    async onModuleInit() {
        const nomBase = this.config.get('CIBLE_DB_NAME');
        const resultat = await this.supervision.query(`INSERT INTO instance (nom, hote, port, nom_base, utilisateur)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (nom) DO UPDATE
         SET hote = EXCLUDED.hote,
             port = EXCLUDED.port,
             nom_base = EXCLUDED.nom_base,
             utilisateur = EXCLUDED.utilisateur
       RETURNING id`, [
            nomBase,
            this.config.get('CIBLE_DB_HOST'),
            Number(this.config.get('CIBLE_DB_PORT')),
            nomBase,
            this.config.get('CIBLE_DB_USER'),
        ]);
        this.instanceId = resultat.rows[0].id;
        this.logger.log(`Instance surveillée enregistrée (id ${this.instanceId})`);
        await this.collecter();
    }
    async collecter() {
        if (this.enCours)
            return;
        this.enCours = true;
        try {
            const metriques = await this.supervision.query('SELECT id, code FROM metrique');
            const ids = [];
            const valeurs = [];
            for (const { id, code } of metriques.rows) {
                const sql = REQUETES_METRIQUES[code];
                if (!sql)
                    continue;
                try {
                    const res = await this.cible.query(sql);
                    const valeur = res.rows[0]?.valeur;
                    if (valeur !== null && valeur !== undefined) {
                        ids.push(id);
                        valeurs.push(Number(valeur));
                    }
                }
                catch (erreur) {
                    this.logger.warn(`Métrique « ${code} » ignorée : ${erreur.message}`);
                }
            }
            if (ids.length > 0) {
                await this.supervision.query(`INSERT INTO mesure (instance_id, metrique_id, valeur)
           SELECT $1, unnest($2::int[]), unnest($3::float8[])`, [this.instanceId, ids, valeurs]);
            }
            this.logger.log(`Collecte terminée : ${ids.length} mesures enregistrées`);
        }
        catch (erreur) {
            this.logger.error(`Échec de la collecte : ${erreur.message}`);
        }
        finally {
            this.enCours = false;
        }
    }
};
__decorate([
    Interval(30_000),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], CollecteurService.prototype, "collecter", null);
CollecteurService = CollecteurService_1 = __decorate([
    Injectable(),
    __param(0, Inject(POOL_SUPERVISION)),
    __param(1, Inject(POOL_CIBLE)),
    __metadata("design:paramtypes", [typeof (_a = typeof pg !== "undefined" && pg.Pool) === "function" ? _a : Object, typeof (_b = typeof pg !== "undefined" && pg.Pool) === "function" ? _b : Object, typeof (_c = typeof ConfigService !== "undefined" && ConfigService) === "function" ? _c : Object])
], CollecteurService);
export { CollecteurService };
//# sourceMappingURL=collecteur.service.js.map