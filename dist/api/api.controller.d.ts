import { ApiService } from './api.service.js';
export declare class ApiController {
    private readonly api;
    constructor(api: ApiService);
    instances(): unknown;
    dernieres(instanceId: number): unknown;
    historique(instanceId: number, metrique: string, limite: number): unknown;
    alertes(statut: string | undefined, limite: number): unknown;
    private borner;
}
