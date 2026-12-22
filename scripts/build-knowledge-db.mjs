import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const seedPath = resolve(rootDir, 'data/doshas.seed.json');
const refSeedPath = resolve(rootDir, 'data/reference_profiles.seed.json');
const dbPath = resolve(rootDir, 'data/vedic_knowledge.db');
const outJsonPath = resolve(rootDir, 'src/data/doshaKnowledge.generated.json');
const outRefJsonPath = resolve(rootDir, 'src/data/referenceProfiles.generated.json');

const seed = JSON.parse(readFileSync(seedPath, 'utf8'));
const refSeed = JSON.parse(readFileSync(refSeedPath, 'utf8'));

// Recreate DB cleanly on each build so it stays strictly deterministic
mkdirSync(dirname(dbPath), { recursive: true });
mkdirSync(dirname(outJsonPath), { recursive: true });
rmSync(dbPath, { force: true });

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE schema_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE kaal_sarp_variants (
    rahu_house INTEGER PRIMARY KEY,
    ketu_house INTEGER NOT NULL,
    name TEXT NOT NULL,
    focus TEXT NOT NULL
  );

  CREATE TABLE doshas (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sanskrit_name TEXT NOT NULL,
    scope TEXT NOT NULL CHECK(scope IN ('natal', 'match', 'both')),
    category TEXT NOT NULL,
    severity_default TEXT NOT NULL CHECK(severity_default IN ('low', 'moderate', 'high')),
    primary_planets TEXT NOT NULL,
    short_summary TEXT NOT NULL,
    formation_rule TEXT NOT NULL,
    classical_context TEXT NOT NULL,
    modern_perspective TEXT NOT NULL,
    life_areas TEXT NOT NULL
  );

  CREATE TABLE dosha_impacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dosha_id TEXT NOT NULL REFERENCES doshas(id) ON DELETE CASCADE,
    domain TEXT NOT NULL,
    impact_text TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE dosha_cancellations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dosha_id TEXT NOT NULL REFERENCES doshas(id) ON DELETE CASCADE,
    rule_title TEXT NOT NULL,
    rule_detail TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE dosha_remedies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dosha_id TEXT NOT NULL REFERENCES doshas(id) ON DELETE CASCADE,
    remedy_type TEXT NOT NULL CHECK(remedy_type IN ('mantra', 'puja', 'charity', 'lifestyle', 'fasting', 'gemstone_note')),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    timing TEXT,
    mantra_text TEXT,
    caution_note TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE dosha_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dosha_id TEXT NOT NULL REFERENCES doshas(id) ON DELETE CASCADE,
    text_name TEXT NOT NULL,
    reference_note TEXT NOT NULL
  );

  CREATE INDEX idx_impacts_dosha ON dosha_impacts(dosha_id);
  CREATE INDEX idx_cancellations_dosha ON dosha_cancellations(dosha_id);
  CREATE INDEX idx_remedies_dosha ON dosha_remedies(dosha_id);
  CREATE INDEX idx_sources_dosha ON dosha_sources(dosha_id);

  CREATE TABLE reference_profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sector TEXT NOT NULL,
    role TEXT NOT NULL,
    rodden_rating TEXT NOT NULL,
    source_note TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    place_label TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    timezone TEXT NOT NULL,
    summary_note TEXT NOT NULL
  );

  CREATE TABLE reference_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id TEXT NOT NULL REFERENCES reference_profiles(id) ON DELETE CASCADE,
    event_date TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('Career', 'Finance', 'Recognition', 'Setback', 'Health')),
    actual_rating TEXT NOT NULL CHECK(actual_rating IN ('worst', 'bad', 'mixed', 'good', 'great')),
    description TEXT NOT NULL
  );

  CREATE INDEX idx_ref_events_profile ON reference_events(profile_id);
