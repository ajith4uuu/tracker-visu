/**
 * Gemini AI Service
 * Handles AI-powered analysis and insights generation
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger } from '../utils/logger';

interface AnalysisRequest {
  uploadId: string;
  totalPatients: number;
  totalQuestions: number;
  completionRate: number;
  categories: any;
  eventDistribution: any;
  missingDataPatterns: any;
  sampleData?: any;
}

export class GeminiService {
  private static instance: GeminiService;
  private genAI: GoogleGenerativeAI | null = null;
  private model: any = null;

  private constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });
      logger.info('Gemini AI service initialized');
    } else {
      logger.warn('GEMINI_API_KEY not set, AI features will be disabled');
    }
  }

  public static getInstance(): GeminiService {
    if (!GeminiService.instance) {
      GeminiService.instance = new GeminiService();
    }
    return GeminiService.instance;
  }

  /**
   * Generate comprehensive insights from survey data
   */
  public async generateInsights(data: AnalysisRequest): Promise<string> {
    if (!this.model) {
      return 'AI analysis not available. Please configure Gemini API key.';
    }

    try {
      const prompt = this.buildAnalysisPrompt(data);
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const insights = response.text();
      
      logger.info(`Generated insights for upload ${data.uploadId}`);
      return insights;

    } catch (error) {
      logger.error('Error generating Gemini insights:', error);
      return 'Error generating AI insights. Please try again later.';
    }
  }

  /**
   * Build comprehensive analysis prompt
   */
  private buildAnalysisPrompt(data: AnalysisRequest): string {
    return `
      Analyze this breast cancer patient survey data and provide comprehensive insights.
      
      DATASET OVERVIEW:
      - Upload ID: ${data.uploadId}
      - Total Patients: ${data.totalPatients}
      - Total Questions: ${data.totalQuestions}
      - Overall Completion Rate: ${data.completionRate.toFixed(2)}%
      
      QUESTION CATEGORIES:
      ${this.formatCategories(data.categories)}
      
      EVENT DISTRIBUTION:
      ${this.formatEventDistribution(data.eventDistribution)}
      
      MISSING DATA PATTERNS:
      ${JSON.stringify(data.missingDataPatterns, null, 2)}
      
      Please provide a comprehensive analysis with the following sections:
      
      ## Key Insights
      - Provide 5-7 bullet points about the most important findings
      - Focus on patient population characteristics and data quality
      
      ## Trends and Patterns
      - Analyze response patterns across time points
      - Identify any concerning trends or positive indicators
      - Note any unusual distributions or outliers
      
      ## Data Quality Assessment
      - Evaluate the overall data completeness
      - Identify areas with high missing data
      - Suggest specific fields that need attention
      
      ## Clinical Significance
      - Highlight medically relevant patterns
      - Note any correlations between categories
      - Identify potential areas for clinical intervention
      
      ## Recommendations
      - Provide 3-5 actionable recommendations for:
        * Improving data collection
        * Enhancing patient engagement
        * Clinical focus areas
        * Survey optimization
      
      ## Statistical Summary
      - Provide key statistical insights
      - Note any significant deviations from expected patterns
      - Suggest areas for deeper statistical analysis
      
      Format the response with clear markdown headers and bullet points.
      Keep the tone professional but accessible to healthcare administrators.
      Focus on actionable insights that can improve patient outcomes.
    `;
  }

  /**
   * Format categories for prompt
   */
  private formatCategories(categories: any): string {
    const lines = [];
    for (const [category, count] of Object.entries(categories)) {
      const percentage = ((count as number) / Object.values(categories).reduce((a: any, b: any) => a + b, 0) * 100).toFixed(1);
      lines.push(`- ${this.capitalizeCategory(category)}: ${count} questions (${percentage}%)`);
    }
    return lines.join('\n');
  }

  /**
   * Format event distribution
   */
  private formatEventDistribution(events: any): string {
    if (!events || Object.keys(events).length === 0) {
      return 'No event data available';
    }

    const lines = [];
    const sortedEvents = Object.entries(events).sort((a: any, b: any) => b[1] - a[1]);
    
    for (const [event, count] of sortedEvents) {
      lines.push(`- ${event}: ${count} patients`);
    }
    
    return lines.join('\n');
  }

  /**
   * Analyze specific patient journey
   */
  public async analyzePatientJourney(patientData: any): Promise<string> {
    if (!this.model) {
      return 'AI analysis not available.';
    }

    try {
      const prompt = `
        Analyze this individual patient journey in a breast cancer study:
        
        Patient ID: ${patientData.patientId}
        Stage: ${patientData.stage}
        Progress: ${patientData.progressPercentage}%
        Status: ${patientData.status}
        Response Count: ${patientData.responsesCount}
        
        Provide:
        1. Assessment of engagement level
        2. Risk factors for dropout
        3. Recommendations for support
        4. Predicted completion likelihood
        
        Keep response concise (under 200 words).
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      return response.text();

    } catch (error) {
      logger.error('Error analyzing patient journey:', error);
      return 'Unable to analyze patient journey.';
    }
  }

  /**
   * Generate summary report
   */
  public async generateSummaryReport(uploads: any[]): Promise<string> {
    if (!this.model) {
      return 'AI report generation not available.';
    }

    try {
      const prompt = `
        Generate an executive summary report for these breast cancer survey uploads:
        
        Total Uploads: ${uploads.length}
        Date Range: ${uploads[uploads.length - 1]?.timestamp} to ${uploads[0]?.timestamp}
        
        Uploads Data:
        ${JSON.stringify(uploads.slice(0, 5), null, 2)}
        
        Create a professional executive summary including:
        1. Overall trends
        2. Key achievements
        3. Areas of concern
        4. Strategic recommendations
        
        Format as a professional report suitable for healthcare leadership.
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      return response.text();

    } catch (error) {
      logger.error('Error generating summary report:', error);
      return 'Unable to generate summary report.';
    }
  }

  /**
   * Identify patterns in data
   */
  public async identifyPatterns(data: any[]): Promise<any> {
    if (!this.model) {
      return { patterns: [], recommendations: [] };
    }

    try {
      const prompt = `
        Identify patterns in this breast cancer survey data:
        ${JSON.stringify(data.slice(0, 100), null, 2)}
        
        Return a JSON object with:
        {
          "patterns": [list of identified patterns],
          "correlations": [significant correlations],
          "anomalies": [unusual findings],
          "recommendations": [actionable insights]
        }
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      
      try {
        return JSON.parse(response.text());
      } catch {
        return {
          patterns: [response.text()],
          recommendations: []
        };
      }

    } catch (error) {
      logger.error('Error identifying patterns:', error);
      return { patterns: [], recommendations: [] };
    }
  }

  /**
   * Capitalize category name
   */
  private capitalizeCategory(category: string): string {
    return category
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  /**
   * Check if service is available
   */
  public isAvailable(): boolean {
    return this.model !== null;
  }
}
