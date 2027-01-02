FROM postgres:17.10-bookworm@sha256:9b18b78397054fce88a9552e9d5a3ad5bb7fd258c5b3cc1c5028e46373d6ea8f
COPY --chmod=0644 init.sql /docker-entrypoint-initdb.d/10-meal-manager.sql
