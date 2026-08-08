import http from "http";
import { attachAlertSocket, ALERT_SOCKET_PATH } from "./api/ws/alertSocket.js";
import { createApp } from "./app.js";
import { getConfig } from "./config/env.js";
import setupSwagger from "./docs/swagger.js";
import setupTables from "./models/setupDB.js";

async function main(): Promise<void> {
  const { port } = getConfig();
  const app = createApp();

  setupSwagger(app);
  await setupTables();

  const server = http.createServer(app);
  attachAlertSocket(server);

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
    console.log(`Live alerts on ws://localhost:${port}${ALERT_SOCKET_PATH}`);
  });
}

main().catch((error: unknown) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
