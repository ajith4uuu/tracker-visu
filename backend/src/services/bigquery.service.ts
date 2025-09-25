/**
 * BigQuery Service
 * Handles all BigQuery database operations with automatic schema creation
 */

import { BigQuery, Dataset, Table } from '@google-cloud/bigquery';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

interface SurveyData {
  uploadId: string;
  uploadTimestamp: Date;
  userEmail: string;
  recordId: string;
  eventName: string;
  patientData: any;
  rowNumber: number;
}

interface AnalyticsResult {
  analysisId: string;
  uploadId: string;
  analysisTimestamp: Date;
  userEmail: string;
  totalPatients: number;
  totalQuestions: number;
  completionRate: number;
  categories: any;
  eventDistribution: any;
  geminiInsights: string;
  qualityMetrics: any;
}

interface PatientJourney {
  journeyId: string;
  uploadId: string;
  patientId: string;
  progressPercentage: number;
  responsesCount: number;
  lastActivity: Date;
  status: string;
  stage: string;
  timelineData: any;
  qualityOfLifeScores: any;
}

export class BigQueryService {
  private static instance: BigQueryService;
  private bigquery: BigQuery;
  private datasetId: string;
  private projectId: string;
  private dataset: Dataset | null = null;

  private constructor() {
    this.projectId = process.env.GCP_PROJECT_ID || '';
    this.datasetId = process.env.BQ_DATASET_ID || 'progress_tracker';

    if (!this.projectId) {
      logger.warn('GCP_PROJECT_ID not set, BigQuery features will be disabled');
      this.bigquery = new BigQuery();
    } else {
      this.bigquery = new BigQuery({
        projectId: this.projectId,
        keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS
      });
    }
  }

  public static getInstance(): BigQueryService {
    if (!BigQueryService.instance) {
      BigQueryService.instance = new BigQueryService();
    }
    return BigQueryService.instance;
  }

  /**
   * Ensure dataset and tables exist
   */
  public async ensureDatasetExists(): Promise<void> {
    try {
      if (!this.projectId) {
        logger.warn('Cannot create dataset without project ID');
        return;
      }

      // Check if dataset exists
      const [datasets] = await this.bigquery.getDatasets();
      const datasetExists = datasets.some(d => d.id === this.datasetId);

      if (!datasetExists) {
        // Create dataset
        const [dataset] = await this.bigquery.createDataset(this.datasetId, {
          location: 'US',
          description: 'Progress Tracker breast cancer survey data'
        });
        this.dataset = dataset;
        logger.info(`Dataset ${this.datasetId} created`);
      } else {
        this.dataset = this.bigquery.dataset(this.datasetId);
        logger.info(`Dataset ${this.datasetId} already exists`);
      }

      // Create tables if they don't exist
      await this.createTablesIfNotExist();

    } catch (error) {
      logger.error('Error ensuring dataset exists:', error);
      throw error;
    }
  }

  /**
   * Create necessary tables with schemas
   */
  private async createTablesIfNotExist(): Promise<void> {
    const tables = [
      {
        tableId: 'survey_data',
        schema: [
          { name: 'upload_id', type: 'STRING', mode: 'REQUIRED' },
          { name: 'upload_timestamp', type: 'TIMESTAMP', mode: 'REQUIRED' },
          { name: 'user_email', type: 'STRING', mode: 'REQUIRED' },
          { name: 'record_id', type: 'STRING', mode: 'NULLABLE' },
          { name: 'event_name', type: 'STRING', mode: 'NULLABLE' },
          { name: 'patient_data', type: 'JSON', mode: 'NULLABLE' },
          { name: 'row_number', type: 'INTEGER', mode: 'NULLABLE' }
        ]
      },
      {
        tableId: 'analytics_results',
        schema: [
          { name: 'analysis_id', type: 'STRING', mode: 'REQUIRED' },
          { name: 'upload_id', type: 'STRING', mode: 'REQUIRED' },
          { name: 'analysis_timestamp', type: 'TIMESTAMP', mode: 'REQUIRED' },
          { name: 'user_email', type: 'STRING', mode: 'REQUIRED' },
          { name: 'total_patients', type: 'INTEGER', mode: 'NULLABLE' },
          { name: 'total_questions', type: 'INTEGER', mode: 'NULLABLE' },
          { name: 'completion_rate', type: 'FLOAT', mode: 'NULLABLE' },
          { name: 'categories', type: 'JSON', mode: 'NULLABLE' },
          { name: 'event_distribution', type: 'JSON', mode: 'NULLABLE' },
          { name: 'gemini_insights', type: 'STRING', mode: 'NULLABLE' },
          { name: 'quality_metrics', type: 'JSON', mode: 'NULLABLE' }
        ]
      },
      {
        tableId: 'patient_journeys',
        schema: [
          { name: 'journey_id', type: 'STRING', mode: 'REQUIRED' },
          { name: 'upload_id', type: 'STRING', mode: 'REQUIRED' },
          { name: 'patient_id', type: 'STRING', mode: 'REQUIRED' },
          { name: 'progress_percentage', type: 'FLOAT', mode: 'NULLABLE' },
          { name: 'responses_count', type: 'INTEGER', mode: 'NULLABLE' },
          { name: 'last_activity', type: 'DATE', mode: 'NULLABLE' },
          { name: 'status', type: 'STRING', mode: 'NULLABLE' },
          { name: 'stage', type: 'STRING', mode: 'NULLABLE' },
          { name: 'timeline_data', type: 'JSON', mode: 'NULLABLE' },
          { name: 'quality_of_life_scores', type: 'JSON', mode: 'NULLABLE' }
        ]
      }
    ];

    for (const { tableId, schema } of tables) {
      try {
        const table = this.dataset!.table(tableId);
        const [exists] = await table.exists();

        if (!exists) {
          const [createdTable] = await this.dataset!.createTable(tableId, {
            schema,
            description: `${tableId} for Progress Tracker`
          });
          logger.info(`Table ${tableId} created`);
        } else {
          logger.info(`Table ${tableId} already exists`);
        }
      } catch (error) {
        logger.error(`Error creating table ${tableId}:`, error);
      }
    }
  }

