# Project 3: Containerized App on ECS Fargate

Deploy a Product Catalog API to AWS ECS Fargate with automated CI/CD using GitHub Actions and Terraform.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         GitHub Actions                              │
│                                                                     │
│  ┌──────────┐   ┌──────────────┐   ┌───────────┐   ┌───────────┐  │
│  │  Lint &   │──>│  Build &     │──>│ Terraform │──>│ Deploy &  │  │
│  │  Test     │   │  Push to ECR │   │ Apply     │   │ Verify    │  │
│  └──────────┘   └──────┬───────┘   └─────┬─────┘   └─────┬─────┘  │
│                         │                 │               │         │
└─────────────────────────┼─────────────────┼───────────────┼─────────┘
                          │                 │               │
                          v                 v               v
┌─────────────────────────────────────────────────────────────────────┐
│                            AWS Cloud                                │
│                                                                     │
│  ┌──────────────┐    ┌──────────────────────────────────────────┐   │
│  │              │    │           VPC (10.0.0.0/16)              │   │
│  │     ECR      │    │                                          │   │
│  │  Repository  │    │  ┌────────────────┐  ┌────────────────┐  │   │
│  │              │    │  │ Public Subnet  │  │ Public Subnet  │  │   │
│  │  product-    │    │  │   AZ-1         │  │   AZ-2         │  │   │
│  │  catalog:tag │    │  │                │  │                │  │   │
│  │              │    │  │  ┌──────────┐  │  │  ┌──────────┐  │  │   │
│  └──────┬───────┘    │  │  │  Fargate │  │  │  │  Fargate │  │  │   │
│         │            │  │  │   Task   │  │  │  │   Task   │  │  │   │
│         └───────────────│──│ (active) │  │  │  │ (standby)│  │  │   │
│                      │  │  └──────────┘  │  │  └──────────┘  │  │   │
│                      │  └────────────────┘  └────────────────┘  │   │
│                      │                                          │   │
│                      │  ┌─────────────────────────────────────┐ │   │
│                      │  │  Security Group: port 3000 inbound  │ │   │
│                      │  └─────────────────────────────────────┘ │   │
│                      └──────────────────────────────────────────┘   │
│                                                                     │
│  ┌──────────────────────────┐  ┌─────────────────────────────────┐  │
│  │     ECS Cluster          │  │  CloudWatch Logs                │  │
│  │  product-catalog-cluster │  │  /ecs/product-catalog           │  │
│  └──────────────────────────┘  └─────────────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Project Structure

```
project3-ecs-fargate/
├── app/
│   ├── src/
│   │   ├── index.js          # Product Catalog API
│   │   └── index.test.js     # API tests
│   ├── package.json
│   ├── Dockerfile            # Multi-stage build
│   └── .dockerignore
├── terraform/
│   ├── main.tf               # Provider config
│   ├── variables.tf          # Input variables
│   ├── outputs.tf            # Output values
│   ├── ecr.tf                # ECR repository
│   ├── ecs.tf                # ECS cluster, task, service, IAM
│   └── vpc.tf                # VPC, subnets, security group
├── .github/
│   └── workflows/
│       └── deploy.yml        # 4-job CI/CD pipeline
├── scripts/
│   ├── get-app-url.sh        # Get running task URL
│   └── local-test.sh         # Local Docker test
├── docker-compose.yml        # Local development
├── .gitignore
└── README.md
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | Service info and available endpoints |
| GET | `/health` | Health check (used by ECS) |
| GET | `/products` | List all products |
| GET | `/products?category=X` | Filter products by category |
| GET | `/products/:id` | Get a single product |
| POST | `/products` | Create a new product |
| PUT | `/products/:id` | Update a product |
| DELETE | `/products/:id` | Delete a product |

## CI/CD Pipeline (4 Jobs)

| Job | Description |
|-----|-------------|
| **Lint & Test** | Installs deps, runs linter and Node.js test suite |
| **Build & Push** | Builds Docker image, pushes to ECR with commit SHA tag |
| **Terraform** | Runs `terraform init`, `plan`, and `apply` |
| **Deploy & Verify** | Forces new ECS deployment, waits for stability, prints app URL |

## Prerequisites

- AWS account with IAM user (programmatic access)
- GitHub repository with secrets configured
- Docker installed (for local testing)
- Terraform >= 1.0 and AWS CLI (for manual operations)

## GitHub Secrets Required

| Secret | Description |
|--------|-------------|
| `AWS_ACCESS_KEY_ID` | IAM access key |
| `AWS_SECRET_ACCESS_KEY` | IAM secret key |

## Local Development

### Run with Docker Compose

```bash
docker compose up --build
# API available at http://localhost:3000
```

### Run locally with Node.js

```bash
cd app
npm install
npm run dev
```

### Run the automated local test

```bash
./scripts/local-test.sh
```

## Deployment

### Automatic (GitHub Actions)

Push to `main` branch triggers the full pipeline.

### Manual Terraform

```bash
cd terraform
terraform init
terraform plan -var="container_image=YOUR_ECR_IMAGE_URI"
terraform apply -var="container_image=YOUR_ECR_IMAGE_URI"
```

### Get the running app URL

```bash
./scripts/get-app-url.sh
```

## Key Design Decisions

- **Multi-stage Dockerfile**: Separates dependency install from runtime for smaller images
- **Non-root user**: Container runs as `appuser` for security
- **dumb-init**: Proper PID 1 signal handling for graceful shutdown
- **ECR lifecycle policy**: Keeps only the last 5 images to control storage costs
- **Public subnets with public IP**: Simplest approach for demo; production would use ALB + private subnets
- **Rolling deployment**: `deployment_minimum_healthy_percent=100` ensures zero-downtime updates

## Cleanup

Destroy all AWS resources to stop charges:

```bash
cd terraform
terraform destroy -var="container_image=dummy"
```

## Cost Estimate

ECS Fargate with 0.25 vCPU / 512 MB: ~$0.50-2.00/month for demo workloads.
Always run `terraform destroy` after demonstrations.
