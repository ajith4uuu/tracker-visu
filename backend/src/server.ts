/**
 * PROgress Tracker Backend Server
 * Modern Node.js/Express server with TypeScript
 */

import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import fileUpload from 'express-fileupload';
import dotenv from 'dotenv';
import { createServer } from 'http';
import winston from 'winston';

// Import routes
import authRoutes from './routes/auth.routes';
import uploadRoutes from './routes/upload.routes';
import analyticsRoutes from './routes/analytics.routes';
import patientRoutes from './routes/patient.routes';
import bigqueryRoutes from './routes/bigquery.routes';

// Import services
import { BigQueryService } from './services/bigquery.service';
import { RedisService } from './services/redis.service';

// Load environment variables
dotenv.config();

// Logger configuration
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

class Server {
  private app: Application;
  private port: number;
  private server: any;

  constructor() {
    this.app = express();
    this.port = parseInt(process.env.PORT || '8080');
    this.initializeMiddleware();
    this.initializeRoutes();
    this.initializeServices();
    this.initializeErrorHandling();
  }

  private initializeMiddleware(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }));

    // CORS configuration
    const corsOptions = {
      origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
      credentials: true,
      optionsSuccessStatus: 200,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    };
    this.app.use(cors(corsOptions));

    // Compression
    this.app.use(compression());

    // Body parsing
    this.app.use(express.json({ limit: '50mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '50mb' }));

    // File upload
    this.app.use(fileUpload({
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
      tempFileDir: '/tmp/',
      useTempFiles: true,
      safeFileNames: true,
      preserveExtension: true,
      abortOnLimit: true,
      createParentPath: true,
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // Limit each IP to 100 requests per windowMs
      message: 'Too many requests from this IP, please try again later.',
      standardHeaders: true,
      legacyHeaders: false,
    });
    this.app.use('/api/', limiter);

    // Auth-specific rate limiting for OTP
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 5, // Max 5 OTP requests per 15 minutes
      skipSuccessfulRequests: true,
    });
    this.app.use('/api/auth/send-otp', authLimiter);

    // Request logging
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      logger.info(`${req.method} ${req.path} - ${req.ip}`);
      next();
    });
  }

  private initializeRoutes(): void {
    // Health check
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'progress-tracker-backend',
        version: '2.0.0',
        environment: process.env.NODE_ENV || 'development',
        features: {
          bigquery: !!process.env.GCP_PROJECT_ID,
          gemini: !!process.env.GEMINI_API_KEY,
          redis: !!process.env.REDIS_URL,
        }
      });
    });

    // API routes
    this.app.use('/api/auth', authRoutes);
    this.app.use('/api/upload', uploadRoutes);
    this.app.use('/api/analytics', analyticsRoutes);
    this.app.use('/api/patients', patientRoutes);
    this.app.use('/api/bigquery', bigqueryRoutes);

    // Serve React app in production
    if (process.env.NODE_ENV === 'production') {
      this.app.use(express.static('../frontend/build'));
      this.app.get('*', (req: Request, res: Response) => {
        res.sendFile('index.html', { root: '../frontend/build' });
      });
    }
  }

  private async initializeServices(): Promise<void> {
    try {
      // Initialize BigQuery
      if (process.env.GCP_PROJECT_ID) {
        logger.info('Initializing BigQuery service...');
        const bqService = BigQueryService.getInstance();
        await bqService.ensureDatasetExists();
        logger.info('BigQuery service initialized successfully');
      }

      // Initialize Redis
      if (process.env.REDIS_URL) {
        logger.info('Initializing Redis service...');
        const redisService = RedisService.getInstance();
        await redisService.connect();
        logger.info('Redis service initialized successfully');
      }

      logger.info('All services initialized successfully');
    } catch (error) {
      logger.error('Service initialization error:', error);
      // Don't exit - services can be initialized on-demand
    }
  }

  private initializeErrorHandling(): void {
    // 404 handler
    this.app.use((req: Request, res: Response) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Cannot ${req.method} ${req.path}`,
        timestamp: new Date().toISOString()
      });
    });

    // Global error handler
    this.app.use((err: any, req: Request, res: Response, next: NextFunction) => {
      logger.error('Unhandled error:', err);

      // Don't leak error details in production
      const isDevelopment = process.env.NODE_ENV === 'development';
      
      res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error',
        ...(isDevelopment && { stack: err.stack }),
        timestamp: new Date().toISOString()
      });
    });
  }

  public start(): void {
    this.server = createServer(this.app);
    
    this.server.listen(this.port, () => {
      logger.info(`
        ================================================
        🚀 PROgress Tracker Backend Server Started
        ================================================
        📍 Port: ${this.port}
        🌍 Environment: ${process.env.NODE_ENV || 'development'}
        📊 BigQuery: ${process.env.GCP_PROJECT_ID ? 'Enabled' : 'Disabled'}
        🤖 Gemini AI: ${process.env.GEMINI_API_KEY ? 'Enabled' : 'Disabled'}
        💾 Redis: ${process.env.REDIS_URL ? 'Enabled' : 'Disabled'}
        ================================================
      `);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      logger.info('SIGTERM signal received: closing HTTP server');
      this.server.close(() => {
        logger.info('HTTP server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      logger.info('SIGINT signal received: closing HTTP server');
      this.server.close(() => {
        logger.info('HTTP server closed');
        process.exit(0);
      });
    });
  }
}

// Start server
const server = new Server();
server.start();

export default server;
