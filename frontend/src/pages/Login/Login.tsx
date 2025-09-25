/**
 * Login Page Component
 * Handles email authentication and OTP verification
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  CircularProgress,
  InputAdornment,
  Stepper,
  Step,
  StepLabel,
  IconButton,
  Fade,
  Container,
} from '@mui/material';
import {
  Email as EmailIcon,
  Lock as LockIcon,
  ArrowForward as ArrowForwardIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { motion } from 'framer-motion';
import { useFormik } from 'formik';
import * as Yup from 'yup';

import { RootState, AppDispatch } from '../../store/store';
import { sendOTP, verifyOTP, clearError } from '../../store/slices/authSlice';
import Logo from '../../components/Common/Logo';

const steps = ['Enter Email', 'Verify Code', 'Access Dashboard'];

const Login: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error, otpSent, pendingEmail, isAuthenticated } = useSelector(
    (state: RootState) => state.auth
  );
  const [activeStep, setActiveStep] = useState(0);
  const [otpTimer, setOtpTimer] = useState(0);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (otpSent) {
      setActiveStep(1);
      setOtpTimer(600); // 10 minutes in seconds
    }
  }, [otpSent]);

  useEffect(() => {
    if (otpTimer > 0) {
      const timer = setTimeout(() => setOtpTimer(otpTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [otpTimer]);

  // Email form validation
  const emailFormik = useFormik({
    initialValues: {
      email: '',
    },
    validationSchema: Yup.object({
      email: Yup.string()
        .email('Invalid email address')
        .required('Email is required')
        .test('domain', 'Please use a @progresstracker.ca email', (value) =>
          value ? value.endsWith('@progresstracker.ca') : false
        ),
    }),
    onSubmit: async (values) => {
      await dispatch(sendOTP(values.email));
    },
  });

  // OTP form validation
  const otpFormik = useFormik({
    initialValues: {
      otp: '',
    },
    validationSchema: Yup.object({
      otp: Yup.string()
        .matches(/^\d{6}$/, 'OTP must be 6 digits')
        .required('OTP is required'),
    }),
    onSubmit: async (values) => {
      if (pendingEmail) {
        await dispatch(verifyOTP({ email: pendingEmail, otp: values.otp }));
        if (!error) {
          setActiveStep(2);
        }
      }
    },
  });

  const handleResendOTP = async () => {
    if (pendingEmail) {
      await dispatch(sendOTP(pendingEmail));
      setOtpTimer(600);
      otpFormik.resetForm();
    }
  };

  const formatTimer = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        py: 4,
      }}
    >
      <Container maxWidth="sm">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card
            sx={{
              borderRadius: 4,
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <Box
              sx={{
                background: 'linear-gradient(135deg, #e91e63 0%, #c2185b 100%)',
                color: 'white',
                p: 3,
                textAlign: 'center',
              }}
            >
              <Logo white size="large" />
              <Typography variant="h6" sx={{ mt: 2, fontWeight: 300 }}>
                Patient Powered Research
              </Typography>
            </Box>

            {/* Stepper */}
            <Box sx={{ px: 3, pt: 3 }}>
              <Stepper activeStep={activeStep} alternativeLabel>
                {steps.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
            </Box>

            <CardContent sx={{ p: 4 }}>
              {error && (
                <Alert
                  severity="error"
                  onClose={() => dispatch(clearError())}
                  sx={{ mb: 3 }}
                >
                  {error}
                </Alert>
              )}

              {/* Email Form */}
              {activeStep === 0 && (
                <Fade in={activeStep === 0}>
                  <Box>
                    <Typography variant="h5" gutterBottom fontWeight={600}>
                      Welcome Back
                    </Typography>
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
                      Enter your email to receive a verification code
                    </Typography>

                    <form onSubmit={emailFormik.handleSubmit}>
                      <TextField
                        fullWidth
                        id="email"
                        name="email"
                        label="Email Address"
                        type="email"
                        placeholder="user@progresstracker.ca"
                        value={emailFormik.values.email}
                        onChange={emailFormik.handleChange}
                        onBlur={emailFormik.handleBlur}
                        error={emailFormik.touched.email && Boolean(emailFormik.errors.email)}
                        helperText={emailFormik.touched.email && emailFormik.errors.email}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <EmailIcon color="action" />
                            </InputAdornment>
                          ),
                        }}
                        sx={{ mb: 3 }}
                        disabled={isLoading}
                      />

                      <Button
                        type="submit"
                        fullWidth
                        variant="contained"
                        size="large"
                        disabled={isLoading || !emailFormik.isValid}
                        endIcon={
                          isLoading ? <CircularProgress size={20} /> : <ArrowForwardIcon />
                        }
                        sx={{
                          py: 1.5,
                          background: 'linear-gradient(135deg, #e91e63 0%, #c2185b 100%)',
                          '&:hover': {
                            background: 'linear-gradient(135deg, #c2185b 0%, #ad1457 100%)',
                          },
                        }}
                      >
                        {isLoading ? 'Sending...' : 'Send Verification Code'}
                      </Button>
                    </form>

                    <Typography
                      variant="caption"
                      display="block"
                      textAlign="center"
                      sx={{ mt: 3, color: 'text.secondary' }}
                    >
                      <LockIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: 'middle' }} />
                      Secure login with email verification
                    </Typography>
                  </Box>
                </Fade>
              )}

              {/* OTP Form */}
              {activeStep === 1 && (
                <Fade in={activeStep === 1}>
                  <Box>
                    <Typography variant="h5" gutterBottom fontWeight={600}>
                      Email Verification
                    </Typography>
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                      We've sent a 6-digit code to:
                    </Typography>
                    <Typography variant="body1" fontWeight={600} sx={{ mb: 3 }}>
                      {pendingEmail}
                    </Typography>

                    <form onSubmit={otpFormik.handleSubmit}>
                      <TextField
                        fullWidth
                        id="otp"
                        name="otp"
                        label="Verification Code"
                        type="text"
                        placeholder="000000"
                        value={otpFormik.values.otp}
                        onChange={otpFormik.handleChange}
                        onBlur={otpFormik.handleBlur}
                        error={otpFormik.touched.otp && Boolean(otpFormik.errors.otp)}
                        helperText={otpFormik.touched.otp && otpFormik.errors.otp}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <LockIcon color="action" />
                            </InputAdornment>
                          ),
                        }}
                        inputProps={{
                          maxLength: 6,
                          style: { letterSpacing: '0.5rem', fontSize: '1.5rem', textAlign: 'center' },
                        }}
                        sx={{ mb: 3 }}
                        disabled={isLoading}
                        autoFocus
                      />

                      <Button
                        type="submit"
                        fullWidth
                        variant="contained"
                        size="large"
                        disabled={isLoading || !otpFormik.isValid}
                        endIcon={
                          isLoading ? <CircularProgress size={20} /> : <ArrowForwardIcon />
                        }
                        sx={{
                          py: 1.5,
                          background: 'linear-gradient(135deg, #e91e63 0%, #c2185b 100%)',
                          '&:hover': {
                            background: 'linear-gradient(135deg, #c2185b 0%, #ad1457 100%)',
                          },
                        }}
                      >
                        {isLoading ? 'Verifying...' : 'Verify & Login'}
                      </Button>
                    </form>

                    <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="caption" color="textSecondary">
                        Code expires in: {formatTimer(otpTimer)}
                      </Typography>
                      <Button
                        size="small"
                        onClick={handleResendOTP}
                        disabled={otpTimer > 540 || isLoading} // Can resend after 1 minute
                        startIcon={<RefreshIcon />}
                      >
                        Resend Code
                      </Button>
                    </Box>

                    <Button
                      fullWidth
                      onClick={() => {
                        setActiveStep(0);
                        emailFormik.resetForm();
                      }}
                      sx={{ mt: 2 }}
                    >
                      Back to Email
                    </Button>
                  </Box>
                </Fade>
              )}

              {/* Success */}
              {activeStep === 2 && (
                <Fade in={activeStep === 2}>
                  <Box textAlign="center">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                    >
                      <Box
                        sx={{
                          width: 80,
                          height: 80,
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #4caf50 0%, #388e3c 100%)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          margin: '0 auto',
                          mb: 3,
                        }}
                      >
                        <Typography variant="h3" color="white">
                          ✓
                        </Typography>
                      </Box>
                    </motion.div>
                    <Typography variant="h5" gutterBottom fontWeight={600}>
                      Login Successful!
                    </Typography>
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
                      Redirecting to your dashboard...
                    </Typography>
                    <CircularProgress />
                  </Box>
                </Fade>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </Container>
    </Box>
  );
};

export default Login;
