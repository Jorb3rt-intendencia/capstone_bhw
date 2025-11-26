import { api } from '../api';
import { router } from 'expo-router';
import { getItem, setItem } from '../utils/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

// Storage keys
const OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY = 'offline_health_assessment_forms';
const SYNC_QUEUE_KEY = 'health_assessment_sync_queue';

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
        id: `offline_health_assessment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        data: formData,
        timestamp: timestamp,
        synced: false,
        retryCount: 0
      };

      // Save to offline forms
      const existingForms = await AsyncStorage.getItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY);
      const forms = existingForms ? JSON.parse(existingForms) : [];
      forms.push(offlineForm);
      await AsyncStorage.setItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY, JSON.stringify(forms));

      // Also add to sync queue
      const existingQueue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      const queue = existingQueue ? JSON.parse(existingQueue) : [];
      queue.push(offlineForm);
      await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));

      console.log('Health assessment form saved offline:', offlineForm.id);
      return offlineForm;
    } catch (error) {
      console.error('Error saving health assessment form offline:', error);
      throw error;
    }
  },

  // Get offline forms count
  getOfflineFormsCount: async () => {
    try {
      const forms = await AsyncStorage.getItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY);
      return forms ? JSON.parse(forms).filter(form => !form.synced).length : 0;
    } catch (error) {
      console.error('Error getting offline health assessment forms count:', error);
      return 0;
    }
  },

  // Get all offline forms
  getOfflineForms: async () => {
    try {
      const forms = await AsyncStorage.getItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY);
      return forms ? JSON.parse(forms) : [];
    } catch (error) {
      console.error('Error getting offline health assessment forms:', error);
      return [];
    }
  },

  // Get sync queue
  getSyncQueue: async () => {
    try {
      const queue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      return queue ? JSON.parse(queue) : [];
    } catch (error) {
      console.error('Error getting health assessment sync queue:', error);
      return [];
    }
  },

  // Remove form after successful sync
  removeForm: async (formId) => {
    try {
      // Remove from offline forms
      const existingForms = await AsyncStorage.getItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).filter(form => form.id !== formId);
        await AsyncStorage.setItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY, JSON.stringify(forms));
      }

      // Remove from sync queue
      const existingQueue = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      if (existingQueue) {
        const queue = JSON.parse(existingQueue).filter(item => item.id !== formId);
        await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
      }

      console.log('Removed health assessment form after successful sync:', formId);
    } catch (error) {
      console.error('Error removing health assessment form:', error);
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
      const existingForms = await AsyncStorage.getItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).map(form => 
          form.id === formId ? { ...form, retryCount } : form
        );
        await AsyncStorage.setItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY, JSON.stringify(forms));
      }
    } catch (error) {
      console.error('Error updating health assessment retry count:', error);
    }
  },

  // Mark form as synced
  markFormAsSynced: async (formId) => {
    try {
      const existingForms = await AsyncStorage.getItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY);
      if (existingForms) {
        const forms = JSON.parse(existingForms).map(form => 
          form.id === formId ? { ...form, synced: true } : form
        );
        await AsyncStorage.setItem(OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY, JSON.stringify(forms));
      }
    } catch (error) {
      console.error('Error marking health assessment form as synced:', error);
    }
  },

  // Clear all offline data (for testing/debugging)
  clearAllOfflineData: async () => {
    try {
      await AsyncStorage.multiRemove([OFFLINE_HEALTH_ASSESSMENT_FORMS_KEY, SYNC_QUEUE_KEY]);
      console.log('All health assessment offline data cleared');
    } catch (error) {
      console.error('Error clearing health assessment offline data:', error);
    }
  }
};

/**
 * Transform form data to match backend structure
 */
const transformFormData = (formData) => {
  return {
    healthFacility: formData.healthFacility || 'Barangay Health Center',
    assessmentDate: formData.assessmentDate || new Date().toISOString().split('T')[0],
    patientEmail: formData.patientEmail || '',
    
    // Patient Information
    patient: {
      lastName: formData.patient?.lastName || '',
      firstName: formData.patient?.firstName || '',
      middleName: formData.patient?.middleName || '',
      age: formData.patient?.age || '',
      sex: formData.patient?.sex || '',
      birthDate: formData.patient?.birthDate || '',
      philhealthNo: formData.patient?.philhealthNo || '',
      civilStatus: formData.patient?.civilStatus || '',
      religion: formData.patient?.religion || '',
      contactNo: formData.patient?.contactNo || '',
      address: {
        purok: formData.patient?.address?.purok || '',
        street: formData.patient?.address?.street || '',
        barangay: formData.patient?.address?.barangay || 'San Francisco',
        otherBarangay: formData.patient?.address?.otherBarangay || '',
        city: formData.patient?.address?.city || 'Panabo',
        province: formData.patient?.address?.province || 'Davao del Norte'
      },
      pwdIdNo: formData.patient?.pwdIdNo || '',
      employmentStatus: formData.patient?.employmentStatus || '',
      isIp: formData.patient?.isIp || 'No',
      ethnicity: formData.patient?.ethnicity || ''
    },

    // Red Flags
    redFlags: formData.redFlags || {
      chestPain: false,
      difficultyBreathing: false,
      lossOfConsciousness: false,
      slurredSpeech: false,
      facialAsymmetry: false,
      weaknessNumbness: false,
      disoriented: false,
      chestRetraction: false,
      seizure: false,
      selfHarm: false,
      aggressiveBehavior: false,
      eyeInjury: false,
      severeInjuries: false
    },
    
    // Medical History
    pastMedicalHistory: formData.pastMedicalHistory || {
      hypertension: false,
      heartDisease: false,
      diabetes: false,
      cancer: false,
      copd: false,
      asthma: false,
      allergies: false,
      mentalDisorder: false,
      visionProblem: false,
      surgicalHistory: false,
      thyroidDisorder: false,
      kidneyDisorder: false,
      other: ''
    },

    // Family History
    familyHistory: formData.familyHistory || {
      hypertension: false,
      stroke: false,
      heartDisease: false,
      diabetesMellitus: false,
      asthma: false,
      cancer: false,
      kidneyDisease: false,
      prematureCoronaryDisease: false,
      tuberculosis: false,
      mentalDisorder: false,
      copd: false,
      other: ''
    },

    // NCD Risk Factors
    ncdRiskFactors: formData.ncdRiskFactors || {
      tobaccoUse: 'never',
      alcoholIntake: 'never',
      physicalActivity: false,
      unhealthyDiet: false,
      weight: '',
      height: '',
      bmi: '',
      waistCircumference: '',
      bloodPressure: {
        systolic: '',
        diastolic: ''
      }
    },

    // Risk Screening
    riskScreening: formData.riskScreening || {
      bloodSugar: {
        fbs: '',
        rbs: '',
        dateTaken: '',
        dmSymptoms: false
      },
      lipidProfile: {
        totalCholesterol: '',
        hdl: '',
        ldl: '',
        vldl: '',
        triglycerides: '',
        dateTaken: ''
      },
      urinalysis: {
        protein: {
          value: '',
          dateTaken: ''
        },
        ketones: {
          value: '',
          dateTaken: ''
        }
      },
      respiratorySymptoms: {
        breathlessness: false,
        chronicCough: false,
        sputum: false,
        chestTightness: false,
        wheezing: false
      }
    },

    // Management
    management: formData.management || {
      lifestyleModification: false,
      medications: {
        antihypertensive: false,
        oralHypoglycemic: false
      },
      followUpDate: '',
      remarks: ''
    },
    
    status: formData.status || 'completed'
  };
};

/**
 * Handle API errors consistently
 */
const handleApiError = async (error) => {
  console.error('API Error:', {
    message: error.message,
    response: error.response?.data,
    status: error.response?.status
  });

  // Handle token expiration
  if (error.response?.status === 401) {
    await setItem('isAuthenticated', 'false');
    await setItem('token', '');
    router.replace({
      pathname: '/login',
      params: { sessionExpired: true }
    });
    throw new Error('Your session has expired. Please log in again.');
  }

  // Handle validation errors
  if (error.response?.status === 422) {
    const errors = error.response.data?.errors || {};
    const errorMessages = Object.values(errors).flat().join(', ');
    throw new Error(errorMessages || 'Validation failed. Please check your input.');
  }

  // Handle not found
  if (error.response?.status === 404) {
    throw new Error('Resource not found');
  }

  // Handle server errors
  if (error.response?.status >= 500) {
    throw new Error('Server error. Please try again later.');
  }

  // Handle network errors
  if (!error.response) {
    throw new Error('Network error. Please check your internet connection.');
  }

  // Default error handling
  throw new Error(error.response.data?.message || error.message || 'An error occurred');
};

/**
 * Save a new health assessment record with offline support
 */
const createHealthAssessmentRecord = async (formData) => {
  try {
    const token = await getItem('token');
    if (!token) {
      throw new Error('Authentication token not found');
    }

    // Check if we're online
    const isOnline = await offlineService.isConnected();
    
    if (!isOnline) {
      // Save offline and return offline ID
      const offlineForm = await offlineService.saveFormOffline(formData);
      return {
        success: true,
        offline: true,
        id: offlineForm.id,
        message: 'Health assessment form saved offline. It will be synced when you manually sync with internet connection.'
      };
    }

    const transformedData = transformFormData(formData);
    
    const response = await api.post('/health-assessments', transformedData, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    return {
      success: true,
      offline: false,
      data: response.data,
      message: 'Health assessment record has been saved successfully!'
    };
  } catch (error) {
    console.error('Error in createHealthAssessmentRecord:', error);
    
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
            message: 'Network error. Health assessment form saved offline. It will be synced when you manually sync with internet connection.'
          };
        } catch (offlineError) {
          console.error('Error saving health assessment form offline:', offlineError);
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
      console.log('No internet connection for health assessment sync');
      return { synced: 0, failed: 0, total: 0, message: 'No internet connection available for sync.' };
    }

    // Get sync queue and filter out forms that are already synced or have too many retries
    const syncQueue = await offlineService.getSyncQueue();
    const pendingForms = syncQueue.filter(form => !form.synced && form.retryCount <= 3);
    
    let syncedCount = 0;
    let failedCount = 0;

    console.log(`Syncing ${pendingForms.length} offline health assessment forms...`);

    // Use a Set to track forms we're currently syncing to prevent duplicates
    const currentlySyncing = new Set();

    for (const form of pendingForms) {
      // Skip if already being synced (prevents duplicate sync in parallel)
      if (currentlySyncing.has(form.id)) {
        console.log(`Skipping health assessment form ${form.id} - already being synced`);
        continue;
      }

      currentlySyncing.add(form.id);

      try {
        const token = await getItem('token');
        if (!token) {
          console.log('No auth token available for health assessment sync');
          currentlySyncing.delete(form.id);
          break;
        }

        console.log(`Attempting to sync health assessment form: ${form.id}, retry count: ${form.retryCount}`);

        const transformedData = transformFormData(form.data);
        
        const response = await api.post('/health-assessments', transformedData, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 15000,
        });

        if (response.status >= 200 && response.status < 300) {
          // Successfully synced - remove from storage immediately
          await offlineService.removeForm(form.id);
          syncedCount++;
          console.log(`✅ Successfully synced health assessment form: ${form.id}`);
        } else {
          // Increment retry count for failed attempts
          await offlineService.updateRetryCount(form.id, form.retryCount + 1);
          failedCount++;
          console.log(`❌ Failed to sync health assessment form ${form.id}: HTTP ${response.status}`);
        }
      } catch (error) {
        // Increment retry count on error
        await offlineService.updateRetryCount(form.id, form.retryCount + 1);
        failedCount++;
        console.error(`❌ Error syncing health assessment form ${form.id}:`, error.message);
      } finally {
        // Always remove from currently syncing set
        currentlySyncing.delete(form.id);
      }

      // Add a small delay between sync attempts to prevent overwhelming the server
      if (pendingForms.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    console.log(`📊 Health assessment sync completed: ${syncedCount} synced, ${failedCount} failed`);
    return { 
      synced: syncedCount, 
      failed: failedCount, 
      total: pendingForms.length,
      message: `Sync completed: ${syncedCount} health assessment forms synced successfully, ${failedCount} failed.`
    };
  } catch (error) {
    console.error('Error in syncOfflineForms for health assessment:', error);
    return { 
      synced: 0, 
      failed: 0, 
      total: 0, 
      message: 'Error during health assessment sync process. Please try again.' 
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
    console.error('Error in manualSync for health assessment:', error);
    throw error;
  }
};

/**
 * Get all health assessment records for current user
 */
const getHealthAssessmentRecords = async () => {
  try {
    const token = await getItem('token');
    if (!token) {
      throw new Error('Authentication token not found');
    }

    const response = await api.get('/health-assessments', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    return response.data.data || [];
  } catch (error) {
    await handleApiError(error);
    return [];
  }
};

/**
 * Get single health assessment record by ID
 */
const getHealthAssessmentRecord = async (id) => {
  try {
    const token = await getItem('token');
    if (!token) {
      throw new Error('Authentication token not found');
    }

    const response = await api.get(`/health-assessments/${id}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    return response.data.data;
  } catch (error) {
    await handleApiError(error);
  }
};

