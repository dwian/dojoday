-- Bereits verarbeitete Protokolldateien im Cloudspeicher (eigene und fremde).
-- Verhindert, dass dieselbe Datei bei jedem Abgleich erneut geladen wird.
CREATE TABLE sync_files (
    name TEXT PRIMARY KEY NOT NULL
) STRICT;
