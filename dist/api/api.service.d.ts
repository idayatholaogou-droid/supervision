import pg from 'pg';
export declare class ApiService {
    private readonly supervision;
    constructor(supervision: pg.Pool);
    instances(): unknown;
    dernieresMesures(instanceId: number): unknown;
    historique(instanceId: number, code: string, limite: number): unknown;
    alertes(statut: string | undefined, limite: number): unknown;
}
