/**
 * Virtual Pet Engine - Pure TypeScript module with no I/O
 * Designed to be reusable in both browser and Node.js environments
 * All data structures are JSON-safe with immutable updates
 */

/**
 * Represents the state of a virtual pet
 * All properties are JSON-safe (primitives only)
 */
export interface Pet {
  readonly id: string;
  readonly name: string;
  readonly hunger: number;        // 0 (full) to 100 (starving)
  readonly cleanliness: number;   // 0 (dirty) to 100 (clean)
  readonly happiness: number;     // 0 (sad) to 100 (happy)
  readonly age: number;           // age in seconds
  readonly createdAt: number;     // timestamp in milliseconds
  readonly lastUpdated: number;   // timestamp in milliseconds
}

/**
 * Configuration for pet behavior
 */
export interface PetConfig {
  readonly hungerRate: number;      // hunger increase per second
  readonly cleanlinessRate: number; // cleanliness decrease per second
  readonly feedAmount: number;      // hunger decrease when fed
  readonly cleanAmount: number;     // cleanliness increase when cleaned
}

/**
 * Default configuration for pet behavior
 */
export const DEFAULT_PET_CONFIG: PetConfig = {
  hungerRate: 1.0,           // increases by 1 per second
  cleanlinessRate: 0.5,      // decreases by 0.5 per second
  feedAmount: 30,            // reduces hunger by 30
  cleanAmount: 40,           // increases cleanliness by 40
};

/**
 * Clamps a value between min and max
 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Creates a new pet with initial values
 * @param name - The name of the pet
 * @param id - Optional unique identifier (defaults to random string)
 * @returns A new Pet object
 */
export function createPet(name: string, id?: string): Pet {
  const now = Date.now();
  return {
    id: id || Math.random().toString(36).substring(2, 11),
    name,
    hunger: 30,
    cleanliness: 80,
    happiness: 70,
    age: 0,
    createdAt: now,
    lastUpdated: now,
  };
}

/**
 * Updates pet state based on elapsed time
 * Uses immutable updates - returns a new Pet object
 * @param pet - The current pet state
 * @param dt - Delta time in seconds
 * @param config - Optional pet configuration
 * @returns A new Pet object with updated state
 */
export function tickPet(
  pet: Pet,
  dt: number,
  config: PetConfig = DEFAULT_PET_CONFIG
): Pet {
  // Calculate new values based on time elapsed
  const newHunger = clamp(pet.hunger + config.hungerRate * dt, 0, 100);
  const newCleanliness = clamp(pet.cleanliness - config.cleanlinessRate * dt, 0, 100);
  
  // Calculate happiness based on hunger and cleanliness
  // Happy when well-fed (low hunger) and clean (high cleanliness)
  const hungerFactor = (100 - newHunger) / 100;
  const cleanlinessFactor = newCleanliness / 100;
  const newHappiness = clamp((hungerFactor + cleanlinessFactor) * 50, 0, 100);
  
  // Return new pet with updated values (immutable update)
  return {
    ...pet,
    hunger: newHunger,
    cleanliness: newCleanliness,
    happiness: newHappiness,
    age: pet.age + dt,
    lastUpdated: Date.now(),
  };
}

/**
 * Feeds the pet, reducing hunger
 * Uses immutable updates - returns a new Pet object
 * @param pet - The current pet state
 * @param config - Optional pet configuration
 * @returns A new Pet object with reduced hunger
 */
export function feedPet(
  pet: Pet,
  config: PetConfig = DEFAULT_PET_CONFIG
): Pet {
  const newHunger = clamp(pet.hunger - config.feedAmount, 0, 100);
  
  // Recalculate happiness based on new hunger
  const hungerFactor = (100 - newHunger) / 100;
  const cleanlinessFactor = pet.cleanliness / 100;
  const newHappiness = clamp((hungerFactor + cleanlinessFactor) * 50, 0, 100);
  
  return {
    ...pet,
    hunger: newHunger,
    happiness: newHappiness,
    lastUpdated: Date.now(),
  };
}

/**
 * Cleans the pet, increasing cleanliness
 * Uses immutable updates - returns a new Pet object
 * @param pet - The current pet state
 * @param config - Optional pet configuration
 * @returns A new Pet object with increased cleanliness
 */
export function cleanPet(
  pet: Pet,
  config: PetConfig = DEFAULT_PET_CONFIG
): Pet {
  const newCleanliness = clamp(pet.cleanliness + config.cleanAmount, 0, 100);
  
  // Recalculate happiness based on new cleanliness
  const hungerFactor = (100 - pet.hunger) / 100;
  const cleanlinessFactor = newCleanliness / 100;
  const newHappiness = clamp((hungerFactor + cleanlinessFactor) * 50, 0, 100);
  
  return {
    ...pet,
    cleanliness: newCleanliness,
    happiness: newHappiness,
    lastUpdated: Date.now(),
  };
}

/**
 * Serializes a Pet object to JSON string
 * All Pet properties are already JSON-safe
 * @param pet - The pet to serialize
 * @returns JSON string representation of the pet
 */
export function serializePet(pet: Pet): string {
  return JSON.stringify(pet);
}

/**
 * Deserializes a JSON string to a Pet object
 * @param json - JSON string representation of a pet
 * @returns The deserialized Pet object
 * @throws Error if JSON is invalid or missing required fields
 */
export function deserializePet(json: string): Pet {
  const data = JSON.parse(json);
  
  // Validate required fields
  const requiredFields = [
    'id', 'name', 'hunger', 'cleanliness', 
    'happiness', 'age', 'createdAt', 'lastUpdated'
  ];
  
  for (const field of requiredFields) {
    if (!(field in data)) {
      throw new Error(`Missing required field: ${field}`);
    }
  }
  
  // Ensure numeric fields are numbers
  const numericFields = ['hunger', 'cleanliness', 'happiness', 'age', 'createdAt', 'lastUpdated'];
  for (const field of numericFields) {
    if (typeof data[field] !== 'number') {
      throw new Error(`Field ${field} must be a number`);
    }
  }
  
  // Ensure string fields are strings
  if (typeof data.id !== 'string' || typeof data.name !== 'string') {
    throw new Error('Fields id and name must be strings');
  }
  
  return data as Pet;
}
