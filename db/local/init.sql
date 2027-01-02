\set ON_ERROR_STOP on
CREATE ROLE meal_migrator LOGIN PASSWORD 'local-migrator';
CREATE ROLE meal_runtime LOGIN PASSWORD 'local-runtime';

ALTER DATABASE meal_manager OWNER TO meal_migrator;
REVOKE CONNECT ON DATABASE meal_manager FROM PUBLIC;
GRANT CONNECT ON DATABASE meal_manager TO meal_runtime;

CREATE DATABASE meal_manager_upgrade OWNER meal_migrator;
REVOKE CONNECT ON DATABASE meal_manager_upgrade FROM PUBLIC;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
\connect meal_manager_upgrade
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
