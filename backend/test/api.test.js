"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("../src/app");

let server;
let base;

before(async () => {
  server = createServer({ DEMO_EMAIL: "demo@zentra.test", DEMO_PASSWORD: "secret-pass" });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const call = async (method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
};

test("health endpoint reports ok", async () => {
  const { status, data } = await call("GET", "/api/health");
  assert.equal(status, 200);
  assert.equal(data.status, "ok");
});

test("login accepts configured demo user and rejects others", async () => {
  const ok = await call("POST", "/api/auth/login", { email: "demo@zentra.test", password: "secret-pass" });
  assert.equal(ok.status, 200);
  assert.ok(ok.data.user.name);
  const bad = await call("POST", "/api/auth/login", { email: "demo@zentra.test", password: "wrong" });
  assert.equal(bad.status, 401);
});

test("task lifecycle: create, complete, delete", async () => {
  const created = await call("POST", "/api/tasks", { title: "  Write README  " });
  assert.equal(created.status, 201);
  assert.equal(created.data.title, "Write README");

  const done = await call("PATCH", `/api/tasks/${created.data.id}`, { completed: true });
  assert.equal(done.data.completed, true);

  const removed = await call("DELETE", `/api/tasks/${created.data.id}`);
  assert.equal(removed.status, 204);

  const missing = await call("DELETE", `/api/tasks/${created.data.id}`);
  assert.equal(missing.status, 404);
});

test("task validation rejects empty titles", async () => {
  const res = await call("POST", "/api/tasks", { title: "   " });
  assert.equal(res.status, 400);
});

test("events require a valid date", async () => {
  const bad = await call("POST", "/api/events", { title: "Demo", date: "2026-13-45" });
  assert.equal(bad.status, 400);
  const good = await call("POST", "/api/events", { title: "Demo day", date: "2026-12-20", type: "Meeting" });
  assert.equal(good.status, 201);
});

test("notifications can be cleared", async () => {
  assert.equal((await call("DELETE", "/api/notifications")).status, 204);
  const { data } = await call("GET", "/api/notifications");
  assert.equal(data.notifications.length, 0);
});

test("analytics and dashboard reflect task changes", async () => {
  const before = (await call("GET", "/api/analytics")).data;
  const task = (await call("POST", "/api/tasks", { title: "Analytics check" })).data;
  await call("PATCH", `/api/tasks/${task.id}`, { completed: true });
  const after = (await call("GET", "/api/analytics")).data;
  assert.equal(after.tasksCompleted, before.tasksCompleted + 1);
  assert.ok((await call("GET", "/api/dashboard")).data.cards.activeTasks >= 0);
});

test("settings update and validation", async () => {
  const ok = await call("PUT", "/api/settings", { fullName: "Test User", theme: "Dark Mode", autoReminder: false });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.theme, "Dark Mode");
  assert.equal((await call("PUT", "/api/settings", { email: "not-an-email" })).status, 400);
});

test("unknown routes return 404", async () => {
  assert.equal((await call("GET", "/api/nope")).status, 404);
  assert.equal((await call("PUT", "/api/tasks")).status, 405);
});
