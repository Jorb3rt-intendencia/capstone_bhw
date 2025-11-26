import { api } from '../api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';

// Storage keys
const OFFLINE_FORMS_KEY = 'offline_family_planning_forms';
const SYNC_QUEUE_KEY = 'family_planning_sync_queue';

// Offline service functions
const offlineService = {
  // Check internet connection
  isConnected: async () => {
    try {
      const netInfo = await NetInfo.fetch();
      return netInfo.isConnected;
    } catch (error) {
      console.error('Error checking connection:', error);
      return false;
    }
  },

  // Save form offline
  saveFormOffline: async (formData) => {
    try {
      const timestamp = new Date().toISOString();
      const offlineForm = {
        id: `offline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        data: formData,
        timestamp: timestamp,
        synced: false,
        retryCount: 0
      };

      // Save to offline forms
      const existingForms = await AsyncStorage.getItem(OFFLINE_FORMS_KEY);
      const forms = existingForms ? JSON.parse(existingForms) : [];
      forms.push(offlineForm);
      await AsyncStorage.setItem(OFFLINE_FORMS_KEY, JSON.stringify(forms));

      //sync queue
      const existingQueue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      const queue = existingQueue ? JSON.parse(existingQueue) : [];
      queue.push(offlineForm);
      await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));

      console.log('Form saved offline:', offlineForm.id);
      return offlineForm;
    } catch (error) {
      console.error('Error saving form offline:', error);
      throw error;
    }
  },

  // Get offline forms count
  getOfflineFormsCount: async () => {
    try {
      const forms = await AsyncStorage.getItem(OFFLINE_FORMS_KEY);
      return forms ? JSON.parse(forms).filter(form => !form.synced).length : 0;
    } catch (error) {
      console.error('Error getting offline forms count:', error);
      return 0;
    }
  },

  // Get all offline forms
  getOfflineForms: async () => {
    try {
      const forms = await AsyncStorage.getItem(OFFLINE_FORMS_KEY);
      return forms ? JSON.parse(forms) : [];
    } catch (error) {
      console.error('Error getting offline forms:', error);
      return [];
    }
  },

  // Get sync queue
  getSyncQueue: async () => {
    try {
      const queue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      return queue ? JSON.parse(queue) : [];
    } catch (error) {
      console.error('Error getting sync queue:', error);
      return [];
    }
  },

  // Remove form after successful sync
  removeForm: async (formId) => {
    try {
      // Remove from offline forms
      const existingForms = await AsyncStorage.getItem(OFFLINE_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).filter(form => form.id !== formId);
        await AsyncStorage.setItem(OFFLINE_FORMS_KEY, JSON.stringify(forms));
      }

      // Remove from sync queue
      const existingQueue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      if (existingQueue) {
        const queue = JSON.parse(existingQueue).filter(item => item.id !== formId);
        await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
      }

      console.log('Removed form after successful sync:', formId);
    } catch (error) {
      console.error('Error removing form:', error);
    }
  },

  // Update retry count
  updateRetryCount: async (formId, retryCount) => {
    try {
      const existingQueue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      if (existingQueue) {
        const queue = JSON.parse(existingQueue).map(item => 
          item.id === formId ? { ...item, retryCount } : item
        );
        await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
      }

      // Also update in offline forms
      const existingForms = await AsyncStorage.getItem(OFFLINE_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).map(form => 
          form.id === formId ? { ...form, retryCount } : form
        );
        await AsyncStorage.setItem(OFFLINE_FORMS_KEY, JSON.stringify(forms));
      }
    } catch (error) {
      console.error('Error updating retry count:', error);
    }
  },

  // Mark form as synced
  markFormAsSynced: async (formId) => {
    try {
      const existingForms = await AsyncStorage.getItem(OFFLINE_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).map(form => 
          form.id === formId ? { ...form, synced: true } : form
        );
        await AsyncStorage.setItem(OFFLINE_FORMS_KEY, JSON.stringify(forms));
      }
    } catch (error) {
      console.error('Error marking form as synced:', error);
    }
  },

  // Clear all offline data (for testing/debugging)
  clearAllOfflineData: async () => {
    try {
      await AsyncStorage.multiRemove([OFFLINE_FORMS_KEY, SYNC_QUEUE_KEY]);
      console.log('All offline data cleared');
    } catch (error) {
      console.error('Error clearing offline data:', error);
    }
  }
};

/**
 * Save a new family planning record with offline support
 * @param {Object} formData - The form data to save
 * @returns {Promise<Object>} The saved record or offline info
 */
const createFamilyPlanningRecord = async (formData) => {
  try {
    console.log('Sending data to server:', formData);
    
    // Get the token for debugging
    const token = await AsyncStorage.getItem('token');
    console.log('Using token for request:', token ? 'Token exists' : 'No token found');
    
    // Check if we're online
    const isOnline = await offlineService.isConnected();
    
    if (!isOnline) {
      // Save offline and return offline ID
      const offlineForm = await offlineService.saveFormOffline(formData);
      return {
        success: true,
        offline: true,
        id: offlineForm.id,
        message: 'Form saved offline. It will be synced when you manually sync with internet connection.'
      };
    }

    //online, try to submit normally
    const response = await api.post('/v1/family-planning-records', formData, {
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      validateStatus: (status) => status < 500, // Don't throw for 4xx errors
    });
    
    console.log('Server response status:', response.status);
    console.log('Response data:', response.data);
    
    if (response.status === 401) {
      // Token is invalid or expired
      console.log('Authentication failed, redirecting to login...');
      // Clear any existing tokens
      await AsyncStorage.multiRemove(['token', 'user']);
      // Redirect to login screen
      router.replace('/login');
      throw new Error('Your session has expired. Please log in again.');
    }
    
    if (response.status >= 400) {
      // Handle other 4xx errors
      const errorMessage = response.data?.message || 'Failed to create record';
      console.error('Server error:', errorMessage);
      throw new Error(errorMessage);
    }
    
    return {
      success: true,
      offline: false,
      data: response.data,
      message: 'Family planning record has been saved successfully!'
    };
    
  } catch (error) {
    console.error('Error in createFamilyPlanningRecord:', error);
    
    // Handle network errors by saving offline
    if (!error.response) {
      if (error.message === 'Network Error') {
        // Try to save offline
        try {
          const offlineForm = await offlineService.saveFormOffline(formData);
          return {
            success: true,
            offline: true,
            id: offlineForm.id,
            message: 'Network error. Form saved offline. It will be synced when you manually sync with internet connection.'
          };
        } catch (offlineError) {
          console.error('Error saving form offline:', offlineError);
          throw new Error('Network error and failed to save offline. Please try again.');
        }
      }
      throw new Error('Cannot connect to the server. Please check your internet connection.');
    }
    
    // Re-throw the error if it's already been handled
    throw error;
  }
};

const findFamilyPlanningRecordsByPatientEmail = async (email) => {
  try {
    const response = await api.get('/family-planning/by-patient-email', {
      params: { email },
    });

    const data = response.data;

    if (Array.isArray(data?.data)) {
      return data.data;
    }

    if (Array.isArray(data)) {
      return data;
    }

    return [];
  } catch (error) {
    console.error('Error searching family planning records by patient email:', error);
    throw error;
  }
};

/**
 * Sync all pending offline forms with duplicate prevention
 * @returns {Promise<Object>} Sync result with counts
 */
const syncOfflineForms = async () => {
  try {
    const isOnline = await offlineService.isConnected();
    if (!isOnline) {
      console.log('No internet connection for sync');
      return { synced: 0, failed: 0, total: 0, message: 'No internet connection available for sync.' };
    }

    // Get sync queue and filter out forms that are already synced or have too many retries
    const syncQueue = await offlineService.getSyncQueue();
    const pendingForms = syncQueue.filter(form => !form.synced && form.retryCount <= 3);
    
    let syncedCount = 0;
    let failedCount = 0;

    console.log(`Syncing ${pendingForms.length} offline forms...`);

    // Use a Set to track forms we're currently syncing to prevent duplicates
    const currentlySyncing = new Set();

    for (const form of pendingForms) {
      // Skip if already being synced (prevents duplicate sync in parallel)
      if (currentlySyncing.has(form.id)) {
        console.log(`Skipping form ${form.id} - already being synced`);
        continue;
      }

      currentlySyncing.add(form.id);

      try {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
          console.log('No auth token available for sync');
          currentlySyncing.delete(form.id);
          break;
        }

        console.log(`Attempting to sync form: ${form.id}, retry count: ${form.retryCount}`);

        const response = await api.post('/v1/family-planning-records', form.data, {
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          timeout: 15000,
        });

        if (response.status >= 200 && response.status < 300) {
          // Successfully synced - remove from storage immediately
          await offlineService.removeForm(form.id);
          syncedCount++;
          console.log(`✅ Successfully synced form: ${form.id}`);
        } else {
          // Increment retry count for failed attempts
          await offlineService.updateRetryCount(form.id, form.retryCount + 1);
          failedCount++;
          console.log(`❌ Failed to sync form ${form.id}: HTTP ${response.status}`);
        }
      } catch (error) {
        // Increment retry count on error
        await offlineService.updateRetryCount(form.id, form.retryCount + 1);
        failedCount++;
        console.error(`❌ Error syncing form ${form.id}:`, error.message);
      } finally {
        // Always remove from currently syncing set
        currentlySyncing.delete(form.id);
      }

      // Add a small delay between sync attempts to prevent overwhelming the server
      if (pendingForms.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    console.log(`📊 Sync completed: ${syncedCount} synced, ${failedCount} failed`);
    return { 
      synced: syncedCount, 
      failed: failedCount, 
      total: pendingForms.length,
      message: `Sync completed: ${syncedCount} forms synced successfully, ${failedCount} failed.`
    };
  } catch (error) {
    console.error('Error in syncOfflineForms:', error);
    return { 
      synced: 0, 
      failed: 0, 
      total: 0, 
      message: 'Error during sync process. Please try again.' 
    };
  }
};

/**
 * Manual sync trigger with user feedback
 * @returns {Promise<Object>} Sync result
 */
const manualSync = async () => {
  try {
    const result = await syncOfflineForms();
    return result;
  } catch (error) {
    console.error('Error in manualSync:', error);
    throw error;
  }
};

/**
 * Get all family planning records for the current user
 * @returns {Promise<Array>} List of family planning records
 */
const getFamilyPlanningRecords = async () => {
  try {
    const response = await api.get('/v1/family-planning-records');
    return response.data.data || [];
  } catch (error) {
    console.error('Error fetching family planning records:', error);
    throw error;
  }
};

/**
 * Get a single family planning record by ID
 * @param {string|number} id - The record ID
 * @returns {Promise<Object>} The requested record
 */
const getFamilyPlanningRecord = async (id) => {
  try {
    const response = await api.get(`/v1/family-planning-records/${id}`);
    return response.data.data;
  } catch (error) {
    console.error(`Error fetching family planning record ${id}:`, error);
    throw error;
  }
};

/**
 * Update a family planning record
 * @param {string|number} id - The record ID
 * @param {Object} formData - The updated form data
 * @returns {Promise<Object>} The updated record
 */
const updateFamilyPlanningRecord = async (id, formData) => {
  try {
    const response = await api.put(`/v1/family-planning-records/${id}`, formData);
    return response.data.data;
  } catch (error) {
    console.error(`Error updating family planning record ${id}:`, error);
    throw error;
  }
};

/**
 * Delete a family planning record
 * @param {string|number} id - The record ID to delete
 * @returns {Promise<void>}
 */
const deleteFamilyPlanningRecord = async (id) => {
  try {
    await api.delete(`/v1/family-planning-records/${id}`);
  } catch (error) {
    console.error(`Error deleting family planning record ${id}:`, error);
    throw error;
  }
};

/**
 * Get combined records (online + offline)
 * @returns {Promise<Array>} Combined records
 */
const getCombinedRecords = async () => {
  try {
    // Get online records
    const onlineRecords = await getFamilyPlanningRecords();
    
    // Get offline records
    const offlineForms = await offlineService.getOfflineForms();
    const offlineRecords = offlineForms.map(form => ({
      id: form.id,
      ...form.data,
      _offline: true,
      _timestamp: form.timestamp,
      _synced: form.synced
    }));

    // Combine and sort by timestamp (newest first)
    const allRecords = [...onlineRecords, ...offlineRecords].sort((a, b) => {
      const dateA = new Date(a._timestamp || a.created_at || a.updated_at);
      const dateB = new Date(b._timestamp || b.created_at || b.updated_at);
      return dateB - dateA;
    });

    return allRecords;
  } catch (error) {
    console.error('Error getting combined records:', error);
    throw error;
  }
};

/**
 * Initialize offline sync - call this when app starts
 */
const initializeOfflineSync = () => {
  // Removed auto-sync functionality
  console.log('Offline sync initialized - manual sync only');
};

// Export all functions
export {
  createFamilyPlanningRecord,
  findFamilyPlanningRecordsByPatientEmail,
  getFamilyPlanningRecords,
  getFamilyPlanningRecord,
  updateFamilyPlanningRecord,
  deleteFamilyPlanningRecord,
  syncOfflineForms,
  manualSync,
  getCombinedRecords,
  initializeOfflineSync,
  offlineService
};