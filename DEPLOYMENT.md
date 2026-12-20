# Zentra: Complete Setup and Deployment Guide

Follow the steps in order. Every step ends with a check.

## 1. Test locally

Needs Docker Desktop and Node.js 20+.

```bash
cd zentra
cd backend && npm test && cd ..
cp .env.example .env
docker compose up -d --build
docker ps
```

Open http://localhost and log in with `asif@example.com` and the `DEMO_PASSWORD` from your `.env` (if you did not set one, the default is `zentra123`). Add a task and open the Calendar.
If port 80 is busy, set `FRONTEND_PORT=8080` in `.env` and use http://localhost:8080.
Stop with `docker compose down`.

## 2. Create the GitHub repository

Create an empty public repo (no README), then:

```bash
git init
git add .
git status            # .env must NOT be listed
git commit -m "feat: add Zentra frontend, backend and Docker setup"
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

The first workflow run fails until step 6 is done. That is expected.

## 3. Docker Hub

Create an account, then Account Settings > Security > New Access Token (Read & Write). Copy it.

## 4. AWS networking

Use the same region for everything.

| Item | Setting |
|---|---|
| VPC | `zentra-vpc`, CIDR `10.0.0.0/16` |
| Subnet | `zentra-public-subnet`, `10.0.1.0/24`, enable auto-assign public IPv4 |
| Internet gateway | `zentra-igw`, attached to the VPC |
| Route table | route `0.0.0.0/0` to `zentra-igw`, associated with the subnet |
| Security group `zentra-sg` | inbound 22 (SSH) and 80 (HTTP) from `0.0.0.0/0` |

Do not open port 5000. If you serve the app on a custom port (see step 5), open that port instead of 80.

## 5. Launch EC2

- Ubuntu 24.04 LTS, t3.micro (or t2.micro), your VPC, subnet and `zentra-sg`.
- Create key pair `zentra-key` (.pem) and keep it safe. Never commit it.
- Optional: attach an Elastic IP so the address survives a stop/start.

**Already have an EC2 instance running another project?** Launch a new one for Zentra, or stop the old app first. Two apps cannot share port 80, and deploying here replaces whatever the old containers served. To run both, use `FRONTEND_PORT=8080` during server setup and open port 8080 in the security group.

## 6. Prepare the server

```bash
chmod 400 zentra-key.pem
ssh -i zentra-key.pem ubuntu@<EC2_PUBLIC_IP>
curl -fsSLO https://raw.githubusercontent.com/<username>/<repo>/main/deploy/ec2-setup.sh
bash ec2-setup.sh
exit
```

The script installs Docker, creates `~/zentra/.env` (port and demo password, kept only on the server). Log in again so the docker group applies, then check `docker --version && docker compose version`.

## 7. GitHub secrets

Repo > Settings > Secrets and variables > Actions:

| Secret | Value |
|---|---|
| `DOCKERHUB_USERNAME` | Docker Hub username |
| `DOCKERHUB_TOKEN` | token from step 3 |
| `EC2_HOST` | EC2 public (or Elastic) IP |
| `EC2_USER` | `ubuntu` |
| `EC2_SSH_KEY` | full contents of `zentra-key.pem` |

## 8. Run the pipeline

1. Actions tab > open the failed run > Re-run all jobs.
2. After `docker-images` finishes once, make both Docker Hub repos (`zentra-backend`, `zentra-frontend`) **Public**, then re-run the workflow so `deploy` succeeds.
3. Expect three green jobs: build-and-test, docker-images, deploy.

## 9. Verify

- Browser: `http://<EC2_PUBLIC_IP>` (plus `:<port>` if custom). Footer shows "Backend status: online". Log in, add and complete a task.
- EC2: `docker ps` shows `zentra-frontend` and `zentra-backend`; `docker logs zentra-backend`.
- Take screenshots: running app with URL visible, `docker ps`, and the successful Actions run.

## 10. CI/CD demo (required)

Start screen recording. Change a visible line (for example the heading in `frontend/public/index.html`), then:

```bash
git commit -am "feat: update homepage heading"
git push origin main
```

Show the workflow running in the Actions tab, then refresh the site to show the change.

## 11. Finish

Put your live URL in `README.md`, commit and push. Submit the repo URL, Actions run, live URL, screenshots and recording.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `permission denied` for docker on EC2 | Log out and back in after setup |
| Deploy step times out | Port 22 closed in the security group |
| `pull access denied` on EC2 | Docker Hub repos are private; make them public |
| App loads but data is missing | `docker logs zentra-backend`, check `/api/health` |
| Site unreachable on custom port | Open that port in the security group |

## Clean-up

After grading, stop or terminate the instance and release unused Elastic IPs to avoid charges.
