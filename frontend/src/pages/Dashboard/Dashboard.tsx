/**
 * Dashboard Component
 * Main analytics dashboard with AI insights and visualizations
 */

import React, { useEffect, useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Paper,
  Chip,
  IconButton,
  Button,
  LinearProgress,
  Alert,
  Skeleton,
  Tab,
  Tabs,
  Divider,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  People as PeopleIcon,
  Assignment as AssignmentIcon,
  Speed as SpeedIcon,
  CloudUpload as CloudUploadIcon,
  Refresh as RefreshIcon,
  AutoAwesome as AutoAwesomeIcon,
  Analytics as AnalyticsIcon,
  Storage as StorageIcon,
} from '@mui/icons-material';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';

// Chart components
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  RadialLinearScale,
} from 'chart.js';
import { Line, Bar, Doughnut, Radar } from 'react-chartjs-2';

// Services
import { analyticsAPI } from '../../services/api/analytics.api';
import { bigqueryAPI } from '../../services/api/bigquery.api';

// Components
import StatCard from '../../components/Dashboard/StatCard';
import InsightsPanel from '../../components/Dashboard/InsightsPanel';
import ChartCard from '../../components/Dashboard/ChartCard';
import UploadHistory from '../../components/Dashboard/UploadHistory';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  RadialLinearScale,
  Title,
  Tooltip,
  Legend
);

interface DashboardData {
  stats: {
    totalPatients: number;
    totalQuestions: number;
    completionRate: number;
    lastUpdated: string;
    uploadId: string;
  };
  categories: Record<string, number>;
  eventDistribution: Record<string, number>;
  geminiInsights: string;
  bigqueryMetrics: {
    totalRecords: number;
    totalUploads: number;
    avgCompletionRate: number;
  };
  trends: Array<{
    date: string;
    uploads: number;
    avgPatients: number;
    avgCompletion: number;
  }>;
}

