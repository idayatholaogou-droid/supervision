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
var _a;
import { Inject, Injectable } from '@nestjs/common';
import pg from 'pg';
import { POOL_SUPERVISION } from '../database/database.constants.js';
let ApiService = class ApiService {
    supervision;
    constructor(supervision) {
        this.supervision = supervision;
    }
    async instances() {
        const res = await this.supervision.query(`SELECT i.id, i.nom, i.hote, i.port, i.nom_base, i.actif,
              (SELECT max(releve_le) FROM mesure WHERE instance_id = i.id)
                AS derniere_collecte
       FROM instance i
       ORDER BY i.id`);
        return res.rows;
    }
    async dernieresMesures(instanceId) {
        const res = await this.supervision.query(`SELECT DISTINCT ON (m.id)
              m.code, m.libelle, m.unite, me.valeur, me.releve_le,
              m.sens, m.seuil_avertissement, m.seuil_critique
       FROM metrique m
       JOIN mesure me ON me.metrique_id = m.id
       WHERE me.instance_id = $1
       ORDER BY m.id, me.releve_le DESC`, [instanceId]);
        return res.rows;
    }
    async historique(instanceId, code, limite) {
        const res = await this.supervision.query(`SELECT me.releve_le, me.valeur
       FROM mesure me
       JOIN metrique m ON m.id = me.metrique_id
       WHERE me.instance_id = $1 AND m.code = $2
       ORDER BY me.releve_le DESC
       LIMIT $3`, [instanceId, code, limite]);
        return res.rows;
    }
    async alertes(statut, limite) {
        const res = await this.supervision.query(`SELECT a.id, a.instance_id, m.code AS metrique, a.gravite, a.valeur,
              a.message, a.statut, a.declenchee_le, a.resolue_le
       FROM alerte a
       JOIN metrique m ON m.id = a.metrique_id
       WHERE ($1::text IS NULL OR a.statut = $1)
       ORDER BY a.declenchee_le DESC
       LIMIT $2`, [statut ?? null, limite]);
        return res.rows;
    }
};
ApiService = __decorate([
    Injectable(),
    __param(0, Inject(POOL_SUPERVISION)),
    __metadata("design:paramtypes", [typeof (_a = typeof pg !== "undefined" && pg.Pool) === "function" ? _a : Object])
], ApiService);
export { ApiService };
//# sourceMappingURL=api.service.js.map