"use strict";

const http = require("http");

/* ---------- helpers ---------- */

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function localDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function cleanText(value, field, max) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new HttpError(400, `${field} is required`);
  }
  if (value.trim().length > max) {
    throw new HttpError(400, `${field} must be at most ${max} characters`);
  }
  return value.trim();
}

/* ---------- in-memory data (a database is optional for this project) ---------- */

function seed() {
  return {
    nextId: { task: 4, event: 4 },
    tasks: [
      { id: 1, title: "Complete Dashboard Design", completed: false },
      { id: 2, title: "Submit analytics report", completed: false },
      { id: 3, title: "Prepare client presentation", completed: true },
    ],
    events: [
      {
        id: 1,
        title: "Project Meeting",
        type: "Meeting",
        date: localDate(0),
        description: "Team discussion regarding dashboard improvements at 10 AM.",
      },
      {
        id: 2,
        title: "Task Submission",
        type: "Task",
        date: localDate(1),
        description: "Final analytics report submission scheduled tomorrow.",
      },
      {
        id: 3,
        title: "Client Review",
        type: "Review",
        date: localDate(3),
        description: "Product presentation and UI review planned this week.",
      },
    ],
    notifications: [
      { id: 1, title: "Project Meeting Reminder", message: "Your UI/UX project meeting is scheduled for today at 10:00 AM.", time: "5 Minutes Ago" },
      { id: 2, title: "Task Deadline Alert", message: "The analytics module submission deadline is tomorrow evening.", time: "20 Minutes Ago" },
      { id: 3, title: "System Update", message: "Zentra platform received new dashboard performance improvements.", time: "1 Hour Ago" },
      { id: 4, title: "New Message Received", message: "You received a new collaboration request from your project team.", time: "2 Hours Ago" },
    ],
    activities: [
      { activity: "Project Meeting", status: "Completed", time: "10:00 AM" },
      { activity: "UI Design Task", status: "In Progress", time: "1:00 PM" },
      { activity: "Analytics Review", status: "Pending", time: "4:00 PM" },
    ],
    settings: {
      fullName: "Asif Hussain",
      email: "asif@example.com",
      theme: "Light Mode",
      emailNotifications: true,
      autoReminder: true,
    },
    weeklyPerformance: [
      { day: "Mon", score: 55 },
      { day: "Tue", score: 82 },
      { day: "Wed", score: 68 },
      { day: "Thu", score: 100 },
      { day: "Fri", score: 86 },
    ],
  };
}

/* ---------- server factory ---------- */

