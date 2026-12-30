import { Db, GridFSBucket, MongoClient } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
  _mongoClient?: MongoClient;
  _mongoClientPromise?: Promise<MongoClient>;
  _mongoIndexesEnsured?: Promise<void>;
};

export function getMongoUri(): string {
  return process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/kuk_mba";
}

export function getMongoDbName(): string {
  if (process.env.MONGODB_DB_NAME) return process.env.MONGODB_DB_NAME;
  const uri = getMongoUri();
  try {
    const parsed = new URL(uri);
    const dbFromPath = parsed.pathname.replace(/^\//, "").trim();
    if (dbFromPath) return dbFromPath;
  } catch {
    // Fallback if SRV URI has non-standard characters
  }
  return "kuk_mba";
}

export function getMongoClient(): MongoClient {
  if (!globalForMongo._mongoClient) {
    globalForMongo._mongoClient = new MongoClient(getMongoUri(), {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 4000,
    });
  }
  return globalForMongo._mongoClient;
}

export async function getMongoClientPromise(): Promise<MongoClient> {
  const client = getMongoClient();
  if (!globalForMongo._mongoClientPromise) {
    globalForMongo._mongoClientPromise = client.connect().catch((err) => {
      globalForMongo._mongoClientPromise = undefined;
      throw err;
    });
  }
  return globalForMongo._mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClientPromise();
  return client.db(getMongoDbName());
}

export async function getGridFsBucket(): Promise<GridFSBucket> {
  const db = await getDb();
  return new GridFSBucket(db, { bucketName: "source_pdfs" });
}

export async function isDatabaseReachable(): Promise<boolean> {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}