`);

const insertMeta = db.prepare('INSERT INTO schema_meta (key, value) VALUES (?, ?)');
insertMeta.run('version', seed.version);
insertMeta.run('description', seed.description);
insertMeta.run('built_at', new Date().toISOString());

const insertKaal = db.prepare(
  'INSERT INTO kaal_sarp_variants (rahu_house, ketu_house, name, focus) VALUES (?, ?, ?, ?)'
);
for (const v of seed.kaalSarpVariants) {
  insertKaal.run(v.rahuHouse, v.ketuHouse, v.name, v.focus);
}

const insertDosha = db.prepare(`
  INSERT INTO doshas (
    id, name, sanskrit_name, scope, category, severity_default,
    primary_planets, short_summary, formation_rule, classical_context,
    modern_perspective, life_areas
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertImpact = db.prepare(
  'INSERT INTO dosha_impacts (dosha_id, domain, impact_text, sort_order) VALUES (?, ?, ?, ?)'
);
const insertCancellation = db.prepare(
  'INSERT INTO dosha_cancellations (dosha_id, rule_title, rule_detail, sort_order) VALUES (?, ?, ?, ?)'
);
const insertRemedy = db.prepare(`
  INSERT INTO dosha_remedies (
    dosha_id, remedy_type, title, description, timing, mantra_text, caution_note, sort_order
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertSource = db.prepare(
  'INSERT INTO dosha_sources (dosha_id, text_name, reference_note) VALUES (?, ?, ?)'
);

for (const d of seed.doshas) {
  insertDosha.run(
    d.id,
    d.name,
    d.sanskrit_name,
    d.scope,
    d.category,
    d.severity_default,
    JSON.stringify(d.primary_planets),
    d.short_summary,
    d.formation_rule,
    d.classical_context,
    d.modern_perspective,
    JSON.stringify(d.life_areas)
  );
  d.impacts.forEach((imp, i) => insertImpact.run(d.id, imp.domain, imp.text, i));
  d.cancellations.forEach((c, i) => insertCancellation.run(d.id, c.rule_title, c.rule_detail, i));
  d.remedies.forEach((r, i) =>
    insertRemedy.run(
      d.id,
      r.remedy_type,
      r.title,
      r.description,
      r.timing ?? null,
      r.mantra_text ?? null,
      r.caution_note ?? null,
      i
    )
  );
  d.sources.forEach((s) => insertSource.run(d.id, s.text_name, s.reference_note));
}

const insertRefProfile = db.prepare(`
  INSERT INTO reference_profiles (
    id, name, sector, role, rodden_rating, source_note, date, time,
    place_label, latitude, longitude, timezone, summary_note
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertRefEvent = db.prepare(`
  INSERT INTO reference_events (
    profile_id, event_date, title, category, actual_rating, description
  ) VALUES (?, ?, ?, ?, ?, ?)
`);

for (const p of refSeed.profiles) {
  insertRefProfile.run(
    p.id, p.name, p.sector, p.role, p.rodden_rating, p.source_note,
    p.date, p.time, p.place_label, p.latitude, p.longitude, p.timezone, p.summary_note
  );
}
for (const e of refSeed.events) {
  insertRefEvent.run(
    e.profile_id, e.event_date, e.title, e.category, e.actual_rating, e.description
  );
}

// Export back FROM SQLite so the web app consumes the exact DB state as single source of truth
const kaalSarpVariants = db
  .prepare('SELECT rahu_house AS rahuHouse, ketu_house AS ketuHouse, name, focus FROM kaal_sarp_variants ORDER BY rahu_house')
  .all();

const rawDoshas = db.prepare('SELECT * FROM doshas ORDER BY rowid').all();
const qImpacts = db.prepare('SELECT domain, impact_text AS text FROM dosha_impacts WHERE dosha_id = ? ORDER BY sort_order');
const qCancellations = db.prepare('SELECT rule_title AS ruleTitle, rule_detail AS ruleDetail FROM dosha_cancellations WHERE dosha_id = ? ORDER BY sort_order');
const qRemedies = db.prepare('SELECT remedy_type AS type, title, description, timing, mantra_text AS mantraText, caution_note AS cautionNote FROM dosha_remedies WHERE dosha_id = ? ORDER BY sort_order');
const qSources = db.prepare('SELECT text_name AS textName, reference_note AS referenceNote FROM dosha_sources WHERE dosha_id = ?');

const doshas = rawDoshas.map((row) => ({
  id: row.id,
  name: row.name,
  sanskritName: row.sanskrit_name,
  scope: row.scope,
  category: row.category,
  severityDefault: row.severity_default,
  primaryPlanets: JSON.parse(row.primary_planets),
  shortSummary: row.short_summary,
  formationRule: row.formation_rule,
  classicalContext: row.classical_context,
  modernPerspective: row.modern_perspective,
  lifeAreas: JSON.parse(row.life_areas),
  impacts: qImpacts.all(row.id),
  cancellations: qCancellations.all(row.id),
  remedies: qRemedies.all(row.id),
  sources: qSources.all(row.id),
}));

const exported = {
  version: seed.version,
  kaalSarpVariants,
  doshas,
};

writeFileSync(outJsonPath, `${JSON.stringify(exported, null, 2)}\n`, 'utf8');

const rawProfiles = db.prepare('SELECT * FROM reference_profiles ORDER BY rowid').all();
const qRefEvents = db.prepare(
  'SELECT id, event_date AS eventDate, title, category, actual_rating AS actualRating, description FROM reference_events WHERE profile_id = ? ORDER BY event_date'
);
const exportedRefs = {
  version: refSeed.version,
  profiles: rawProfiles.map((p) => ({
    id: p.id,
    name: p.name,
    sector: p.sector,
    role: p.role,
    roddenRating: p.rodden_rating,
    sourceNote: p.source_note,
    date: p.date,
    time: p.time,
    placeLabel: p.place_label,
    latitude: p.latitude,
    longitude: p.longitude,
    timezone: p.timezone,
    summaryNote: p.summary_note,
    events: qRefEvents.all(p.id),
  })),
};
writeFileSync(outRefJsonPath, `${JSON.stringify(exportedRefs, null, 2)}\n`, 'utf8');

const counts = {
  doshas: db.prepare('SELECT COUNT(*) AS c FROM doshas').get().c,
  kaal_sarp_variants: db.prepare('SELECT COUNT(*) AS c FROM kaal_sarp_variants').get().c,
  dosha_impacts: db.prepare('SELECT COUNT(*) AS c FROM dosha_impacts').get().c,
  dosha_cancellations: db.prepare('SELECT COUNT(*) AS c FROM dosha_cancellations').get().c,
  dosha_remedies: db.prepare('SELECT COUNT(*) AS c FROM dosha_remedies').get().c,
  dosha_sources: db.prepare('SELECT COUNT(*) AS c FROM dosha_sources').get().c,
  reference_profiles: db.prepare('SELECT COUNT(*) AS c FROM reference_profiles').get().c,
  reference_events: db.prepare('SELECT COUNT(*) AS c FROM reference_events').get().c,
};

db.close();

console.log('Built SQLite database:', dbPath);
console.log('Exported browser JSON:', outJsonPath);
console.log('Table row counts:', counts);
