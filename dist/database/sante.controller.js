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
var _a, _b;
import { Controller, Get, Inject } from '@nestjs/common';
import pg from 'pg';
import { POOL_CIBLE, POOL_SUPERVISION } from './database.constants.js';
let SanteController = class SanteController {
    supervision;
    cible;
    constructor(supervision, cible) {
        this.supervision = supervision;
        this.cible = cible;
    }
    async verifier() {
        const metriques = await this.supervision.query('SELECT count(*)::int AS total FROM metrique');
        const version = await this.cible.query('SELECT version()');
        return {
            supervision: { metriques: metriques.rows[0].total },
            cible: { version: version.rows[0].version },
        };
    }
};
__decorate([
    Get(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SanteController.prototype, "verifier", null);
SanteController = __decorate([
    Controller('sante'),
    __param(0, Inject(POOL_SUPERVISION)),
    __param(1, Inject(POOL_CIBLE)),
    __metadata("design:paramtypes", [typeof (_a = typeof pg !== "undefined" && pg.Pool) === "function" ? _a : Object, typeof (_b = typeof pg !== "undefined" && pg.Pool) === "function" ? _b : Object])
], SanteController);
export { SanteController };
//# sourceMappingURL=sante.controller.js.map