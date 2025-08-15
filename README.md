# Farms Pipeline

Data ingestion and processing pipeline for farm shop listings.

## Scheduled Jobs

This repository contains GitHub Actions workflows for automated data ingestion:

### Nightly Pipeline
- **Schedule**: Daily at 2 AM UTC
- **Workflow**: `.github/workflows/nightly.yml`
- **Purpose**: Safe, isolated nightly data processing
- **Current**: Runs seed ingestion (scaffolding for future Crawl4AI jobs)

### Daily Ingestion
- **Schedule**: Daily at 2 AM UTC
- **Workflow**: `.github/workflows/scheduled-ingestion.yml`
- **Purpose**: Regular data updates and maintenance

### Manual Ingestion
- **Trigger**: Manual via GitHub Actions
- **Workflow**: `.github/workflows/manual-ingestion.yml`
- **Options**: seed, csv, crawl
- **Purpose**: On-demand data processing

## Ingestion Types

### Seed Data (`npm run seed`)
- Processes `data/seed_verified.csv`
- Inserts verified farm listings
- Uses UUID generation for missing IDs

### CSV Processing (`npm run csv`)
- TODO: Process CSV files from data/ directory
- Batch import of farm shop data
- Validation and normalization

### Web Crawling (`npm run crawl`)
- TODO: Crawl4AI integration
- Web scraping of farm shop websites
- Automatic data extraction

## Environment Setup

1. Copy `.env.example` to `.env`
2. Set `DATABASE_WRITE_URL` with write-enabled connection
3. Ensure database schema is ready

## GitHub Secrets

Required secrets for GitHub Actions:
- `DATABASE_URL_RW`: Write-enabled database connection string (for nightly workflow)
- `DATABASE_WRITE_URL`: Write-enabled database connection string (for other workflows)

## Local Development

```bash
# Install dependencies
npm install

# Run seed ingestion
npm run seed

# Run CSV processing (when implemented)
npm run csv

# Run web crawling (when implemented)
npm run crawl
```

## Security

- Uses write-enabled database connection only
- No frontend dependencies
- Isolated from public-facing code
- Scheduled jobs run in separate repository
- Nightly workflow is safe and non-destructive
