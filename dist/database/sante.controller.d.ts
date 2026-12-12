import pg from 'pg';
export declare class SanteController {
    private readonly supervision;
    private readonly cible;
    constructor(supervision: pg.Pool, cible: pg.Pool);
    verifier(): unknown;
}
