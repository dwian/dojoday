-- Ereignisprotokoll. Wird nur ergänzt, nie geändert oder gelöscht.
CREATE TABLE events (
    id      TEXT PRIMARY KEY NOT NULL,  -- UUIDv7
    device  TEXT NOT NULL,              -- Geräte-ID des erzeugenden Geräts
    hlc     TEXT NOT NULL,              -- Hybrid Logical Clock in sortierbarer Textform
    type    TEXT NOT NULL,              -- z. B. quest.created
    entity  TEXT NOT NULL,              -- ID des betroffenen Objekts
    data    TEXT NOT NULL,              -- Nutzdaten als JSON
    v       INTEGER NOT NULL            -- Schemaversion des Ereignisses
) STRICT;

CREATE INDEX events_hlc ON events (hlc);
CREATE INDEX events_device ON events (device);

-- Gerätebezogene Werte, z. B. die Geräte-ID. Keine Geheimnisse.
CREATE TABLE meta (
    key   TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
) STRICT;
