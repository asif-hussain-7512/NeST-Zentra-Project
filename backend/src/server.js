"use strict";

const { createServer } = require("./app");

const PORT = Number(process.env.PORT) || 5000;
const server = createServer();

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Zentra backend listening on port ${PORT}`);
});

// Docker sends SIGTERM on "docker stop"; close cleanly so the container stops fast.
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
  });
}
