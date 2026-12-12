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
import { BadRequestException, Controller, DefaultValuePipe, Get, ParseIntPipe, Query, } from '@nestjs/common';
import { ApiService } from './api.service.js';
const LIMITE_MAX = 1000;
let ApiController = class ApiController {
    api;
    constructor(api) {
        this.api = api;
    }
    instances() {
        return this.api.instances();
    }
    dernieres(instanceId) {
        return this.api.dernieresMesures(instanceId);
    }
    historique(instanceId, metrique, limite) {
        if (!metrique) {
            throw new BadRequestException('Le paramètre « metrique » est obligatoire');
        }
        return this.api.historique(instanceId, metrique, this.borner(limite));
    }
    alertes(statut, limite) {
        if (statut && !['OUVERTE', 'RESOLUE'].includes(statut)) {
            throw new BadRequestException('Le statut doit être OUVERTE ou RESOLUE');
        }
        return this.api.alertes(statut, this.borner(limite));
    }
    borner(limite) {
        return Math.min(Math.max(limite, 1), LIMITE_MAX);
    }
};
__decorate([
    Get('instances'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ApiController.prototype, "instances", null);
__decorate([
    Get('mesures/dernieres'),
    __param(0, Query('instanceId', ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], ApiController.prototype, "dernieres", null);
__decorate([
    Get('mesures/historique'),
    __param(0, Query('instanceId', ParseIntPipe)),
    __param(1, Query('metrique')),
    __param(2, Query('limite', new DefaultValuePipe(100), ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, String, Number]),
    __metadata("design:returntype", void 0)
], ApiController.prototype, "historique", null);
__decorate([
    Get('alertes'),
    __param(0, Query('statut')),
    __param(1, Query('limite', new DefaultValuePipe(50), ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], ApiController.prototype, "alertes", null);
ApiController = __decorate([
    Controller('api'),
    __metadata("design:paramtypes", [ApiService])
], ApiController);
export { ApiController };
//# sourceMappingURL=api.controller.js.map