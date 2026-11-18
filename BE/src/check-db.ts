import { checkDb, db, dbError } from "./db.ts";

try {
  const result = await checkDb();
  console.log(`Connected: ${result.name}. Tables: ${result.tableCount}.`);
} catch (error) {
  console.error(dbError(error));
  process.exitCode = 1;
} finally {
  await db.end();
}
