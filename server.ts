import http from "http";
import { createApp } from "./app.js";
import { getConfig } from "./config/env.js";
import setupSwagger from "./docs/swagger.js";
import setupTables from "./models/setupDB.js";

async function main(): Promise<void> {
  const { port } = getConfig();
  const app = createApp();

  setupSwagger(app);
  await setupTables();

  http.createServer(app).listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

main().catch((error: unknown) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
