
import { db } from "./db";
// We don't have persistent storage requirements for the MVP verifier, 
// but we keep the structure for potential future history logging.
export interface IStorage {
  // Placeholder for future methods
}

export class MemStorage implements IStorage {
  // Placeholder implementation
}

export const storage = new MemStorage();
