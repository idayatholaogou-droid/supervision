import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pg from 'pg';
export declare class CollecteurService implements OnModuleInit {
    private readonly supervision;
    private readonly cible;
    private readonly config;
    private readonly logger;
    private instanceId;
    private enCours;
    constructor(supervision: pg.Pool, cible: pg.Pool, config: ConfigService);
    onModuleInit(): any;
    collecter(): any;
}
