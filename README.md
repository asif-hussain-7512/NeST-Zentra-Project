# Zentra - Smart Scheduler

Zentra is a smart scheduler and productivity app. Users can log in, manage tasks, plan events on a calendar, read notifications, view analytics and change account settings. The project demonstrates a complete DevOps workflow: source control on GitHub, Docker containers for the frontend and backend, a GitHub Actions CI/CD pipeline, and deployment on an AWS EC2 instance.

## Key features

- Login against the backend (`POST /api/auth/login`)
- Task manager: add, complete and delete tasks (stored by the backend)
- Calendar with month navigation and the ability to add events
- Dashboard, analytics and notifications driven by live API data
- Settings page that saves to the backend
- Home page shows the live backend status (`/api/health`)

## Technologies used

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript (served by Nginx) |
| Backend | Node.js 20 REST API (no external runtime dependencies) |
| Containers | Docker, Docker Compose |
| CI/CD | GitHub Actions, Docker Hub |
| OS | Ubuntu Linux (EC2 host), Alpine Linux (containers) |
| Cloud | AWS VPC, subnet, internet gateway, security group, EC2 |

The data is held in memory, so no database or database credentials are involved. It resets when the backend container restarts.

## Project structure

```
zentra/
├── frontend/
│   ├── Dockerfile               <- frontend image (Nginx)
│   ├── nginx.conf.template      <- serves pages, proxies /api to the backend
│   └── public/                  <- the 8 HTML pages + js/api.js
├── backend/
│   ├── Dockerfile               <- backend image (Node)
│   ├── package.json
│   ├── src/app.js               <- routes and logic
│   ├── src/server.js            <- entry point
│   └── test/api.test.js         <- automated API tests
├── .github/workflows/ci-cd.yml  <- CI/CD workflow
├── deploy/ec2-setup.sh          <- one-time EC2 server setup
├── docker-compose.yml
├── .env.example
├── DEPLOYMENT.md                <- AWS + GitHub setup steps
└── README.md
```

## How the frontend talks to the backend

The pages call the API with relative URLs such as `/api/tasks`. Nginx in the frontend container forwards `/api/` to the backend container over the Docker network, so the backend port is never exposed to the internet.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/login` | Demo login |
| GET | `/api/dashboard` | Dashboard cards and activity |
| GET / POST | `/api/tasks` | List / create tasks |
| PATCH / DELETE | `/api/tasks/:id` | Complete / delete a task |
| GET / POST | `/api/events` | List / create calendar events |
| GET / DELETE | `/api/notifications` | List / clear notifications |
| GET | `/api/analytics` | Analytics (task numbers computed from tasks) |
| GET / PUT | `/api/settings` | Read / update settings |

## Environment variables

Defined in `.env.example`. Copy it to `.env` (never commit `.env`).

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Backend port inside Docker | `5000` |
| `FRONTEND_PORT` | Public port of the frontend | `80` |
| `CORS_ORIGIN` | Only needed if the frontend is served from another origin | empty |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | Demo login credentials | `asif@example.com` / `zentra123` |
| `DOCKERHUB_USERNAME` | Used to name images in compose | `zentra` |

## Run locally

```bash
# 1. Run the tests
cd backend && npm test && cd ..

# 2. Build and start both containers
docker compose up -d --build

# 3. Verify
docker ps
curl http://localhost/api/health
docker logs zentra-backend
```

Open http://localhost and log in with the demo credentials. Stop with `docker compose down`.

Build and run the images individually:

```bash
docker build -t zentra-backend ./backend
docker build -t zentra-frontend ./frontend
docker network create zentra-net
docker run -d --name backend --network zentra-net zentra-backend
docker run -d --name zentra-frontend --network zentra-net -p 80:80 zentra-frontend
```

## CI/CD pipeline

`.github/workflows/ci-cd.yml` runs on every push to `main`:

1. **build-and-test** - runs the backend tests, builds both images with Docker Compose and smoke-tests the stack (health endpoint through Nginx, frontend page).
2. **docker-images** - logs in to Docker Hub and pushes `zentra-backend` and `zentra-frontend` (tags `latest` and the commit SHA).
3. **deploy** - copies `docker-compose.yml` to the EC2 instance over SSH, pulls the new images, restarts the containers and runs `docker ps` plus a health check.

Required GitHub repository secrets: `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the AWS and secrets setup.

## Live deployment

- URL: `http://<EC2_PUBLIC_IP>` (replace with your instance address; add `:<port>` if you used a custom port)
- Only ports 80 (HTTP) and 22 (SSH) are open in the security group.
