export const REQUETES_METRIQUES = {
    connexions_pct: `
    SELECT (count(*) * 100.0 / current_setting('max_connections')::int)::float8 AS valeur
    FROM pg_stat_activity
    WHERE backend_type = 'client backend'`,
    sessions_actives: `
    SELECT count(*)::float8 AS valeur
    FROM pg_stat_activity
    WHERE state = 'active'
      AND backend_type = 'client backend'
      AND pid <> pg_backend_pid()`,
    requetes_longues: `
    SELECT count(*)::float8 AS valeur
    FROM pg_stat_activity
    WHERE state = 'active'
      AND pid <> pg_backend_pid()
      AND now() - query_start > interval '60 seconds'`,
    sessions_bloquees: `
    SELECT count(*)::float8 AS valeur
    FROM pg_stat_activity
    WHERE cardinality(pg_blocking_pids(pid)) > 0`,
    cache_hit_ratio: `
    SELECT COALESCE(100.0 * blks_hit / NULLIF(blks_hit + blks_read, 0), 100)::float8 AS valeur
    FROM pg_stat_database
    WHERE datname = current_database()`,
    taille_base_mo: `
    SELECT (pg_database_size(current_database()) / 1024.0 / 1024.0)::float8 AS valeur`,
    lignes_mortes: `
    SELECT COALESCE(sum(n_dead_tup), 0)::float8 AS valeur
    FROM pg_stat_user_tables`,
    transactions_annulees_pct: `
    SELECT COALESCE(100.0 * xact_rollback / NULLIF(xact_commit + xact_rollback, 0), 0)::float8 AS valeur
    FROM pg_stat_database
    WHERE datname = current_database()`,
};
//# sourceMappingURL=requetes-metriques.js.map