import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Abstraction de stockage des fichiers (photos originales, fonds générés).
 * Pilote actuel : disque local (hors de public/, servi uniquement via une route
 * qui vérifie la session). Un pilote Cloudflare R2 pourra implémenter la même interface.
 */
export interface FileStorage {
  readonly driver: string;
  put(key: string, bytes: Buffer, mimeType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
}

const KEY_PATTERN = /^[a-z0-9][a-z0-9/_.-]{0,200}$/i;

export function assertSafeKey(key: string) {
  if (!KEY_PATTERN.test(key) || key.includes("..") || key.includes("//")) {
    throw new Error("Clé de stockage invalide.");
  }
}

export function createLocalStorage(rootDir: string): FileStorage {
  const root = path.resolve(rootDir);
  const resolve = (key: string) => {
    assertSafeKey(key);
    const full = path.resolve(root, key);
    if (!full.startsWith(root + path.sep)) throw new Error("Clé de stockage invalide.");
    return full;
  };

  return {
    driver: "local",
    async put(key, bytes) {
      const full = resolve(key);
      await mkdir(path.dirname(full), { recursive: true });
      // "wx" : n'écrase jamais un fichier existant.
      await writeFile(full, bytes, { flag: "wx", mode: 0o600 });
    },
    async get(key) {
      try {
        return await readFile(resolve(key));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
  };
}

let storage: FileStorage | undefined;

export function getStorage(): FileStorage {
  if (storage) return storage;
  const driver = process.env.STORAGE_DRIVER?.trim() || "local";
  if (driver !== "local") {
    throw new Error(`Pilote de stockage "${driver}" non disponible : seul "local" est implémenté.`);
  }
  storage = createLocalStorage(process.env.STORAGE_LOCAL_DIR?.trim() || ".storage");
  return storage;
}
