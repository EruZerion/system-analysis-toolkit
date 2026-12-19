/**
 * JSON persistence for the System Analysis Toolkit.
 *
 * The store is a single versioned JSON document. Writes are atomic: the new
 * document is written to a temporary file in the same directory and then
 * renamed over the target, so a crash can never leave a half-written file.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Current on-disk schema version. */
export const SCHEMA_VERSION = 1;

/** File name used inside the configured data directory. */
export const STORE_FILENAME = 'project.json';

/** Collection keys that every store document must contain. */
export const STORE_KEYS = ['requirements', 'actors', 'useCases', 'entities', 'relations'];

/**
 * Create a fresh, empty project document.
 *
 * @param {{name?: string, description?: string}} [project]
 * @returns {object}
 */
export function createEmptyStore(project = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    project: { name: 'Untitled Project', description: '', ...project },
    requirements: [],
    actors: [],
    useCases: [],
    entities: [],
    relations: [],
  };
}

/**
 * Resolve the data directory from the environment, falling back to
 * `./data` relative to the current working directory.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string}
 */
export function defaultDataDir(env = process.env) {
  return env.SAT_DATA_DIR || join(process.cwd(), 'data');
}

/**
 * Validate and migrate a parsed store document to the current schema.
 *
 * @param {unknown} raw
 * @returns {object}
 */
export function migrateStore(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Data store must be a JSON object');
  }
  const version = Number(raw.schemaVersion ?? 0);
  if (!Number.isInteger(version) || version < 0) {
    throw new Error(`Invalid schema version: ${raw.schemaVersion}`);
  }
  if (version > SCHEMA_VERSION) {
    throw new Error(
      `Unsupported schema version ${version}. This toolkit supports up to version ${SCHEMA_VERSION}; please upgrade.`,
    );
  }

  let data = raw;
  if (version < 1) {
    // Version 0 documents are legacy/unversioned: fill in the v1 defaults.
    data = { ...createEmptyStore(), ...data, schemaVersion: 1 };
  }

  data.project = { name: 'Untitled Project', description: '', ...(data.project ?? {}) };
  for (const key of STORE_KEYS) {
    if (!Array.isArray(data[key])) data[key] = [];
  }
  return data;
}

/**
 * A store bound to one data directory.
 */
export class Store {
  /**
   * @param {string} [dataDir]
   */
  constructor(dataDir = defaultDataDir()) {
    this.dataDir = dataDir;
    this.filePath = join(dataDir, STORE_FILENAME);
  }

  /** Whether the store file already exists on disk. */
  get exists() {
    return existsSync(this.filePath);
  }

  /**
   * Read and migrate the store document.
   *
   * @returns {Promise<object>}
   */
  async load() {
    let raw;
    try {
      raw = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`No data store found at ${this.filePath}. Run "sat init" first.`);
      }
      throw error;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      throw new Error(`Data store ${this.filePath} is not valid JSON: ${error.message}`);
    }
    return migrateStore(parsed);
  }

  /**
   * Atomically persist a store document.
   *
   * @param {object} store
   * @returns {Promise<object>} the normalised document that was written
   */
  async save(store) {
    const data = migrateStore({ ...store, schemaVersion: SCHEMA_VERSION });
    await mkdir(this.dataDir, { recursive: true });

    const tempPath = join(
      this.dataDir,
      `.${STORE_FILENAME}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`,
    );

    try {
      await writeFile(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
      await rename(tempPath, this.filePath);
    } catch (error) {
      await unlink(tempPath).catch(() => {});
      throw error;
    }
    return data;
  }

  /**
   * Create the store. Refuses to overwrite an existing document.
   *
   * @param {{name?: string, description?: string}} [project]
   * @returns {Promise<object>}
   */
  async init(project = {}) {
    if (this.exists) {
      throw new Error(`Data store already exists at ${this.filePath}`);
    }
    return this.save(createEmptyStore(project));
  }

  /**
   * Load, mutate and save in one atomic operation.
   *
   * @template T
   * @param {(store: object) => T | Promise<T>} mutator
   * @returns {Promise<T>}
   */
  async update(mutator) {
    const data = await this.load();
    const result = await mutator(data);
    await this.save(data);
    return result;
  }
}
