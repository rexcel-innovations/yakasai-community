import { resetTestDb } from "./reset-db";

export default async function setup() {
  process.env.DATABASE_URL = await resetTestDb();
}
