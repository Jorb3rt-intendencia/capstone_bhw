import { api } from '../api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';

// Storage keys
const OFFLINE_IMMUNIZATION_FORMS_KEY = 'offline_immunization_forms';
const SYNC_QUEUE_KEY = 'immunization_sync_queue';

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
        id: `offline_immunization_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        data: formData,
        timestamp: timestamp,
        synced: false,
        retryCount: 0
      };

      // Save to offline forms
      const existingForms = await AsyncStorage.getItem(OFFLINE_IMMUNIZATION_FORMS_KEY);
      const forms = existingForms ? JSON.parse(existingForms) : [];
      forms.push(offlineForm);
      await AsyncStorage.setItem(OFFLINE_IMMUNIZATION_FORMS_KEY, JSON.stringify(forms));

      // Also add to sync queue
      const existingQueue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      const queue = existingQueue ? JSON.parse(existingQueue) : [];
      queue.push(offlineForm);
      await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));

      console.log('Immunization form saved offline:', offlineForm.id);
      return offlineForm;
    } catch (error) {
      console.error('Error saving immunization form offline:', error);
      throw error;
    }
  },

  // Get offline forms count
  getOfflineFormsCount: async () => {
    try {
      const forms = await AsyncStorage.getItem(OFFLINE_IMMUNIZATION_FORMS_KEY);
      return forms ? JSON.parse(forms).filter(form => !form.synced).length : 0;
    } catch (error) {
      console.error('Error getting offline immunization forms count:', error);
      return 0;
    }
  },

  // Get all offline forms
  getOfflineForms: async () => {
    try {
      const forms = await AsyncStorage.getItem(OFFLINE_IMMUNIZATION_FORMS_KEY);
      return forms ? JSON.parse(forms) : [];
    } catch (error) {
      console.error('Error getting offline immunization forms:', error);
      return [];
    }
  },

  // Get sync queue
  getSyncQueue: async () => {
    try {
      const queue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      return queue ? JSON.parse(queue) : [];
    } catch (error) {
      console.error('Error getting immunization sync queue:', error);
      return [];
    }
  },

  // Remove form after successful sync
  removeForm: async (formId) => {
    try {
      // Remove from offline forms
      const existingForms = await AsyncStorage.getItem(OFFLINE_IMMUNIZATION_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).filter(form => form.id !== formId);
        await AsyncStorage.setItem(OFFLINE_IMMUNIZATION_FORMS_KEY, JSON.stringify(forms));
      }

      // Remove from sync queue
      const existingQueue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      if (existingQueue) {
        const queue = JSON.parse(existingQueue).filter(item => item.id !== formId);
        await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
      }

      console.log('Removed immunization form after successful sync:', formId);
    } catch (error) {
      console.error('Error removing immunization form:', error);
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
      const existingForms = await AsyncStorage.getItem(OFFLINE_IMMUNIZATION_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).map(form => 
          form.id === formId ? { ...form, retryCount } : form
        );
        await AsyncStorage.setItem(OFFLINE_IMMUNIZATION_FORMS_KEY, JSON.stringify(forms));
      }
    } catch (error) {
      console.error('Error updating immunization retry count:', error);
    }
  },

  // Mark form as synced
  markFormAsSynced: async (formId) => {
    try {
      const existingForms = await AsyncStorage.getItem(OFFLINE_IMMUNIZATION_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).map(form => 
          form.id === formId ? { ...form, synced: true } : form
        );
        await AsyncStorage.setItem(OFFLINE_IMMUNIZATION_FORMS_KEY, JSON.stringify(forms));
      }
    } catch (error) {
      console.error('Error marking immunization form as synced:', error);
    }
  },

  // Clear all offline data (for testing/debugging)
  clearAllOfflineData: async () => {
    try {
      await AsyncStorage.multiRemove([OFFLINE_IMMUNIZATION_FORMS_KEY, SYNC_QUEUE_KEY]);
      console.log('All immunization offline data cleared');
    } catch (error) {
      console.error('Error clearing immunization offline data:', error);
    }
  }
};

/**
 * Save a new immunization record with offline support
 * @param {Object} formData - The form data to save
 * @returns {Promise<Object>} The saved record or offline info
 */
const createImmunizationRecord = async (formData) => {
  try {
    console.log('[ImmunizationService] Starting to create immunization record...');
    console.log('[ImmunizationService] Form data to send:', JSON.stringify(formData, null, 2));
    
    const token = await AsyncStorage.getItem('token');
    console.log('[ImmunizationService] Token status:', token ? 'Token found' : 'No token found');
    
    // Check if we're online
    const isOnline = await offlineService.isConnected();
    
    if (!isOnline) {
      // Save offline and return offline ID
      const offlineForm = await offlineService.saveFormOffline(formData);
      return {
        success: true,
        offline: true,
        id: offlineForm.id,
        message: 'Immunization form saved offline. It will be synced when you manually sync with internet connection.'
      };
    }

    console.log('[ImmunizationService] Making API request to /immunization...');
    const response = await api.post('/immunization', formData, {
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      validateStatus: (status) => {
        console.log(`[ImmunizationService] Received status: ${status}`);
        return status < 500; // Don't throw for 4xx errors
      },
    }).catch(error => {
      console.error('[ImmunizationService] API request failed:', error);
      if (error.response) {
        console.error('[ImmunizationService] Error response data:', error.response.data);
        console.error('[ImmunizationService] Error response status:', error.response.status);
        console.error('[ImmunizationService] Error response headers:', error.response.headers);
      } else if (error.request) {
        console.error('[ImmunizationService] No response received:', error.request);
      } else {
        console.error('[ImmunizationService] Error:', error.message);
      }
      throw error;
    });
    
    console.log('[ImmunizationService] Server response status:', response.status);
    console.log('[ImmunizationService] Response data:', response.data);
    
    if (response.status === 401) {
      console.log('[ImmunizationService] Authentication failed, redirecting to login...');
      await AsyncStorage.multiRemove(['token', 'user']);
      router.replace('/login');
      throw new Error('Your session has expired. Please log in again.');
    }
    
    if (response.status >= 400) {
      const errorMessage = response.data?.message || 'Failed to save immunization record';
      console.error('[ImmunizationService] Server error:', errorMessage);
      console.error('[ImmunizationService] Full error response:', response);
      throw new Error(errorMessage);
    }
    
    console.log('[ImmunizationService] Record created successfully');
    return {
      success: true,
      offline: false,
      data: response.data,
      message: 'Immunization record has been saved successfully!'
    };
  } catch (error) {
    console.error('Error in createImmunizationRecord:', error);
    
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
            message: 'Network error. Immunization form saved offline. It will be synced when you manually sync with internet connection.'
          };
        } catch (offlineError) {
          console.error('Error saving immunization form offline:', offlineError);
          throw new Error('Network error and failed to save offline. Please try again.');
        }
      }
      throw new Error('Cannot connect to the server. Please check your internet connection.');
    }
    
    // Re-throw the error if it's already been handled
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
      console.log('No internet connection for immunization sync');
      return { synced: 0, failed: 0, total: 0, message: 'No internet connection available for sync.' };
    }

    // Get sync queue and filter out forms that are already synced or have too many retries
    const syncQueue = await offlineService.getSyncQueue();
    const pendingForms = syncQueue.filter(form => !form.synced && form.retryCount <= 3);
    
    let syncedCount = 0;
    let failedCount = 0;

    console.log(`Syncing ${pendingForms.length} offline immunization forms...`);

    // Use a Set to track forms we're currently syncing to prevent duplicates
    const currentlySyncing = new Set();

    for (const form of pendingForms) {
      // Skip if already being synced (prevents duplicate sync in parallel)
      if (currentlySyncing.has(form.id)) {
        console.log(`Skipping immunization form ${form.id} - already being synced`);
        continue;
      }

      currentlySyncing.add(form.id);

      try {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
          console.log('No auth token available for immunization sync');
          currentlySyncing.delete(form.id);
          break;
        }

        console.log(`Attempting to sync immunization form: ${form.id}, retry count: ${form.retryCount}`);

        const response = await api.post('/immunization', form.data, {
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
          console.log(`✅ Successfully synced immunization form: ${form.id}`);
        } else {
          // Increment retry count for failed attempts
          await offlineService.updateRetryCount(form.id, form.retryCount + 1);
          failedCount++;
          console.log(`❌ Failed to sync immunization form ${form.id}: HTTP ${response.status}`);
        }
      } catch (error) {
        // Increment retry count on error
        await offlineService.updateRetryCount(form.id, form.retryCount + 1);
        failedCount++;
        console.error(`❌ Error syncing immunization form ${form.id}:`, error.message);
      } finally {
        // Always remove from currently syncing set
        currentlySyncing.delete(form.id);
      }

      // Add a small delay between sync attempts to prevent overwhelming the server
      if (pendingForms.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    console.log(`📊 Immunization sync completed: ${syncedCount} synced, ${failedCount} failed`);
    return { 
      synced: syncedCount, 
      failed: failedCount, 
      total: pendingForms.length,
      message: `Sync completed: ${syncedCount} immunization forms synced successfully, ${failedCount} failed.`
    };
  } catch (error) {
    console.error('Error in syncOfflineForms for immunization:', error);
    return { 
      synced: 0, 
      failed: 0, 
      total: 0, 
      message: 'Error during immunization sync process. Please try again.' 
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
    console.error('Error in manualSync for immunization:', error);
    throw error;
  }
};

/**
 * Get all immunization records for the current user
 * @returns {Promise<Array>} List of immunization records
 */
const getImmunizationRecords = async () => {
  try {
    console.log('[ImmunizationService] Fetching immunization records...');
    const token = await AsyncStorage.getItem('token');
    console.log('[ImmunizationService] Token status:', token ? 'Token found' : 'No token found');
    
    const response = await api.get('/immunization', {
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${token}`,
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    
    console.log('[ImmunizationService] Records fetched successfully:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error fetching immunization records:', error);
    // Return empty array if no records found or other error
    if (error.response) {
      console.error('Error response:', {
        status: error.response.status,
        data: error.response.data,
        headers: error.response.headers
      });
      
      if (error.response.status === 401) {
        console.log('[ImmunizationService] Authentication failed, redirecting to login...');
        await AsyncStorage.multiRemove(['token', 'user']);
        router.replace('/login');
      }
      
      if (error.response.status === 404 || error.response.status === 405) {
        console.warn('No immunization records found or endpoint not available, returning empty array');
        return [];
      }
    }
    throw error;
  }
};

