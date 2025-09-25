#!/bin/bash

# PROgress Tracker V2 - Modern Stack Deployment Script
# React + Node.js + TypeScript + BigQuery + Gemini AI

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID=""
REGION="us-central1"
BACKEND_SERVICE="progress-tracker-backend"
FRONTEND_SERVICE="progress-tracker-frontend"
DATASET_ID="progress_tracker"
SERVICE_ACCOUNT_NAME="progress-tracker-sa"
REDIS_INSTANCE="progress-tracker-redis"

# Function to print colored output
print_color() {
    echo -e "${2}${1}${NC}"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# ASCII Art Banner
show_banner() {
    print_color "
╔══════════════════════════════════════════════════════════════╗
║     PROgress Tracker V2 - Modern Stack Deployment           ║
║     React + Node.js + TypeScript + BigQuery + Gemini AI     ║
║     © 2025 Breast Cancer Canada                             ║
╚══════════════════════════════════════════════════════════════╝
    " "$MAGENTA"
}

# Check prerequisites
check_prerequisites() {
    print_color "\n🔍 Checking prerequisites..." "$YELLOW"
    
    local missing_deps=()
    
    if ! command_exists gcloud; then
        missing_deps+=("gcloud CLI")
    fi
    
    if ! command_exists docker; then
        missing_deps+=("Docker")
    fi
    
    if ! command_exists node; then
        missing_deps+=("Node.js")
    fi
    
    if ! command_exists npm; then
        missing_deps+=("npm")
    fi
    
    if [ ${#missing_deps[@]} -ne 0 ]; then
        print_color "\n❌ Missing dependencies:" "$RED"
        for dep in "${missing_deps[@]}"; do
            echo "  - $dep"
        done
        echo ""
        echo "Please install missing dependencies and try again."
        exit 1
    fi
    
    print_color "✅ All prerequisites met!" "$GREEN"
}

# Get project configuration
get_project_config() {
    print_color "\n📋 Project Configuration" "$BLUE"
    
    # Get project ID
    if [ -z "$PROJECT_ID" ]; then
        read -p "Enter your GCP Project ID: " PROJECT_ID
    fi
    
    # Set project
    gcloud config set project $PROJECT_ID
    
    print_color "✅ Using project: $PROJECT_ID" "$GREEN"
}

# Enable required APIs
enable_apis() {
    print_color "\n🔧 Enabling required GCP APIs..." "$YELLOW"
    
    gcloud services enable \
        cloudbuild.googleapis.com \
        run.googleapis.com \
        containerregistry.googleapis.com \
        secretmanager.googleapis.com \
        bigquery.googleapis.com \
        aiplatform.googleapis.com \
        redis.googleapis.com
    
    print_color "✅ APIs enabled successfully" "$GREEN"
}

# Create service account
create_service_account() {
    print_color "\n👤 Setting up service account..." "$YELLOW"
    
    # Check if service account exists
    if ! gcloud iam service-accounts describe ${SERVICE_ACCOUNT_NAME}@${PROJECT_ID}.iam.gserviceaccount.com >/dev/null 2>&1; then
        gcloud iam service-accounts create ${SERVICE_ACCOUNT_NAME} \
            --display-name="Progress Tracker Service Account"
    fi
    
    # Grant necessary roles
    local roles=(
        "roles/bigquery.dataEditor"
        "roles/bigquery.jobUser"
        "roles/secretmanager.secretAccessor"
        "roles/storage.objectAdmin"
        "roles/redis.editor"
    )
    
    for role in "${roles[@]}"; do
        print_color "  Granting $role..." "$YELLOW"
        gcloud projects add-iam-policy-binding ${PROJECT_ID} \
            --member="serviceAccount:${SERVICE_ACCOUNT_NAME}@${PROJECT_ID}.iam.gserviceaccount.com" \
            --role="$role" \
            --condition=None >/dev/null 2>&1 || true
    done
    
    print_color "✅ Service account configured" "$GREEN"
}

# Set up Redis instance
setup_redis() {
    print_color "\n💾 Setting up Redis instance..." "$YELLOW"
    
    # Check if Redis instance exists
    if ! gcloud redis instances describe $REDIS_INSTANCE --region=$REGION >/dev/null 2>&1; then
        print_color "Creating Redis instance (this may take 5-10 minutes)..." "$YELLOW"
        
        gcloud redis instances create $REDIS_INSTANCE \
            --size=1 \
            --region=$REGION \
            --redis-version=redis_6_x \
            --tier=basic
    else
        print_color "Redis instance already exists" "$GREEN"
    fi
    
    # Get Redis host
    REDIS_HOST=$(gcloud redis instances describe $REDIS_INSTANCE \
        --region=$REGION \
        --format="value(host)")
    
    print_color "✅ Redis configured at: $REDIS_HOST" "$GREEN"
}

# Create BigQuery dataset
setup_bigquery() {
    print_color "\n📊 Setting up BigQuery..." "$YELLOW"
    
    # Create dataset
    bq mk --dataset \
        --location=US \
        --description="Progress Tracker breast cancer survey data" \
        ${PROJECT_ID}:${DATASET_ID} 2>/dev/null || true
    
    print_color "✅ BigQuery dataset ready" "$GREEN"
}

# Configure secrets
setup_secrets() {
    print_color "\n🔐 Configuring secrets..." "$YELLOW"
    
    # Get credentials
    echo ""
    print_color "Please provide the following credentials:" "$BLUE"
    
    read -p "Gmail address for OTP: " MAIL_USERNAME
    read -s -p "Gmail App Password: " MAIL_PASSWORD
    echo ""
    read -p "Gemini API Key (get from https://makersuite.google.com): " GEMINI_API_KEY
    
    # Generate JWT secret
    JWT_SECRET=$(openssl rand -hex 32)
    
    # Create secrets in Secret Manager
    echo -n "$JWT_SECRET" | gcloud secrets create progress-tracker-jwt-secret --data-file=- 2>/dev/null || \
        echo -n "$JWT_SECRET" | gcloud secrets versions add progress-tracker-jwt-secret --data-file=-
    
    echo -n "$MAIL_USERNAME" | gcloud secrets create progress-tracker-mail-username --data-file=- 2>/dev/null || \
        echo -n "$MAIL_USERNAME" | gcloud secrets versions add progress-tracker-mail-username --data-file=-
    
    echo -n "$MAIL_PASSWORD" | gcloud secrets create progress-tracker-mail-password --data-file=- 2>/dev/null || \
        echo -n "$MAIL_PASSWORD" | gcloud secrets versions add progress-tracker-mail-password --data-file=-
    
    echo -n "$GEMINI_API_KEY" | gcloud secrets create progress-tracker-gemini-key --data-file=- 2>/dev/null || \
        echo -n "$GEMINI_API_KEY" | gcloud secrets versions add progress-tracker-gemini-key --data-file=-
    
    print_color "✅ Secrets configured" "$GREEN"
}

# Build and deploy backend
deploy_backend() {
    print_color "\n🚀 Building and deploying backend..." "$YELLOW"
    
    cd backend
    
    # Build Docker image
    docker build -t gcr.io/${PROJECT_ID}/${BACKEND_SERVICE}:latest .
    
    # Push to Container Registry
    docker push gcr.io/${PROJECT_ID}/${BACKEND_SERVICE}:latest
    
    # Deploy to Cloud Run
    gcloud run deploy ${BACKEND_SERVICE} \
        --image gcr.io/${PROJECT_ID}/${BACKEND_SERVICE}:latest \
        --region ${REGION} \
        --platform managed \
        --allow-unauthenticated \
        --memory 4Gi \
        --cpu 4 \
        --min-instances 1 \
        --max-instances 100 \
        --timeout 300 \
        --port 8080 \
        --service-account ${SERVICE_ACCOUNT_NAME}@${PROJECT_ID}.iam.gserviceaccount.com \
        --set-env-vars "NODE_ENV=production,GCP_PROJECT_ID=${PROJECT_ID},BQ_DATASET_ID=${DATASET_ID},REDIS_URL=redis://${REDIS_HOST}:6379" \
        --set-secrets "JWT_SECRET=progress-tracker-jwt-secret:latest,MAIL_USERNAME=progress-tracker-mail-username:latest,MAIL_PASSWORD=progress-tracker-mail-password:latest,GEMINI_API_KEY=progress-tracker-gemini-key:latest"
    
    # Get backend URL
    BACKEND_URL=$(gcloud run services describe ${BACKEND_SERVICE} --region=${REGION} --format="value(status.url)")
    
    print_color "✅ Backend deployed at: $BACKEND_URL" "$GREEN"
    
    cd ..
}

# Build and deploy frontend
deploy_frontend() {
    print_color "\n🚀 Building and deploying frontend..." "$YELLOW"
    
    cd frontend
    
    # Build Docker image with API URL
    docker build \
        --build-arg REACT_APP_API_URL="${BACKEND_URL}/api" \
        --build-arg REACT_APP_ENVIRONMENT="production" \
        -t gcr.io/${PROJECT_ID}/${FRONTEND_SERVICE}:latest .
    
    # Push to Container Registry
    docker push gcr.io/${PROJECT_ID}/${FRONTEND_SERVICE}:latest
    
    # Deploy to Cloud Run
    gcloud run deploy ${FRONTEND_SERVICE} \
        --image gcr.io/${PROJECT_ID}/${FRONTEND_SERVICE}:latest \
        --region ${REGION} \
        --platform managed \
        --allow-unauthenticated \
        --memory 2Gi \
        --cpu 2 \
        --min-instances 1 \
        --max-instances 50 \
        --port 3000
    
    # Get frontend URL
    FRONTEND_URL=$(gcloud run services describe ${FRONTEND_SERVICE} --region=${REGION} --format="value(status.url)")
    
    print_color "✅ Frontend deployed at: $FRONTEND_URL" "$GREEN"
    
    cd ..
}

# Create BigQuery views
create_bigquery_views() {
    print_color "\n📈 Creating BigQuery analytics views..." "$YELLOW"
    
    cat > create_views.sql << EOF
-- Dashboard metrics view
CREATE OR REPLACE VIEW \`${PROJECT_ID}.${DATASET_ID}.dashboard_metrics\` AS
SELECT 
    DATE(analysis_timestamp) as date,
    COUNT(DISTINCT upload_id) as daily_uploads,
    COUNT(DISTINCT user_email) as active_users,
    SUM(total_patients) as total_patients,
    AVG(completion_rate) as avg_completion
FROM \`${PROJECT_ID}.${DATASET_ID}.analytics_results\`
GROUP BY date
ORDER BY date DESC;

-- Patient summary view
CREATE OR REPLACE VIEW \`${PROJECT_ID}.${DATASET_ID}.patient_summary\` AS
SELECT 
    upload_id,
    COUNT(DISTINCT patient_id) as total_patients,
    AVG(progress_percentage) as avg_progress,
    COUNT(CASE WHEN status = 'Completed' THEN 1 END) as completed_count
FROM \`${PROJECT_ID}.${DATASET_ID}.patient_journeys\`
GROUP BY upload_id;
EOF

    bq query --use_legacy_sql=false < create_views.sql
    
    print_color "✅ BigQuery views created" "$GREEN"
}

# Test deployment
test_deployment() {
    print_color "\n🧪 Testing deployment..." "$YELLOW"
    
    # Test backend health
    print_color "Testing backend..." "$YELLOW"
    if curl -s "${BACKEND_URL}/health" | grep -q "healthy"; then
        print_color "✅ Backend is healthy" "$GREEN"
    else
        print_color "❌ Backend health check failed" "$RED"
    fi
    
    # Test frontend
    print_color "Testing frontend..." "$YELLOW"
    if curl -s "${FRONTEND_URL}" | grep -q "PROgress Tracker"; then
        print_color "✅ Frontend is accessible" "$GREEN"
    else
        print_color "❌ Frontend check failed" "$RED"
    fi
}

# Main deployment flow
main() {
    show_banner
    check_prerequisites
    get_project_config
    
    print_color "\n🚀 Starting deployment process..." "$BLUE"
    
    enable_apis
    create_service_account
    setup_redis
    setup_bigquery
    setup_secrets
    deploy_backend
    deploy_frontend
    create_bigquery_views
    test_deployment
    
    print_color "\n
╔══════════════════════════════════════════════════════════════╗
║                    DEPLOYMENT COMPLETE! 🎉                   ║
╚══════════════════════════════════════════════════════════════╝
    " "$GREEN"
    
    print_color "📋 Deployment Summary:" "$BLUE"
    echo ""
    echo "  Frontend URL:  $FRONTEND_URL"
    echo "  Backend URL:   $BACKEND_URL"
    echo "  Project ID:    $PROJECT_ID"
    echo "  Region:        $REGION"
    echo "  BigQuery:      ${PROJECT_ID}.${DATASET_ID}"
    echo ""
    print_color "📚 Next Steps:" "$YELLOW"
    echo "  1. Visit $FRONTEND_URL"
    echo "  2. Login with your @progresstracker.ca email"
    echo "  3. Upload survey data"
    echo "  4. View AI-powered insights"
    echo ""
    print_color "📊 Monitoring:" "$YELLOW"
    echo "  Cloud Run: https://console.cloud.google.com/run?project=${PROJECT_ID}"
    echo "  BigQuery:  https://console.cloud.google.com/bigquery?project=${PROJECT_ID}"
    echo "  Logs:      https://console.cloud.google.com/logs?project=${PROJECT_ID}"
    echo ""
    print_color "Thank you for using PROgress Tracker V2!" "$MAGENTA"
}

# Run main function
main