function createServer(env = process.env) {
  const db = seed();
  const corsOrigin = env.CORS_ORIGIN || "";
  const demoEmail = env.DEMO_EMAIL || "asif@example.com";
  const demoPassword = env.DEMO_PASSWORD || "zentra123";

  const routes = [];
  const route = (method, path, handler) => {
    const regex = new RegExp("^" + path.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$");
    routes.push({ method, regex, handler });
  };

  const findTask = (id) => {
    const task = db.tasks.find((t) => t.id === Number(id));
    if (!task) throw new HttpError(404, "Task not found");
    return task;
  };

  /* Health */
  route("GET", "/api/health", () => ({
    status: "ok",
    service: "zentra-backend",
    uptimeSeconds: Math.round(process.uptime()),
    time: new Date().toISOString(),
  }));

  /* Auth (demo user configured through environment variables) */
  route("POST", "/api/auth/login", ({ body }) => {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) throw new HttpError(400, "Email and password are required");
    if (email !== demoEmail.toLowerCase() || password !== demoPassword) {
      throw new HttpError(401, "Invalid email or password");
    }
    return { user: { name: db.settings.fullName, email: db.settings.email } };
  });

  /* Dashboard */
  route("GET", "/api/dashboard", () => {
    const today = localDate(0);
    return {
      cards: {
        activeTasks: db.tasks.filter((t) => !t.completed).length,
        upcomingMeetings: db.events.filter((e) => e.date >= today).length,
        notifications: db.notifications.length,
        focusHours: 36,
      },
      activities: db.activities,
      user: { name: db.settings.fullName },
    };
  });

  /* Tasks */
  route("GET", "/api/tasks", () => ({
    tasks: db.tasks,
    total: db.tasks.length,
    completed: db.tasks.filter((t) => t.completed).length,
  }));

  route("POST", "/api/tasks", ({ body }) => {
    const task = { id: db.nextId.task++, title: cleanText(body.title, "title", 200), completed: false };
    db.tasks.push(task);
    return [201, task];
  });

  route("PATCH", "/api/tasks/:id", ({ params, body }) => {
    const task = findTask(params.id);
    if (body.completed !== undefined) {
      if (typeof body.completed !== "boolean") throw new HttpError(400, "completed must be true or false");
      task.completed = body.completed;
    } else {
      task.completed = !task.completed;
    }
    return task;
  });

  route("DELETE", "/api/tasks/:id", ({ params }) => {
    const task = findTask(params.id);
    db.tasks.splice(db.tasks.indexOf(task), 1);
    return [204, null];
  });

  /* Calendar events */
  route("GET", "/api/events", () => ({
    events: [...db.events].sort((a, b) => a.date.localeCompare(b.date)),
  }));

  route("POST", "/api/events", ({ body }) => {
    if (!isValidDate(body.date)) throw new HttpError(400, "date must be a valid YYYY-MM-DD value");
    const event = {
      id: db.nextId.event++,
      title: cleanText(body.title, "title", 100),
      type: body.type ? cleanText(body.type, "type", 20) : "Event",
      date: body.date,
      description: typeof body.description === "string" ? body.description.trim().slice(0, 300) : "",
    };
    db.events.push(event);
    return [201, event];
  });

  /* Notifications */
  route("GET", "/api/notifications", () => ({ notifications: db.notifications }));

  route("DELETE", "/api/notifications", () => {
    db.notifications = [];
    return [204, null];
  });

  /* Analytics (task numbers are computed from the live task list) */
  route("GET", "/api/analytics", () => {
    const total = db.tasks.length;
    const done = db.tasks.filter((t) => t.completed).length;
    return {
      tasksCompleted: done,
      totalTasks: total,
      meetingsAttended: 18,
      meetingEfficiency: 92,
      focusHours: 126,
      taskCompletion: total ? Math.round((done / total) * 100) : 0,
      meetingAttendance: 92,
      weeklyProductivity: 78,
      weeklyPerformance: db.weeklyPerformance,
    };
  });

  /* Settings */
  route("GET", "/api/settings", () => db.settings);

  route("PUT", "/api/settings", ({ body }) => {
    const next = { ...db.settings };
    if (body.fullName !== undefined) next.fullName = cleanText(body.fullName, "fullName", 100);
    if (body.email !== undefined) {
      const email = cleanText(body.email, "email", 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "email is not valid");
      next.email = email;
    }
    if (body.theme !== undefined) {
      if (!["Light Mode", "Dark Mode"].includes(body.theme)) throw new HttpError(400, "theme is not valid");
      next.theme = body.theme;
    }
    for (const key of ["emailNotifications", "autoReminder"]) {
      if (body[key] !== undefined) {
        if (typeof body[key] !== "boolean") throw new HttpError(400, `${key} must be true or false`);
        next[key] = body[key];
      }
    }
    db.settings = next;
    return db.settings;
  });

  /* ---------- request handling ---------- */

  function send(res, status, payload) {
    if (status === 204 || payload === null || payload === undefined) {
      res.writeHead(status);
      return res.end();
    }
    const json = JSON.stringify(payload);
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": Buffer.byteLength(json),
    });
    res.end(json);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on("data", (chunk) => {
        size += chunk.length;
        if (size > 100 * 1024) {
          reject(new HttpError(413, "Request body too large"));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => {
        if (size === 0) return resolve({});
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          resolve(parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {});
        } catch {
          reject(new HttpError(400, "Invalid JSON body"));
        }
      });
      req.on("error", reject);
    });
  }

  return http.createServer(async (req, res) => {
    try {
      if (corsOrigin) {
        res.setHeader("Access-Control-Allow-Origin", corsOrigin);
        res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      }
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
      }

      const { pathname } = new URL(req.url, "http://localhost");
      const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

      let pathMatched = false;
      for (const r of routes) {
        const m = r.regex.exec(path);
        if (!m) continue;
        pathMatched = true;
        if (r.method !== req.method) continue;
        const body = ["POST", "PUT", "PATCH"].includes(req.method) ? await readBody(req) : {};
        const result = await r.handler({ params: m.groups || {}, body });
        return Array.isArray(result) ? send(res, result[0], result[1]) : send(res, 200, result);
      }
      throw new HttpError(pathMatched ? 405 : 404, pathMatched ? "Method not allowed" : "Not found");
    } catch (err) {
      if (err instanceof HttpError) return send(res, err.status, { error: err.message });
      console.error(err);
      return send(res, 500, { error: "Internal server error" });
    }
  });
}

module.exports = { createServer };