  /**
   * Insert survey data
   */
  public async insertSurveyData(data: any[], uploadId: string, userEmail: string): Promise<boolean> {
    try {
      if (!this.dataset) {
        logger.warn('Dataset not initialized');
        return false;
      }

      const table = this.dataset.table('survey_data');
      const rows = data.map((row, index) => ({
        upload_id: uploadId,
        upload_timestamp: new Date(),
        user_email: userEmail,
        record_id: row['Record ID'] || `R${index}`,
        event_name: row['Event Name'] || '',
        patient_data: JSON.stringify(row),
        row_number: index
      }));

      await table.insert(rows);
      logger.info(`Inserted ${rows.length} survey records`);
      return true;

    } catch (error) {
      logger.error('Error inserting survey data:', error);
      return false;
    }
  }

  /**
   * Insert analytics results
   */
  public async insertAnalyticsResult(result: AnalyticsResult): Promise<boolean> {
    try {
      if (!this.dataset) {
        logger.warn('Dataset not initialized');
        return false;
      }

      const table = this.dataset.table('analytics_results');
      await table.insert([result]);
      logger.info('Analytics result inserted');
      return true;

    } catch (error) {
      logger.error('Error inserting analytics result:', error);
      return false;
    }
  }

  /**
   * Insert patient journey data
   */
  public async insertPatientJourney(journey: PatientJourney): Promise<boolean> {
    try {
      if (!this.dataset) {
        logger.warn('Dataset not initialized');
        return false;
      }

      const table = this.dataset.table('patient_journeys');
      await table.insert([journey]);
      logger.info('Patient journey inserted');
      return true;

    } catch (error) {
      logger.error('Error inserting patient journey:', error);
      return false;
    }
  }

  /**
   * Query historical analytics
   */
  public async getHistoricalAnalytics(userEmail: string, limit: number = 10): Promise<any[]> {
    try {
      const query = `
        SELECT 
          upload_id,
          analysis_timestamp,
          total_patients,
          total_questions,
          completion_rate,
          categories,
          event_distribution
        FROM \`${this.projectId}.${this.datasetId}.analytics_results\`
        WHERE user_email = @userEmail
        ORDER BY analysis_timestamp DESC
        LIMIT @limit
      `;

      const options = {
        query,
        params: { userEmail, limit },
        location: 'US'
      };

      const [rows] = await this.bigquery.query(options);
      return rows;

    } catch (error) {
      logger.error('Error querying historical analytics:', error);
      return [];
    }
  }

  /**
   * Get summary statistics
   */
  public async getSummaryStatistics(userEmail: string): Promise<any> {
    try {
      const query = `
        SELECT 
          COUNT(DISTINCT upload_id) as total_uploads,
          COUNT(DISTINCT record_id) as total_unique_patients,
          AVG(completion_rate) as avg_completion_rate,
          MAX(analysis_timestamp) as last_upload
        FROM \`${this.projectId}.${this.datasetId}.analytics_results\`
        WHERE user_email = @userEmail
      `;

      const options = {
        query,
        params: { userEmail },
        location: 'US'
      };

      const [rows] = await this.bigquery.query(options);
      return rows[0] || {};

    } catch (error) {
      logger.error('Error getting summary statistics:', error);
      return {};
    }
  }

  /**
   * Get trends data
   */
  public async getTrendsData(userEmail: string, days: number = 30): Promise<any[]> {
    try {
      const query = `
        SELECT 
          DATE(analysis_timestamp) as date,
          COUNT(*) as uploads,
          AVG(total_patients) as avg_patients,
          AVG(completion_rate) as avg_completion
        FROM \`${this.projectId}.${this.datasetId}.analytics_results\`
        WHERE user_email = @userEmail
          AND DATE(analysis_timestamp) >= DATE_SUB(CURRENT_DATE(), INTERVAL @days DAY)
        GROUP BY date
        ORDER BY date DESC
      `;

      const options = {
        query,
        params: { userEmail, days },
        location: 'US'
      };

      const [rows] = await this.bigquery.query(options);
      return rows;

    } catch (error) {
      logger.error('Error getting trends data:', error);
      return [];
    }
  }

  /**
   * Update Gemini insights for an upload
   */
  public async updateGeminiInsights(uploadId: string, insights: string): Promise<boolean> {
    try {
      const query = `
        UPDATE \`${this.projectId}.${this.datasetId}.analytics_results\`
        SET gemini_insights = @insights
        WHERE upload_id = @uploadId
      `;

      const options = {
        query,
        params: { insights, uploadId },
        location: 'US'
      };

      await this.bigquery.query(options);
      logger.info('Gemini insights updated');
      return true;

    } catch (error) {
      logger.error('Error updating Gemini insights:', error);
      return false;
    }
  }

  /**
   * Execute custom query
   */
  public async executeQuery(query: string, params: any = {}): Promise<any[]> {
    try {
      const options = {
        query,
        params,
        location: 'US'
      };

      const [rows] = await this.bigquery.query(options);
      return rows;

    } catch (error) {
      logger.error('Error executing query:', error);
      return [];
    }
  }
}
