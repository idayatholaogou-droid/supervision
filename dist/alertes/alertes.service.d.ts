import pg from 'pg';
export declare class AlertesService {
    private readonly supervision;
    private readonly logger;
    private enCours;
    constructor(supervision: pg.Pool);
    evaluer(): any;
    private determinerGravite;
}