/**
 * Get a single immunization record by ID
 * @param {string|number} id - The record ID
 * @returns {Promise<Object>} The requested record
 */
const getImmunizationRecord = async (id) => {
  try {
    const response = await api.get(`/immunization/${id}`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching immunization record ${id}:`, error);
    throw error;
  }
};

/**
 * Update an immunization record
 * @param {string|number} id - The record ID
 * @param {Object} formData - The updated form data
 * @returns {Promise<Object>} The updated record
 */
const updateImmunizationRecord = async (id, formData) => {
  try {
    // First try with PUT method
    try {
      const response = await api.put(`/immunization/${id}`, formData);
      return response.data;
    } catch (putError) {
      // If PUT fails with 405, try POST with _method=PUT
      if (putError.response?.status === 405) {
        console.log('PUT method not allowed, trying POST with _method=PUT');
        const response = await api.post(`/immunization/${id}`, {
          ...formData,
          _method: 'PUT'
        });
        return response.data;
      }
      throw putError; // Re-throw if it's not a 405 error
    }
  } catch (error) {
    console.error(`Error updating immunization record ${id}:`, error);
    throw error;
  }
};

/**
 * Delete an immunization record
 * @param {string|number} id - The record ID to delete
 * @returns {Promise<void>}
 */
const deleteImmunizationRecord = async (id) => {
  try {
    await api.delete(`/immunization/${id}`);
  } catch (error) {
    console.error(`Error deleting immunization record ${id}:`, error);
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
    const onlineRecords = await getImmunizationRecords();
    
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
    console.error('Error getting combined immunization records:', error);
    throw error;
  }
};

/**
 * Initialize offline sync - call this when app starts
 */
const initializeOfflineSync = () => {
  // Manual sync only - no auto-sync
  console.log('Immunization offline sync initialized - manual sync only');
};

// Export all functions
export {
  createImmunizationRecord,
  getImmunizationRecords,
  getImmunizationRecord,
  updateImmunizationRecord,
  deleteImmunizationRecord,
  syncOfflineForms,
  manualSync,
  getCombinedRecords,
  initializeOfflineSync,
  offlineService
};