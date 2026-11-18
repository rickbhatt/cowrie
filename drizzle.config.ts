import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  // "expo" makes drizzle-kit also emit migrations.js, which the app imports.
  driver: "expo",
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
});
