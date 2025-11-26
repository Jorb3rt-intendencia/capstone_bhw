import axios from 'axios';
import { getItem, setItem } from './utils/storage';

// Create axios instance with base URL and headers
const api = axios.create({
  baseURL: 'http://10.0.254.19:8000/api',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  },
  withCredentials: false, // Disable credentials for now
  timeout: 30000 // 30 second timeout
});

// Add request interceptor to include auth token
api.interceptors.request.use(
  async (config) => {
    try {
      // Skip adding auth header for login/register endpoints or if _skipAuth is set
      const isAuthRequest = config.url.endsWith('/login') ||
        config.url.endsWith('/register') ||
        config._skipAuth;

      if (!isAuthRequest) {
        const token = await getItem('token');
        console.log('Current token:', token ? `Token exists (${token.substring(0, 10)}...)` : 'No token found');

        if (!token) {
          console.error('No authentication token available');
          throw new Error('Authentication required. Please log in again.');
        }

        // Ensure headers object exists
        config.headers = config.headers || {};

        // Set the Authorization header
        config.headers.Authorization = `Bearer ${token}`;

        // Ensure required headers are set
        config.headers['Content-Type'] = config.headers['Content-Type'] || 'application/json';
        config.headers['Accept'] = 'application/json';
        config.headers['X-Requested-With'] = 'XMLHttpRequest';
      }

      // Log request details for debugging
      console.log(`[${config.method.toUpperCase()}] ${config.url}`, {
        headers: config.headers,
        data: config.data,
      });

      return config;
    } catch (error) {
      console.error('Error in request interceptor:', error);
      return Promise.reject(error);
    }
  },
  (error) => {
    console.error('Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    console.log('Response:', {
      status: response.status,
      url: response.config.url,
      data: response.data,
    });
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Log the error
    console.error('API Error:', {
      status: error.response?.status,
      url: originalRequest?.url,
      message: error.message,
      response: error.response?.data,
    });

    // Handle 401 Unauthorized
    if (error.response?.status === 401) {
      // If already tried to refresh the token or it's a login request, clear tokens
      if (originalRequest._retry || originalRequest.url.endsWith('/login')) {
        console.log('Authentication failed, clearing tokens...');
        await setItem('isAuthenticated', 'false');
        await setItem('token', '');
        return Promise.reject({ ...error, message: 'Session expired. Please log in again.' });
      }

      // Try to refresh the token
      originalRequest._retry = true;
      try {
        const refreshToken = await getItem('refreshToken');
        if (refreshToken) {
          // Call refresh token endpoint
          const response = await axios.post(
            'http://10.0.254.19:8000/api/refresh-token',
            { refresh_token: refreshToken },
            { _skipAuth: true } // Skip auth for the refresh token request
          );

          const { token, refresh_token } = response.data;

          // Save the new tokens
          await setItem('token', token);
          await setItem('refreshToken', refresh_token);

          // Update the Authorization header
          originalRequest.headers.Authorization = `Bearer ${token}`;

          // Retry the original request
          return api(originalRequest);
        }
      } catch (refreshError) {
        console.error('Error refreshing token:', refreshError);
        // Clear tokens on refresh error
        await setItem('isAuthenticated', 'false');
        await setItem('token', '');
        await setItem('refreshToken', '');
        return Promise.reject({ ...error, message: 'Session expired. Please log in again.' });
      }
    }

    // Handle other errors
    return Promise.reject(error);
  }
);

// Helper function to get token from storage
const getToken = async () => {
  try {
    const token = await getItem('token');
    return token;
  } catch (error) {
    console.error('Error getting token:', error);
    return null;
  }
};

/**
 * Save a family planning record
 * @param {Object} formData - The form data to save
 * @returns {Promise<Object>} The saved record data
 */
export const saveFamilyPlanning = async (formData) => {
  try {
    console.log('Saving family planning record:', formData);

    // Ensure we have a token
    const token = await getItem('token');
    if (!token) {
      throw new Error('Authentication required. Please log in again.');
    }

    // Make the API request
    const response = await api.post('/v1/family-planning-records', formData, {
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      timeout: 15000 // 15 second timeout
    });

    console.log('Family planning record saved successfully:', response.data);
    return response.data;

  } catch (error) {
    console.error('Error saving family planning record:', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status
    });

    let errorMessage = 'Failed to save family planning record. ';

    if (error.response) {
      // Server responded with an error status code
      if (error.response.status === 401) {
        errorMessage = 'Your session has expired. Please log in again.';
      } else if (error.response.status === 422) {
        // Handle validation errors
        const validationErrors = error.response.data.errors || {};
        const errorList = Object.values(validationErrors).flat().join('\n');
        errorMessage += `\n${errorList}`;
      } else if (error.response.data?.message) {
        errorMessage += error.response.data.message;
      }
    } else if (error.request) {
      // Request was made but no response was received
      errorMessage = 'Unable to connect to the server. Please check your internet connection.';
    }

    throw new Error(errorMessage.trim());
  }
};

// Export the api instance
export { api };

// API functions
export const register = async (name, email, password) => {
  try {
    console.log('Attempting registration with:', { email });

    const response = await api.post('/register', {
      name,
      email,
      password,
      password_confirmation: password,
    });

    console.log('Registration response:', response.data);

    const { token, user } = response.data;

    if (!token) {
      throw new Error('No authentication token received after registration');
    }

    // Save token and user data
    await Promise.all([
      setItem('token', token),
      setItem('user', JSON.stringify(user)),
      setItem('isAuthenticated', 'true')
    ]);

    console.log('Registration successful, user logged in');
    return { ...response.data, user };
  } catch (error) {
    console.error('Registration error:', error);

    // Format a better error message
    const errorMessage = error.response?.data?.message ||
      error.message ||
      'Registration failed. Please try again.';

    throw new Error(errorMessage);
  }
};

export const login = async (email, password) => {
  try {
    console.log('Attempting login with:', { email });

    // Use _skipAuth to prevent the interceptor from trying to add a token
    const response = await api.post('/login', {
      email,
      password,
    }, {
      _skipAuth: true
    });

    console.log('Login response received');

    const { token, user } = response.data;

    if (!token) {
      throw new Error('No authentication token received from server');
    }

    // Save token and user data
    await Promise.all([
      setItem('token', token),
      setItem('user', JSON.stringify(user)),
      setItem('isAuthenticated', 'true')
    ]);

    console.log('Login successful, token and user data saved');

    // Set the default authorization header for future requests
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

    return { ...response.data, user };
  } catch (error) {
    console.error('Login error:', error);
    // Clear any partial auth state on error
    await Promise.all([
      setItem('token', ''),
      setItem('user', ''),
      setItem('isAuthenticated', 'false')
    ]);

    let errorMessage = 'Login failed. Please check your credentials and try again.';

    if (error.response) {
      errorMessage = error.response.data?.message || error.response.statusText || errorMessage;
      console.error('Response data:', error.response.data);
      console.error('Response status:', error.response.status);
      console.error('Response headers:', error.response.headers);
    } else if (error.request) {
      console.error('No response received:', error.request);
      errorMessage = 'No response from server. Please check your connection.';
    } else {
      console.error('Request setup error:', error.message);
      errorMessage = error.message || errorMessage;
    }

    throw new Error(errorMessage);
  }
};