const Dashboard: React.FC = () => {
  const [selectedTab, setSelectedTab] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  // Fetch dashboard data
  const { data: dashboardData, isLoading, error, refetch } = useQuery<DashboardData>({
    queryKey: ['dashboard', refreshKey],
    queryFn: async () => {
      const [stats, bigquery, trends] = await Promise.all([
        analyticsAPI.getDashboardStats(),
        bigqueryAPI.getSummary(),
        bigqueryAPI.getTrends(30),
      ]);
      return {
        ...stats,
        bigqueryMetrics: bigquery,
        trends,
      };
    },
    refetchInterval: 60000, // Refetch every minute
  });

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
    refetch();
  };

  // Chart configurations
  const categoryChartData = {
    labels: Object.keys(dashboardData?.categories || {}),
    datasets: [
      {
        data: Object.values(dashboardData?.categories || {}),
        backgroundColor: [
          '#e91e63',
          '#9c27b0',
          '#673ab7',
          '#3f51b5',
          '#2196f3',
          '#00bcd4',
          '#009688',
          '#4caf50',
        ],
        borderWidth: 2,
        borderColor: '#fff',
      },
    ],
  };

  const eventChartData = {
    labels: Object.keys(dashboardData?.eventDistribution || {}),
    datasets: [
      {
        label: 'Patients',
        data: Object.values(dashboardData?.eventDistribution || {}),
        backgroundColor: 'rgba(233, 30, 99, 0.7)',
        borderColor: 'rgba(233, 30, 99, 1)',
        borderWidth: 2,
        borderRadius: 8,
      },
    ],
  };

  const trendChartData = {
    labels: dashboardData?.trends?.map(t => t.date) || [],
    datasets: [
      {
        label: 'Uploads',
        data: dashboardData?.trends?.map(t => t.uploads) || [],
        borderColor: '#e91e63',
        backgroundColor: 'rgba(233, 30, 99, 0.1)',
        tension: 0.4,
        fill: true,
      },
      {
        label: 'Avg Completion %',
        data: dashboardData?.trends?.map(t => t.avgCompletion) || [],
        borderColor: '#9c27b0',
        backgroundColor: 'rgba(156, 39, 176, 0.1)',
        tension: 0.4,
        fill: true,
        yAxisID: 'y1',
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
      },
    },
  };

  if (isLoading) {
    return (
      <Box>
        <Grid container spacing={3}>
          {[1, 2, 3, 4].map(i => (
            <Grid item xs={12} sm={6} md={3} key={i}>
              <Skeleton variant="rectangular" height={150} sx={{ borderRadius: 2 }} />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" action={
        <Button color="inherit" size="small" onClick={handleRefresh}>
          Retry
        </Button>
      }>
        Failed to load dashboard data. Please try again.
      </Alert>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            Analytics Dashboard
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Comprehensive analysis powered by Gemini AI and BigQuery
          </Typography>
        </Box>
        <Box>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={handleRefresh}
            sx={{ mr: 2 }}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={<CloudUploadIcon />}
            href="/upload"
          >
            Upload Data
          </Button>
        </Box>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <StatCard
              title="Total Patients"
              value={dashboardData?.stats?.totalPatients || 0}
              icon={<PeopleIcon />}
              color="#e91e63"
              trend="+12%"
              subtitle="Active participants"
            />
          </motion.div>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <StatCard
              title="Survey Questions"
              value={dashboardData?.stats?.totalQuestions || 0}
              icon={<AssignmentIcon />}
              color="#9c27b0"
              subtitle="Data points collected"
            />
          </motion.div>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <StatCard
              title="Completion Rate"
              value={`${dashboardData?.stats?.completionRate || 0}%`}
              icon={<SpeedIcon />}
              color="#4caf50"
              trend="+5%"
              subtitle="Overall data completeness"
            />
          </motion.div>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <StatCard
              title="BigQuery Records"
              value={dashboardData?.bigqueryMetrics?.totalRecords || 0}
              icon={<StorageIcon />}
              color="#2196f3"
              subtitle="Cloud storage"
            />
          </motion.div>
        </Grid>
      </Grid>

      {/* AI Insights Panel */}
      {dashboardData?.geminiInsights && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card sx={{ mb: 4, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <AutoAwesomeIcon sx={{ color: 'white', mr: 1 }} />
                <Typography variant="h6" color="white" fontWeight={600}>
                  Gemini AI Insights
                </Typography>
                <Chip
                  label="AI Generated"
                  size="small"
                  sx={{ ml: 2, backgroundColor: 'rgba(255,255,255,0.2)', color: 'white' }}
                />
              </Box>
              <Paper sx={{ p: 3, backgroundColor: 'rgba(255,255,255,0.95)', maxHeight: 400, overflow: 'auto' }}>
                <ReactMarkdown>{dashboardData.geminiInsights}</ReactMarkdown>
              </Paper>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Charts Section */}
      <Tabs value={selectedTab} onChange={(_, v) => setSelectedTab(v)} sx={{ mb: 3 }}>
        <Tab label="Overview" icon={<AnalyticsIcon />} iconPosition="start" />
        <Tab label="Categories" />
        <Tab label="Timeline" />
        <Tab label="History" />
      </Tabs>

      {selectedTab === 0 && (
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <ChartCard title="Question Categories Distribution">
              <Box sx={{ height: 300 }}>
                <Doughnut data={categoryChartData} options={chartOptions} />
              </Box>
            </ChartCard>
          </Grid>
          <Grid item xs={12} md={6}>
            <ChartCard title="Patient Distribution by Event">
              <Box sx={{ height: 300 }}>
                <Bar data={eventChartData} options={chartOptions} />
              </Box>
            </ChartCard>
          </Grid>
          <Grid item xs={12}>
            <ChartCard title="Historical Trends">
              <Box sx={{ height: 400 }}>
                <Line 
                  data={trendChartData} 
                  options={{
                    ...chartOptions,
                    scales: {
                      y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                      },
                      y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        grid: {
                          drawOnChartArea: false,
                        },
                      },
                    },
                  }} 
                />
              </Box>
            </ChartCard>
          </Grid>
        </Grid>
      )}

      {selectedTab === 1 && (
        <Grid container spacing={3}>
          {Object.entries(dashboardData?.categories || {}).map(([category, count]) => (
            <Grid item xs={12} sm={6} md={4} key={category}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    {category.charAt(0).toUpperCase() + category.slice(1)}
                  </Typography>
                  <Typography variant="h3" color="primary">
                    {count}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    questions
                  </Typography>
                  <LinearProgress 
                    variant="determinate" 
                    value={(count / dashboardData.stats.totalQuestions) * 100} 
                    sx={{ mt: 2 }}
                  />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {selectedTab === 2 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Upload Timeline
            </Typography>
            <Box sx={{ height: 500 }}>
              <Line data={trendChartData} options={chartOptions} />
            </Box>
          </CardContent>
        </Card>
      )}

      {selectedTab === 3 && (
        <UploadHistory />
      )}
    </Box>
  );
};

export default Dashboard;
