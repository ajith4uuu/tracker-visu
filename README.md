# PROgress Tracker - Breast Cancer Survey Analytics Dashboard

![PROgress Tracker Logo](static/img/logo.png)

## 🎯 Overview

PROgress Tracker is a production-ready web application designed to analyze and visualize breast cancer survey data. It provides comprehensive dashboards for both overall statistics and individual patient journeys, with secure authentication and data upload capabilities.

## ✨ Features

### 🔐 Authentication & Security
- Email-based authentication with OTP verification
- Restricted to @progresstracker.ca domain
- Session-based security with secure cookies
- HTTPS enforcement in production

### 📊 Dual Dashboard System

#### 1. Overall Statistics Dashboard
- Total patient enrollment metrics
- Survey completion rates
- Question category distribution (Demographics, Pathology, Treatment, QoL)
- Patient retention trends across time points
- Data quality metrics
- Interactive charts using Chart.js

#### 2. Individual Patient Journeys
- Patient-specific progress tracking
- Timeline visualization (Study Entry to Time G)
- Response metrics per patient
- Stage and status filtering
- Quality of life indicators
- Detailed patient modal views

### 📤 Data Management
- CSV/Excel file upload support (up to 50MB)
- Automatic data processing and categorization
- Real-time analytics generation
- Secure file handling

## 🚀 Production Deployment (GCP Cloud Run)

### Prerequisites
- Google Cloud Platform account
- `gcloud` CLI installed
- Docker installed locally
- Gmail account with App Password enabled

### Quick Deploy

1. **Clone the repository**
```bash
git clone <repository-url>
cd progress-tracker
```

2. **Set up environment variables**
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Configure Gmail App Password**
- Go to Google Account settings
- Enable 2-factor authentication
- Generate App Password for Mail
- Add to .env file

4. **Run deployment script**
```bash
chmod +x deploy.sh
./deploy.sh
```

### Manual Deployment Steps

1. **Build Docker image**
```bash
docker build -t gcr.io/YOUR_PROJECT_ID/progress-tracker:latest .
```

2. **Push to Container Registry**
```bash
docker push gcr.io/YOUR_PROJECT_ID/progress-tracker:latest
```

3. **Deploy to Cloud Run**
```bash
gcloud run deploy progress-tracker \
    --image gcr.io/YOUR_PROJECT_ID/progress-tracker:latest \
    --region us-central1 \
    --platform managed \
    --allow-unauthenticated \
    --memory 2Gi \
    --cpu 2 \
    --port 8080 \
    --set-env-vars SECRET_KEY=your-secret-key,MAIL_USERNAME=email@progresstracker.ca,MAIL_PASSWORD=app-password
```

## 📁 Project Structure

```
progress-tracker/
├── app.py                  # Main Flask application
├── requirements.txt        # Python dependencies
├── Dockerfile             # Container configuration
├── cloudbuild.yaml        # CI/CD configuration
├── deploy.sh              # Deployment script
├── .env.example           # Environment variables template
├── templates/             # HTML templates
│   ├── base.html         # Base template
│   ├── login.html        # Login page
│   ├── verify.html       # OTP verification
│   ├── upload.html       # Data upload
│   ├── dashboard.html    # Overall statistics
│   ├── patients.html     # Patient journeys
│   └── error.html        # Error page
├── static/               # Static assets
│   ├── css/
│   │   └── style.css     # Custom styles
│   ├── js/
│   │   └── main.js       # JavaScript functionality
│   └── img/
│       └── logo.png      # Progress Tracker logo
└── README.md             # Documentation
```

## 🔧 Local Development

1. **Install dependencies**
```bash
pip install -r requirements.txt
```

2. **Set environment variables**
```bash
export FLASK_ENV=development
export SECRET_KEY=dev-secret-key
export MAIL_USERNAME=your-email@progresstracker.ca
export MAIL_PASSWORD=your-app-password
```

3. **Run the application**
```bash
python app.py
```

4. **Access at** `http://localhost:8080`

## 🔑 Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `SECRET_KEY` | Flask secret key for sessions | Yes |
| `MAIL_USERNAME` | Gmail address for sending OTPs | Yes |
| `MAIL_PASSWORD` | Gmail App Password | Yes |
| `GCS_BUCKET_NAME` | Google Cloud Storage bucket | No |
| `DATABASE_URL` | PostgreSQL connection string | No |
| `REDIS_URL` | Redis connection for OTP storage | No |

## 📊 Data Format

The application expects CSV or Excel files with the following structure:
- **Record ID**: Unique patient identifier
- **Event Name**: Time points (Study Entry, Time A-G)
- **Demographics**: Age, gender, education, etc.
- **Pathology**: Tumor stage, grade, receptor status
- **Treatment**: Surgery, chemotherapy, radiation details
- **Quality of Life**: Pain, mood, fatigue measures

## 🛡️ Security Features

- **OTP Verification**: 6-digit codes with 10-minute expiry
- **Session Management**: Secure session cookies
- **File Validation**: Type and size restrictions
- **HTTPS Only**: Enforced in production
- **Non-root Container**: Security-hardened Docker image
- **Health Checks**: Automated monitoring endpoints

## 📈 Monitoring & Logging

- **Health Check Endpoint**: `/health`
- **Cloud Logging**: Integrated with GCP
- **Error Tracking**: Comprehensive error handling
- **Performance Metrics**: Cloud Run monitoring

## 🚦 CI/CD Pipeline

The project includes `cloudbuild.yaml` for automated deployment:
1. Builds Docker image on commit
2. Pushes to Container Registry
3. Deploys to Cloud Run
4. Configures environment variables
5. Sets up service account permissions

## 💡 Best Practices

1. **Scaling**: Auto-scales from 1 to 100 instances
2. **Memory**: 2GB allocated per instance
3. **Timeout**: 5-minute request timeout
4. **Cold Start**: Minimum 1 instance always running
5. **Security**: Service account with minimal permissions

## 📝 License

© 2025 Breast Cancer Canada - Patient Powered Research

## 🤝 Support

For support, email: support@progresstracker.ca

---

**Built with** ❤️ **for advancing breast cancer research through patient-powered data**