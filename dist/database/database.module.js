var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pg from 'pg';
import { POOL_CIBLE, POOL_SUPERVISION } from './database.constants.js';
import { SanteController } from './sante.controller.js';
function creerPool(config, prefixe) {
    return new pg.Pool({
        host: config.get(`${prefixe}_HOST`),
        port: Number(config.get(`${prefixe}_PORT`)),
        database: config.get(`${prefixe}_NAME`),
        user: config.get(`${prefixe}_USER`),
        password: config.get(`${prefixe}_PASSWORD`),
    });
}
let DatabaseModule = class DatabaseModule {
};
DatabaseModule = __decorate([
    Global(),
    Module({
        controllers: [SanteController],
        providers: [
            {
                provide: POOL_SUPERVISION,
                inject: [ConfigService],
                useFactory: (config) => creerPool(config, 'SUPERVISION_DB'),
            },
            {
                provide: POOL_CIBLE,
                inject: [ConfigService],
                useFactory: (config) => creerPool(config, 'CIBLE_DB'),
            },
        ],
        exports: [POOL_SUPERVISION, POOL_CIBLE],
    })
], DatabaseModule);
export { DatabaseModule };
//# sourceMappingURL=database.module.js.map