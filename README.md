# Clinic Appointments

A three-tier web app for a small clinic. Patients book free times with a doctor, doctors run their
schedule, and an admin manages doctors and sees the numbers. It is built, tested, deployed and
monitored by a DevOps pipeline on AWS.

| Tier | Technology | Job |
| --- | --- | --- |
| Presentation | React, TypeScript, nginx | Shows the pages and passes `/api` calls on |
| Application | Node.js, Express, TypeScript | Checks who you are, applies the rules, talks to the database |
| Data | PostgreSQL | Keeps users, working hours and appointments |

The browser reaches only nginx, and only the backend reaches the database.

## What each role can do

- **Patient:** register, see free times, book and cancel visits, read the doctor's notes
- **Doctor:** see booked visits, complete them with notes, set working hours
- **Admin:** see the overview and all appointments, add doctors, activate or deactivate them

## Security

- Passwords are stored as salted scrypt hashes. Sessions are random tokens in an `HttpOnly`,
  `SameSite=Strict` cookie, and the database keeps only their hash.
- The API checks the role on every request and validates all input. SQL always uses parameters.
- Repeated wrong passwords are blocked for 15 minutes.
- The database refuses double bookings with a unique index, even when two people click together.
- Containers run without root rights, and nginx sends a strict Content-Security-Policy.
- The demo servers use plain HTTP and accept only one IP address. Use HTTPS and set
  `COOKIE_SECURE=true` before opening the site to real patients.

## Run it on a laptop

With Docker:

```bash
cp .env.example .env   # then change the passwords
docker compose up --build
```

Open <http://localhost:8080>. Without Docker, the API can use a database inside Node 24. It shows
the passwords to sign in with when it starts:

```bash
cd app/backend && npm ci && npm run dev      # terminal 1
cd app/frontend && npm ci && npm run dev     # terminal 2, then open http://localhost:5173
```

## Tests

| What | How |
| --- | --- |
| Backend, with a real PostgreSQL | `bash scripts/unit-tests.sh` |
| All three tiers in a browser | `docker compose build && bash scripts/ui-tests.sh` |

## Pipeline

Work goes from `feature/*` and `fix/*` branches to `dev`, then to `main`, always through pull requests
that GitHub Actions checks. Jenkins watches `main` and runs:

unit tests → SonarQube → build images → Trivy scan → Playwright tests → push to Amazon ECR → deploy to Kubernetes

A failed step stops everything after it. The `clinic-demo` job runs the same checks on `demo/*`
branches and never deploys.

## Servers

Terraform creates three servers on AWS and Ansible sets them up.

| Server | Runs |
| --- | --- |
| `clinic-app` | The app on Docker Compose (8080) and on Kubernetes (30080) |
| `clinic-ci` | Jenkins (8080) and SonarQube (9000) |
| `clinic-monitoring` | Grafana (3000), Prometheus (9090) and Alertmanager (9093) |

```bash
export SSH_KEY=/path/to/private-key    # its .pub file must be beside it
bash infra/up.sh        # create or update everything
bash infra/stop.sh      # stop the servers
bash infra/start.sh     # start them again and show the new links
bash infra/destroy.sh   # delete everything
```

The passwords are made on the servers and stay there. `docs/GUIDE.md` explains each part in simple words.