/**
 * Update existing health assessment record
 */
const updateHealthAssessmentRecord = async (id, formData) => {
  try {
    const token = await getItem('token');
    if (!token) {
      throw new Error('Authentication token not found');
    }

    // Ensure required fields are present
    const updateData = {
      ...formData,
      // Ensure JSON fields are properly stringified
      red_flags: typeof formData.red_flags === 'object' 
        ? JSON.stringify(formData.red_flags) 
        : formData.red_flags || '{}',
      past_medical_history: typeof formData.past_medical_history === 'object'
        ? JSON.stringify(formData.past_medical_history)
        : formData.past_medical_history || '{}',
      family_history: typeof formData.family_history === 'object'
        ? JSON.stringify(formData.family_history)
        : formData.family_history || '{}',
    };

    console.log('Updating health assessment with data:', updateData);
    
    const response = await api.put(`/health-assessments/${id}`, updateData, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });

    return response.data;
  } catch (error) {
    console.error('Update health assessment error:', error);
    await handleApiError(error);
    throw error; // Re-throw to allow handling in the component
  }
};

/**
 * Delete health assessment record
 */
const deleteHealthAssessmentRecord = async (id) => {
  try {
    const token = await getItem('token');
    if (!token) {
      throw new Error('Authentication token not found');
    }

    const response = await api.delete(`/health-assessments/${id}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    return response.data;
  } catch (error) {
    await handleApiError(error);
  }
};

/**
 * Get combined records (online + offline)
 * @returns {Promise<Array>} Combined records
 */
const getCombinedRecords = async () => {
  try {
    // Get online records
    const onlineRecords = await getHealthAssessmentRecords();
    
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
    console.error('Error getting combined health assessment records:', error);
    throw error;
  }
};

/**
 * Initialize offline sync - call this when app starts
 */
const initializeOfflineSync = () => {
  // Manual sync only - no auto-sync
  console.log('Health assessment offline sync initialized - manual sync only');
};

export {
  createHealthAssessmentRecord,
  getHealthAssessmentRecords,
  getHealthAssessmentRecord,
  updateHealthAssessmentRecord,
  deleteHealthAssessmentRecord,
  syncOfflineForms,
  manualSync,
  getCombinedRecords,
  initializeOfflineSync,
  offlineService
};