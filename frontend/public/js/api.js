/* Shared API helper. All pages call the backend through a relative /api path,
   which Nginx proxies to the backend container. For local development without
   Docker, set window.ZENTRA_API_BASE (e.g. "http://localhost:5000/api") before this script. */
const API_BASE = window.ZENTRA_API_BASE || "/api";

async function api(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    let message = res.statusText;
    try { message = (await res.json()).error || message; } catch (e) { /* no body */ }
    throw new Error(message);
  }
  return res.status === 204 ? null : res.json();
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}
