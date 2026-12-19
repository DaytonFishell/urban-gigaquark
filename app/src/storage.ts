import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { serializePet, type Pet } from "../../src/index";

interface HabitatDB extends DBSchema {
  pets: { key: string; value: string };
  settings: { key: string; value: string };
}

export type PetChange = (saved: string | undefined) => Pet | null;
export interface Repository {
  update(change: PetChange): Promise<Pet | null>;
}

export class HabitatStore implements Repository {
  private connection?: Promise<IDBPDatabase<HabitatDB>>;

  private connect() {
    this.connection ??= openDB<HabitatDB>("urban-gigaquark", 1, {
      upgrade(db) {
        db.createObjectStore("pets");
        db.createObjectStore("settings");
      },
      blocking: () => this.close(),
      terminated: () => {
        this.connection = undefined;
      },
    }).catch((error) => {
      this.connection = undefined;
      throw error;
    });
    return this.connection;
  }

  private close() {
    void this.connection?.then((db) => db.close());
    this.connection = undefined;
  }

  async update(change: PetChange) {
    const db = await this.connect();
    const tx = db.transaction(["settings", "pets"], "readwrite");
    const settings = tx.objectStore("settings");
    const pets = tx.objectStore("pets");
    try {
      const id = await settings.get("activePetId");
      const saved = id === undefined ? undefined : await pets.get(id);
      if (id !== undefined && typeof saved !== "string")
        throw new Error("The active pet record is missing.");
      const next = change(saved);
      if (next) {
        if (id !== undefined && next.id !== id)
          throw new Error("The saved pet ID does not match.");
        await pets.put(serializePet(next), next.id);
        if (id === undefined) await settings.put(next.id, "activePetId");
      }
      await tx.done;
      return next;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* The database may already have aborted. */
      }
      await tx.done.catch(() => {});
      throw error;
    }
  }
}
