# Simple guide

## The app

1. The browser opens the **React** pages from nginx.
2. When you click something, the page calls the **API**. nginx passes the call to the backend.
3. The backend checks your session and role, applies the rules and asks **PostgreSQL**.

**Why three tiers?** Each part has one job. We can change or scale one without touching the others, and
the database is never open to the internet.

**How is double booking stopped?** A unique index on doctor, day and time. If two patients click at the
same moment, the database accepts one and refuses the other.

## The tools

| Tool | In one sentence |
| --- | --- |
| Git and GitHub | Keep the code and its history, and let us review changes in pull requests |
| GitHub Actions | Tests every pull request before it can be merged |
| Docker | Packs each tier with everything it needs, so it runs the same everywhere |
| Terraform | Creates the servers, network and firewall on AWS from code |
| Ansible | Installs and sets up the software on those servers |
| Jenkins | Runs the pipeline by itself after each change on `main` |
| SonarQube | Looks for bugs, security problems and missing tests in the code |
| Trivy | Looks for known vulnerabilities in the Docker images |
| Playwright | Uses the site in a real browser like a person would |
| Amazon ECR | Stores the finished Docker images |
| Kubernetes | Keeps the right number of copies running and replaces broken ones |
| Prometheus | Collects numbers from the servers and checks that the sites answer |
| Grafana | Shows those numbers as charts |
| Alertmanager | Receives an alert when something is down |

## Questions a teacher may ask

- **What happens when a test fails?** Jenkins stops, later stages do not run, and the live site stays as it is.
- **What if a pod crashes?** Kubernetes starts it again. The other copy keeps answering.
- **What if the database pod is deleted?** Its data is on a persistent volume, so a new pod finds it again.
- **Terraform or Ansible?** Terraform creates the servers. Ansible sets up the software inside them.
- **Where are the passwords?** They are made on the server. They are not in the code or on GitHub.
