import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  ScrollView, 
  StyleSheet,
  Alert,
  TouchableOpacity,
  Switch,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  AppState
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createHealthAssessmentRecord, manualSync, offlineService } from '../services/healthAssessmentService';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import NetInfo from '@react-native-community/netinfo';

const HealthAssessmentForm = () => {
  const router = useRouter();
  const scrollViewRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [dateField, setDateField] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [activeSections, setActiveSections] = useState({
    facilityInfo: true,
    patientInfo: true,
    redFlags: false,
    pastMedicalHistory: false,
    familyHistory: false,
    ncdRiskFactors: false,
    riskScreening: false,
    management: false,
  });

  // Offline functionality state
  const [isOnline, setIsOnline] = useState(true);
  const [offlineFormsCount, setOfflineFormsCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(0);

  // Form state
  const [form, setForm] = useState({
    // Health Facility Info
    healthFacility: 'Barangay Health Center',
    assessmentDate: new Date().toISOString().split('T')[0],
    patientEmail: '', // Moved email to root level
    
    // Patient Information
    patient: {
      lastName: '',
      firstName: '',
      middleName: '',
      age: '',
      sex: '',
      birthDate: '',
      philhealthNo: '',
      civilStatus: '',
      religion: '',
      contactNo: '',
      email: '',
      address: {
        purok: '',
        street: '',
        barangay: 'San Francisco',
        otherBarangay: '',
        city: 'Panabo',
        province: 'Davao del Norte'
      },
      pwdIdNo: '',
      employmentStatus: '',
      isIp: 'No',
      ethnicity: ''
    },

    // Red Flags
    redFlags: {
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
    
    // Past Medical History
    pastMedicalHistory: {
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
      other: '',
    },

    // Family History
    familyHistory: {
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
      other: '',
    },

    // NCD Risk Factors
    ncdRiskFactors: {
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
    riskScreening: {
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
    management: {
      lifestyleModification: false,
      medications: {
        antihypertensive: false,
        oralHypoglycemic: false
      },
      followUpDate: '',
      remarks: ''
    }
  });

  // Network monitoring and offline functionality
  useEffect(() => {
    // Check initial network status
    checkNetworkStatus();
    
    // Subscribe to network changes
    const unsubscribeNetInfo = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected);
    });

    // Check for offline forms count
    checkOfflineFormsCount();

    // Set up app state listener for when app comes to foreground
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active') {
        checkNetworkStatus();
        checkOfflineFormsCount();
      }
    });

    return () => {
      unsubscribeNetInfo();
      subscription.remove();
    };
  }, []);

  const checkNetworkStatus = async () => {
    const isConnected = await offlineService.isConnected();
    setIsOnline(isConnected);
  };

  const checkOfflineFormsCount = async () => {
    const count = await offlineService.getOfflineFormsCount();
    setOfflineFormsCount(count);
  };

  const handleManualSync = async () => {
    // Prevent multiple simultaneous syncs and too frequent syncs
    const now = Date.now();
    const timeSinceLastSync = now - lastSyncTime;
    
    if (!isOnline || isSyncing || timeSinceLastSync < 5000) { // 5 second cooldown for manual sync
      if (!isOnline) {
        Alert.alert('No Internet', 'Please check your internet connection and try again.');
      } else if (isSyncing) {
        Alert.alert('Sync in Progress', 'Please wait for the current sync to complete.');
      } else {
        console.log('Manual sync skipped: too recent');
      }
      return;
    }
    
    try {
      setIsSyncing(true);
      const result = await manualSync();
      
      if (result.synced > 0) {
        Alert.alert(
          'Sync Successful', 
          `Successfully synced ${result.synced} health assessment form${result.synced !== 1 ? 's' : ''}.`
        );
      } else if (result.total > 0 && result.synced === 0) {
        Alert.alert(
          'Sync Issues', 
          'Some health assessment forms failed to sync. They will be retried on your next manual sync.'
        );
      } else {
        Alert.alert('Sync Complete', 'No health assessment forms to sync.');
      }
      
      checkOfflineFormsCount();
      setLastSyncTime(Date.now());
    } catch (error) {
      Alert.alert('Sync Error', 'Failed to sync health assessment forms. Please try again.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Initial form state
  const initialFormState = {
    // Health Facility Info
    healthFacility: 'Barangay Health Center',
    assessmentDate: new Date().toISOString().split('T')[0],
    
    // Patient Information
    patient: {
      lastName: '',
      firstName: '',
      middleName: '',
      age: '',
      sex: '',
      birthDate: '',
      philhealthNo: '',
      civilStatus: '',
      religion: '',
      contactNo: '',
      email: '',
      address: {
        purok: '',
        street: '',
        barangay: 'San Francisco',
        otherBarangay: '',
        city: 'Panabo',
        province: 'Davao del Norte'
      },
      pwdIdNo: '',
      employmentStatus: '',
      isIp: 'No',
      ethnicity: ''
    },

    // Red Flags
    redFlags: {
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
    
    // Past Medical History
    pastMedicalHistory: {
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
    familyHistory: {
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
    ncdRiskFactors: {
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
    riskScreening: {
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
    management: {
      lifestyleModification: false,
      medications: {
        antihypertensive: false,
        oralHypoglycemic: false
      },
      followUpDate: '',
      remarks: ''
    }
  };

  // Reset form to initial state
  const resetForm = () => {
    setForm({
      ...initialFormState,
      // Update assessment date to current date
      assessmentDate: new Date().toISOString().split('T')[0],
      patientEmail: '' // Clear the patientEmail field
    });
    
    console.log('Form reset - email should be empty');
    setError('');
    setSuccess(true);
    // Scroll to top after reset
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollTo({ y: 0, animated: true });
    }
  };

  const submitForm = async () => {
    try {
      // Get user info from storage
      const userJson = await AsyncStorage.getItem('user');
      if (!userJson) {
        throw new Error('User not authenticated');
      }
      
      const user = JSON.parse(userJson);
      
      // Email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const email = form.patientEmail?.trim() || '';
      
      if (email && !emailRegex.test(email)) {
        Alert.alert('Error', 'Please enter a valid email address');
        return;
      }
      
      // Create a deep copy of the form data
      const formData = JSON.parse(JSON.stringify(form));
      
      // Prepare the data for submission
      const submissionData = {
        ...formData,
        user_id: user.id,
        barangay_id: user.barangay_id || 1, // Default to 1 if not set
        status: 'completed',
        patient_email: email || null, // Explicitly set patient_email at root level
        // Ensure patient object doesn't have an email field
        patient: {
          ...formData.patient,
          email: undefined
        }
      };
      
      console.log('Patient email being submitted:', form.patientEmail);
      console.log('Full submission data:', JSON.stringify(submissionData, null, 2));
      
      console.log('Submitting health assessment with patient email:', form.patientEmail);
      
      // Submit the form data
      const result = await createHealthAssessmentRecord(submissionData);
      
      console.log('Health assessment submitted successfully:', result);
      
      if (result.offline) {
        // Form was saved offline
        Alert.alert(
          'Saved Offline', 
          result.message,
          [
            {
              text: 'OK',
              onPress: () => {
                resetForm();
                checkOfflineFormsCount();
              },
            },
          ]
        );
      } else {
        // Form was submitted online successfully
        setSuccess(true);
        setError('');
        resetForm();
        Alert.alert(
          'Success',
          result.message,
          [
            {
              text: 'OK',
              onPress: () => {
                // Reset form to initial state
                setForm(prevForm => ({
                  ...prevForm,
                  // Reset patient email
                  patientEmail: '',
                  // Reset patient info
                  patient: {
                    ...prevForm.patient,
                    lastName: '',
                    firstName: '',
                    middleName: '',
                    age: '',
                    sex: '',
                    birthDate: '',
                    philhealthNo: '',
                    civilStatus: '',
                    religion: '',
                    contactNo: '',
                    address: {
                      ...prevForm.patient.address,
                      purok: '',
                      street: ''
                    },
                    pwdIdNo: '',
                    employmentStatus: '',
                    isIp: 'No',
                    ethnicity: ''
                  },
                  // Reset red flags
                  redFlags: Object.keys(prevForm.redFlags).reduce((acc, key) => ({
                    ...acc,
                    [key]: false
                  }), {}),
                  // Reset other sections as needed
                  management: {
                    ...prevForm.management,
                    followUpDate: '',
                    remarks: ''
                  }
                }));
                
                // Scroll to top
                if (scrollViewRef.current) {
                  scrollViewRef.current.scrollTo({ y: 0, animated: true });
                }
              }
            }
          ]
        );
      }
      
    } catch (error) {
      console.error('Error in submitForm:', error);
      
      if (error.message === 'Your session has expired. Please log in again.') {
        // Redirect to login if token is invalid
        await AsyncStorage.multiRemove(['token', 'user']);
        router.replace('/login');
      }
      
      throw error; // Re-throw to be caught by the outer catch
    }
  };

  // Handle form submission
  const handleSubmit = async () => {
    try {
      setError('');
      setIsSubmitting(true);
      
      // Basic form validation
      if (!form.patient.firstName || !form.patient.lastName || !form.patient.birthDate) {
        throw new Error('Please fill in all required fields');
      }

      const token = await AsyncStorage.getItem('token');
      if (!token) {
        throw new Error('No authentication token found');
      }

      // Check for red flags
      const hasRedFlags = Object.values(form.redFlags).some(flag => flag === true);
      
      if (hasRedFlags) {
        Alert.alert(
          'Red Flags Detected',
          'One or more red flags have been detected. Please refer the patient to a physician immediately for further assessment.',
          [
            { 
              text: 'Cancel', 
              style: 'cancel',
              onPress: () => setIsSubmitting(false)
            },
            { 
              text: 'Proceed Anyway', 
              onPress: async () => {
                try {
                  await submitForm();
                } catch (err) {
                  console.error('Submission error:', err);
                  setError(err.message || 'Failed to submit health assessment. Please try again.');
                  Alert.alert('Error', err.message || 'Failed to submit health assessment. Please try again.');
                }
              }
            }
          ]
        );
        return;
      }
      
      // If no red flags, proceed with submission
      await submitForm();
      
    } catch (error) {
      console.error('Error in form submission:', error);
      const errorMessage = error.message || 'An unexpected error occurred. Please try again.';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Check authentication status on focus
  useFocusEffect(
    useCallback(() => {
      const checkAuth = async () => {
        try {
          const token = await AsyncStorage.getItem('token');
          if (!token) {
            // Handle unauthenticated state if needed
          }
        } catch (error) {
          console.error('Auth check error:', error);
        }
      };
      checkAuth();
    }, [])
  );

  // Toggle section visibility
  const toggleSection = (section) => {
    setActiveSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // Handle form input changes
  const handleInputChange = (field, value, section = null) => {
    if (section) {
      setForm(prev => ({
        ...prev,
        [section]: {
          ...prev[section],
          [field]: value
        }
      }));
    } else {
      setForm(prev => ({
        ...prev,
        [field]: value
      }));
    }
  };

  // Handle nested input changes
  const handleNestedInputChange = (path, value) => {
    setForm(prev => {
      const keys = path.split('.');
      const newState = {...prev};
      let current = newState;
      
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
      }
      
      current[keys[keys.length - 1]] = value;
      return newState;
    });
  };

  // Toggle boolean fields
  const toggleBooleanField = (section, field) => {
    setForm(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: !prev[section][field]
      }
    }));
  };

  // Show date picker
  const showDatepicker = (field) => {
    setDateField(field);
    
    // Set initial date based on field type
    let initialDate = new Date();
    if (field === 'followUpDate' && form.management.followUpDate) {
      initialDate = new Date(form.management.followUpDate);
    } else if (field === 'birthDate' && form.patient.birthDate) {
      initialDate = new Date(form.patient.birthDate);
    } else if (field === 'assessmentDate' && form.assessmentDate) {
      initialDate = new Date(form.assessmentDate);
    } else if (field === 'bloodSugarDate' && form.riskScreening.bloodSugar.dateTaken) {
      initialDate = new Date(form.riskScreening.bloodSugar.dateTaken);
    } else if (field === 'lipidProfileDate' && form.riskScreening.lipidProfile.dateTaken) {
      initialDate = new Date(form.riskScreening.lipidProfile.dateTaken);
    } else if (field === 'proteinDate' && form.riskScreening.urinalysis.protein.dateTaken) {
      initialDate = new Date(form.riskScreening.urinalysis.protein.dateTaken);
    } else if (field === 'ketonesDate' && form.riskScreening.urinalysis.ketones.dateTaken) {
      initialDate = new Date(form.riskScreening.urinalysis.ketones.dateTaken);
    }
    
    setSelectedDate(initialDate);
    setShowDatePicker(true);
  };

  // Handle date change
  const handleDateChange = (event, selectedDate) => {
    if (event.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }
    
    if (selectedDate) {
      setSelectedDate(selectedDate);
      setShowDatePicker(Platform.OS === 'ios');
      
      // Format the date manually to avoid timezone issues with dates before 1970
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      const formattedDate = `${year}-${month}-${day}`;
      
      if (dateField) {
        switch(dateField) {
          case 'birthDate':
            handleNestedInputChange('patient.birthDate', formattedDate);
            // Calculate age from birth date
            const today = new Date();
            const birthDate = new Date(selectedDate);
            let age = today.getFullYear() - birthDate.getFullYear();
            const monthDiff = today.getMonth() - birthDate.getMonth();
            
            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
              age--;
            }
            
            handleNestedInputChange('patient.age', age.toString());
            break;
            
          case 'assessmentDate':
            handleInputChange('assessmentDate', formattedDate);
            break;
            
          case 'followUpDate':
            handleNestedInputChange('management.followUpDate', formattedDate);
            break;
            
          case 'bloodSugarDate':
            handleNestedInputChange('riskScreening.bloodSugar.dateTaken', formattedDate);
            break;
            
          case 'lipidProfileDate':
            handleNestedInputChange('riskScreening.lipidProfile.dateTaken', formattedDate);
            break;
            
          case 'proteinDate':
            handleNestedInputChange('riskScreening.urinalysis.protein.dateTaken', formattedDate);
            break;
            
          case 'ketonesDate':
            handleNestedInputChange('riskScreening.urinalysis.ketones.dateTaken', formattedDate);
            break;
            
          default:
            break;
        }
      }
    }
  };

  // Calculate BMI
  const calculateBMI = () => {
    if (form.ncdRiskFactors.weight && form.ncdRiskFactors.height) {
      const heightInMeters = parseFloat(form.ncdRiskFactors.height) / 100;
      const bmiValue = (parseFloat(form.ncdRiskFactors.weight) / (heightInMeters * heightInMeters)).toFixed(1);
      handleNestedInputChange('ncdRiskFactors.bmi', bmiValue);
    }
  };

  // Form validation and submission functions
  const validateForm = useCallback(() => {
    // Email validation regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    // Check if email is provided and valid
    if (form.patient.email && !emailRegex.test(form.patient.email)) {
      Alert.alert('Validation Error', 'Please enter a valid email address');
      return false;
    }

    const requiredFields = [
      { path: 'patient.firstName', label: 'First Name' },
      { path: 'patient.lastName', label: 'Last Name' },
      { path: 'patient.sex', label: 'Sex' },
      { path: 'patient.birthDate', label: 'Birth Date' },
      { path: 'patient.contactNo', label: 'Contact Number' },
      { path: 'patient.address.barangay', label: 'Barangay' },
      { path: 'patient.address.city', label: 'City' },
      { path: 'patient.address.province', label: 'Province' },
    ];

    for (const field of requiredFields) {
      const value = field.path.split('.').reduce((obj, key) => 
        (obj && obj[key] !== undefined) ? obj[key] : null, 
        form
      );
      if (!value) {
        Alert.alert('Validation Error', `${field.label} is required`);
        return false;
      }
    }
    return true;
  }, [form]);

  const renderFormGroup = (label, children, options = {}) => {
    const { required = false, style = {} } = options;
    return (
      <View style={[styles.formGroup, style]}>
        {label && (
          <Text style={styles.label}>
            {label}
            {required && <Text style={{ color: '#e74c3c' }}> *</Text>}
          </Text>
        )}
        <View style={styles.inputWrapper}>
          {children}
        </View>
      </View>
    );
  };

  const renderInput = (label, value, onChange, options = {}) => {
    const {
      placeholder = '',
      keyboardType = 'default',
      required = false,
      multiline = false,
      style = {},
      containerStyle = {},
      ...rest
    } = options;

    return renderFormGroup(
      label,
      <TextInput
        style={[
          styles.input,
          multiline && { textAlignVertical: 'top', minHeight: 100 },
          style
        ]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#999"
        keyboardType={keyboardType}
        multiline={multiline}
        {...rest}
      />,
      { required, ...containerStyle }
    );
  };

  const renderDateInput = (label, value, onPress, options = {}) => {
    const { required = false } = options;
    return renderFormGroup(
      label,
      <TouchableOpacity 
        style={styles.dateInput}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Text style={{ color: value ? '#212529' : '#999' }}>
          {value || 'Select date'}
        </Text>
        <Ionicons name="calendar-outline" size={20} color="#666" />
      </TouchableOpacity>,
      { required }
    );
  };

  const renderSelect = (label, selectedValue, onValueChange, items, options = {}) => {
    const { required = false, placeholder = 'Select an option' } = options;
    
    return renderFormGroup(
      label,
      <View style={styles.pickerContainer}>
        <Picker
          selectedValue={selectedValue}
          onValueChange={onValueChange}
          style={styles.picker}
          dropdownIconColor="#666"
        >
          <Picker.Item label={placeholder} value="" />
          {items.map((item) => (
            <Picker.Item 
              key={item.value} 
              label={item.label} 
              value={item.value} 
            />
          ))}
        </Picker>
      </View>,
      { required }
    );
  };

  const renderToggleSwitch = (label, value, onValueChange, options = {}) => {
    const { containerStyle = {}, labelStyle = {} } = options;
    
    return (
      <View 
        style={[
          styles.toggleRow, 
          styles.toggleCard,
          containerStyle,
          value && styles.toggleCardActive
        ]}
      >
        <Text style={[
          styles.toggleLabel, 
          value && styles.activeToggleLabel,
          labelStyle
        ]}>
          {label}
        </Text>
        <View style={[styles.toggleContainer, value && styles.toggleContainerActive]}>
          <Text style={[styles.toggleText, !value && styles.toggleTextActive]}>
            No
          </Text>
          <Switch
            value={value}
            onValueChange={onValueChange}
            trackColor={{ false: '#e0e0e0', true: '#a5d6a7' }}
            thumbColor={value ? '#4CAF50' : '#f5f5f5'}
            ios_backgroundColor="#e0e0e0"
          />
          <Text style={[styles.toggleText, value && styles.toggleTextActive]}>
            Yes
          </Text>
        </View>
      </View>
    );
  };

  const renderRadioGroup = (label, options, selectedValue, onSelect, optionsConfig = {}) => {
    const { required = false, direction = 'column' } = optionsConfig;
    return renderFormGroup(
      label,
      <View style={[
        direction === 'row' && { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
        styles.radioGroupContainer
      ]}>
        {options.map((option) => (
          <View 
            key={option.value} 
            style={[
              styles.radioContainer,
              direction === 'row' && { marginRight: 16 },
              styles.radioCard
            ]}
          >
            <TouchableOpacity
              style={styles.radioButton}
              onPress={() => onSelect(option.value)}
              activeOpacity={0.7}
            >
              <View style={[
                styles.radioOuter,
                selectedValue === option.value && styles.radioOuterSelected,
                styles.radioOuterEnhanced
              ]}>
                {selectedValue === option.value && (
                  <View style={styles.radioInner} />
                )}
              </View>
            </TouchableOpacity>
            <Text style={[
              styles.radioLabel,
              selectedValue === option.value && styles.radioLabelSelected
            ]}>
              {option.label}
            </Text>
          </View>
        ))}
      </View>,
      { marginBottom: 16 },
      required
    );
  };

  const renderFacilityInfo = () => (
    <View style={styles.section}>
      <TouchableOpacity 
        style={styles.sectionHeader}
        onPress={() => toggleSection('facilityInfo')}
        activeOpacity={0.8}
      >
        <Text style={styles.sectionHeaderText}>I. Facility Information</Text>
        <Ionicons 
          name={activeSections.facilityInfo ? 'chevron-up' : 'chevron-down'} 
          size={20} 
          color="#666" 
        />
      </TouchableOpacity>
      
      {activeSections.facilityInfo && (
        <View style={styles.sectionContent}>
          {renderInput(
            'Name of Health Facility',
            form.healthFacility,
            (text) => handleInputChange('healthFacility', text),
            { required: true }
          )}
          
          {renderDateInput(
            'Date of Assessment',
            form.assessmentDate,
            () => showDatepicker('assessmentDate'),
            { required: true }
          )}
        </View>
      )}
    </View>
  );

  const renderPatientInfo = () => {
    const genderOptions = [
      { label: 'Male', value: 'Male' },
      { label: 'Female', value: 'Female' }
    ];

    const civilStatusOptions = [
      { label: 'Single', value: 'Single' },
      { label: 'Married', value: 'Married' },
      { label: 'Widowed', value: 'Widowed' },
      { label: 'Separated', value: 'Separated' },
      { label: 'Divorced', value: 'Divorced' }
    ];

    const employmentOptions = [
      { label: 'Employed', value: 'Employed' },
      { label: 'Unemployed', value: 'Unemployed' },
      { label: 'Self-employed', value: 'Self-employed' },
      { label: 'Student', value: 'Student' },
      { label: 'Retired', value: 'Retired' }
    ];

    const ipOptions = [
      { label: 'Yes', value: 'Yes' },
      { label: 'No', value: 'No' }
    ];

    return (
      <View style={styles.section}>
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('patientInfo')}
          activeOpacity={0.8}
        >
          <Text style={styles.sectionHeaderText}>II. Patient Information</Text>
          <Ionicons 
            name={activeSections.patientInfo ? 'chevron-up' : 'chevron-down'} 
            size={20} 
            color="#666" 
          />
        </TouchableOpacity>
        
        {activeSections.patientInfo && (
          <View style={styles.sectionContent}>
            <Text style={styles.subsectionTitle}>Patient Name</Text>
            <View style={styles.row}>
              <View style={styles.col}>
                {renderInput(
                  'Last Name',
                  form.patient.lastName,
                  (text) => handleNestedInputChange('patient.lastName', text),
                  { required: true, containerStyle: { flex: 1 } }
                )}
              </View>
              <View style={styles.col}>
                {renderInput(
                  'First Name',
                  form.patient.firstName,
                  (text) => handleNestedInputChange('patient.firstName', text),
                  { required: true, containerStyle: { flex: 1 } }
                )}
              </View>
              <View style={styles.col}>
                {renderInput(
                  'Middle Name',
                  form.patient.middleName,
                  (text) => handleNestedInputChange('patient.middleName', text),
                  { containerStyle: { flex: 1 } }
                )}
              </View>
            </View>

            <Text style={styles.subsectionTitle}>Personal Information</Text>
            <View style={styles.row}>
              <View style={[styles.col, { flex: 2 }]}>
                {renderDateInput(
                  'Birth Date',
                  form.patient.birthDate,
                  () => showDatepicker('birthDate'),
                  { required: true }
                )}
              </View>
              <View style={[styles.col, { flex: 1 }]}>
                {renderInput(
                  'Age',
                  form.patient.age,
                  (text) => handleNestedInputChange('patient.age', text),
                  { 
                    editable: false,
                    keyboardType: 'numeric',
                    containerStyle: { flex: 1 }
                  }
                )}
              </View>
            </View>

            {renderRadioGroup(
              'Sex',
              genderOptions,
              form.patient.sex,
              (value) => handleNestedInputChange('patient.sex', value),
              { required: true, direction: 'row' }
            )}

            {renderInput(
              'PhilHealth Number',
              form.patient.philhealthNo,
              (text) => handleNestedInputChange('patient.philhealthNo', text),
              { 
                keyboardType: 'number-pad',
                placeholder: '12-digit number',
                maxLength: 12
              }
            )}

            {renderSelect(
              'Civil Status',
              form.patient.civilStatus,
              (value) => handleNestedInputChange('patient.civilStatus', value),
              civilStatusOptions,
              { required: true }
            )}

            {renderInput(
              'Religion',
              form.patient.religion,
              (text) => handleNestedInputChange('patient.religion', text)
            )}

            {renderInput(
              'Contact Number',
              form.patient.contactNo,
              (text) => handleNestedInputChange('patient.contactNo', text),
              { 
                keyboardType: 'phone-pad',
                required: true,
                maxLength: 11
              }
            )}

            {renderInput(
              'Email Address',
              form.patientEmail,
              (text) => handleInputChange('patientEmail', text),
              { 
                keyboardType: 'email-address',
                autoCapitalize: 'none',
                autoCorrect: false,
                placeholder: 'example@email.com',
                required: true
              }
            )}

            <Text style={styles.subsectionTitle}>Address</Text>
            <View style={styles.row}>
              <View style={styles.col}>
                {renderInput(
                  'Purok',
                  form.patient.address.purok,
                  (text) => handleNestedInputChange('patient.address.purok', text)
                )}
              </View>
              <View style={styles.col}>
                {renderInput(
                  'Street',
                  form.patient.address.street,
                  (text) => handleNestedInputChange('patient.address.street', text)
                )}
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.col, { flex: 1 }]}>
                {renderSelect(
                  'Barangay',
                  form.patient.address.barangay,
                  (value) => {
                    handleNestedInputChange('patient.address.barangay', value);
                    // If 'Other' is selected, clear the otherBarangay field
                    if (value !== 'Other') {
                      handleNestedInputChange('patient.address.otherBarangay', '');
                    }
                  },
                  [
                    { label: 'San Francisco', value: 'San Francisco' },
                    { label: 'Other', value: 'Other' }
                  ],
                  { required: true, placeholder: 'Select Barangay' }
                )}
                {form.patient.address.barangay === 'Other' && (
                  <View style={{ marginTop: 8 }}>
                    {renderInput(
                      'Specify Barangay',
                      form.patient.address.otherBarangay || '',
                      (text) => handleNestedInputChange('patient.address.otherBarangay', text),
                      { 
                        required: true,
                        containerStyle: { marginTop: 0 }
                      }
                    )}
                  </View>
                )}
              </View>
              <View style={[styles.col, { flex: 1 }]}>
                {renderSelect(
                  'City',
                  form.patient.address.city,
                  (value) => handleNestedInputChange('patient.address.city', value),
                  [
                    { label: 'Panabo', value: 'Panabo' }
                  ],
                  { required: true, placeholder: 'Select City' }
                )}
              </View>
              <View style={[styles.col, { flex: 1 }]}>
                {renderSelect(
                  'Province',
                  form.patient.address.province,
                  (value) => handleNestedInputChange('patient.address.province', value),
                  [
                    { label: 'Davao del Norte', value: 'Davao del Norte' }
                  ],
                  { required: true, placeholder: 'Select Province' }
                )}
              </View>
            </View>

            <Text style={styles.subsectionTitle}>Additional Information</Text>
            {renderInput(
              'PWD ID No.',
              form.patient.pwdIdNo,
              (text) => handleNestedInputChange('patient.pwdIdNo', text)
            )}

            {renderSelect(
              'Employment Status',
              form.patient.employmentStatus,
              (value) => handleNestedInputChange('patient.employmentStatus', value),
              employmentOptions
            )}

            {renderRadioGroup(
              'Are you an Indigenous People (IP)?',
              ipOptions,
              form.patient.isIp,
              (value) => handleNestedInputChange('patient.isIp', value),
              { required: true, direction: 'row' }
            )}

            {form.patient.isIp === 'Yes' && (
              <View style={{ marginBottom: 16 }}>
                {renderInput(
                  'Ethnicity',
                  form.patient.ethnicity,
                  (text) => handleNestedInputChange('patient.ethnicity', text),
                  { 
                    required: true,
                    placeholder: 'Specify ethnic group'
                  }
                )}
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderRedFlags = () => {
    const redFlagItems = [
      { key: 'chestPain', label: 'Chest pain?' },
      { key: 'difficultyBreathing', label: 'Difficulty breathing?' },
      { key: 'lossOfConsciousness', label: 'Loss of consciousness?' },
      { key: 'slurredSpeech', label: 'Slurred speech?' },
      { key: 'facialAsymmetry', label: 'Facial asymmetry?' },
      { key: 'weaknessNumbness', label: 'Weakness or numbness on one side of the body?' },
      { key: 'disoriented', label: 'Disoriented or confused?' },
      { key: 'chestRetraction', label: 'Chest retraction?' },
      { key: 'seizure', label: 'Seizure?' },
      { key: 'selfHarm', label: 'Self-harm or suicidal thoughts?' },
      { key: 'aggressiveBehavior', label: 'Aggressive or violent behavior?' },
      { key: 'eyeInjury', label: 'Eye injury with vision loss?' },
      { key: 'severeInjuries', label: 'Severe injuries (e.g., fractures, deep wounds, major burns)?' },
    ];

    const hasRedFlags = Object.values(form.redFlags).some(v => v);

    return (
      <View style={styles.section}>
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('redFlags')}
          activeOpacity={0.8}
        >
          <Text style={styles.sectionHeaderText}>III. Assess for Red Flags</Text>
          <Ionicons 
            name={activeSections.redFlags ? 'chevron-up' : 'chevron-down'} 
            size={20} 
            color="#666" 
          />
        </TouchableOpacity>
        
        {activeSections.redFlags && (
          <View style={styles.sectionContent}>
            <View style={[styles.card, { marginBottom: 16 }]}>
              <View style={styles.cardHeader}>
                <Ionicons name="warning" size={20} color="#d32f2f" style={{ marginRight: 8 }} />
                <Text style={[styles.cardTitle, { color: '#d32f2f' }]}>
                  Important Note
                </Text>
              </View>
              <Text style={[styles.noteText, { marginBottom: 0 }]}>
                If yes to any of the following, refer immediately to a physician for further assessment and for referral to the next level of care.
                If all answers are no, proceed to part IV.
              </Text>
            </View>
            
            <View style={styles.card}>
              {redFlagItems.map((item, index) => (
                <View 
                  key={item.key} 
                  style={[
                    styles.toggleRow, 
                    styles.toggleCard,
                    index !== redFlagItems.length - 1 && styles.toggleDivider
                  ]}
                >
                  <Text style={[styles.toggleLabel, form.redFlags[item.key] && styles.activeToggleLabel]}>
                    {item.label}
                  </Text>
                  <View style={[styles.toggleContainer, form.redFlags[item.key] && styles.toggleContainerActive]}>
                    <Text style={[styles.toggleText, !form.redFlags[item.key] && styles.toggleTextActive]}>
                      No
                    </Text>
                    <Switch
                      value={form.redFlags[item.key]}
                      onValueChange={() => toggleBooleanField('redFlags', item.key)}
                      trackColor={{ false: '#e0e0e0', true: '#a5d6a7' }}
                      thumbColor={form.redFlags[item.key] ? '#4CAF50' : '#f5f5f5'}
                      ios_backgroundColor="#e0e0e0"
                    />
                    <Text style={[styles.toggleText, form.redFlags[item.key] && styles.toggleTextActive]}>
                      Yes
                    </Text>
                  </View>
                </View>
              ))}
              
              <View style={[
                styles.alertBanner, 
                hasRedFlags ? styles.alertBannerDanger : styles.alertBannerSuccess
              ]}>
                <Ionicons 
                  name={hasRedFlags ? 'warning' : 'checkmark-circle'} 
                  size={20} 
                  color={hasRedFlags ? '#d32f2f' : '#2e7d32'}
                  style={{ marginRight: 8 }}
                />
                <Text style={[
                  styles.alertBannerText,
                  { color: hasRedFlags ? '#d32f2f' : '#2e7d32' }
                ]}>
                  {hasRedFlags 
                    ? '⚠️ Patient has red flags that require immediate medical attention!'
                    : '✅ No red flags detected.'}
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>
    );
  };

  const renderPastMedicalHistory = () => {
    const medicalHistoryItems = Object.entries(form.pastMedicalHistory)
      .filter(([key]) => key !== 'other')
      .map(([key]) => ({
        key,
        label: key.split(/(?=[A-Z])/).join(' ').replace(/(^\w|\s\w)/g, m => m.toUpperCase())
      }));

    return (
      <View style={styles.section}>
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('pastMedicalHistory')}
          activeOpacity={0.8}
        >
          <Text style={styles.sectionHeaderText}>IV. Past Medical History</Text>
          <Ionicons 
            name={activeSections.pastMedicalHistory ? 'chevron-up' : 'chevron-down'} 
            size={20} 
            color="#666" 
          />
        </TouchableOpacity>
        
        {activeSections.pastMedicalHistory && (
          <View style={styles.sectionContent}>
            <View style={styles.card}>
              {medicalHistoryItems.map((item, index) => (
                <View 
                  key={item.key}
                  style={[
                    index !== medicalHistoryItems.length - 1 && styles.toggleDivider
                  ]}
                >
                  {renderToggleSwitch(
                    item.label,
                    form.pastMedicalHistory[item.key],
                    () => toggleBooleanField('pastMedicalHistory', item.key)
                  )}
                </View>
              ))}
            </View>

            {form.pastMedicalHistory.other !== undefined && (
              <View style={[styles.formGroup, { marginTop: 16 }]}>
                <Text style={styles.label}>Other (please specify)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: '#fff' }]}
                  value={form.pastMedicalHistory.other}
                  onChangeText={(text) => handleNestedInputChange('pastMedicalHistory.other', text)}
                />
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderFamilyHistory = () => {
    const familyHistoryItems = Object.entries(form.familyHistory)
      .filter(([key]) => key !== 'other')
      .map(([key]) => ({
        key,
        label: key.split(/(?=[A-Z])/).join(' ')
          .replace('Tuberculosis', 'TB in last 5 years')
          .replace('PrematureCoronaryDisease', '1st degree relative with premature coronary disease')
          .replace(/(^\w|\s\w)/g, m => m.toUpperCase())
      }));

    return (
      <View style={styles.section}>
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('familyHistory')}
          activeOpacity={0.8}
        >
          <Text style={styles.sectionHeaderText}>V. Family History</Text>
          <Ionicons 
            name={activeSections.familyHistory ? 'chevron-up' : 'chevron-down'} 
            size={20} 
            color="#666" 
          />
        </TouchableOpacity>
        
        {activeSections.familyHistory && (
          <View style={styles.sectionContent}>
            <View style={styles.card}>
              {familyHistoryItems.map((item, index) => (
                <View 
                  key={item.key}
                  style={[
                    index !== familyHistoryItems.length - 1 && styles.toggleDivider
                  ]}
                >
                  {renderToggleSwitch(
                    item.label,
                    form.familyHistory[item.key],
                    () => toggleBooleanField('familyHistory', item.key)
                  )}
                </View>
              ))}
            </View>

            {form.familyHistory.other !== undefined && (
              <View style={[styles.formGroup, { marginTop: 16 }]}>
                <Text style={styles.label}>Other (please specify)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: '#fff' }]}
                  value={form.familyHistory.other}
                  onChangeText={(text) => handleNestedInputChange('familyHistory.other', text)}
                />
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderNcdRiskFactors = () => (
    <View style={styles.section}>
      <TouchableOpacity 
        style={styles.sectionHeader}
        onPress={() => toggleSection('ncdRiskFactors')}
        activeOpacity={0.8}
      >
        <Text style={styles.sectionHeaderText}>VI. NCDISK Factors</Text>
        <Ionicons 
          name={activeSections.ncdRiskFactors ? 'chevron-up' : 'chevron-down'} 
          size={20} 
          color="#666" 
        />
      </TouchableOpacity>
      
      {activeSections.ncdRiskFactors && (
        <View style={styles.sectionContent}>
          <Text style={styles.subsectionTitle}>Tobacco Use</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={form.ncdRiskFactors.tobaccoUse}
              onValueChange={(value) => handleNestedInputChange('ncdRiskFactors.tobaccoUse', value)}
              style={styles.picker}
            >
              <Picker.Item label="Never Used" value="never" />
              <Picker.Item label="Exposure to Second Hand Smoke" value="secondHand" />
              <Picker.Item label="Former Tobacco User" value="former" />
              <Picker.Item label="Current Tobacco User" value="current" />
            </Picker>
          </View>

          <Text style={styles.subsectionTitle}>Alcohol Intake</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={form.ncdRiskFactors.alcoholIntake}
              onValueChange={(value) => handleNestedInputChange('ncdRiskFactors.alcoholIntake', value)}
              style={styles.picker}
            >
              <Picker.Item label="Never Consumed" value="never" />
              <Picker.Item label="Yes, Drinks Alcohol" value="yes" />
              <Picker.Item label="Binge Drinking (5+ for men, 4+ for women)" value="bingeDrinking" />
            </Picker>
          </View>

          <View style={styles.card}>
            {renderToggleSwitch(
              'Does at least 2-5 hours/week of moderate-intensity physical activity?',
              form.ncdRiskFactors.physicalActivity,
              (value) => handleNestedInputChange('ncdRiskFactors.physicalActivity', value)
            )}
            
            <View style={styles.toggleDivider} />
            
            {renderToggleSwitch(
              'Eats high fat, high salt, high sugar foods weekly?',
              form.ncdRiskFactors.unhealthyDiet,
              (value) => handleNestedInputChange('ncdRiskFactors.unhealthyDiet', value)
            )}
          </View>

          <Text style={styles.subsectionTitle}>Measurements</Text>
          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>Weight (kg)</Text>
              <TextInput
                style={styles.input}
                value={form.ncdRiskFactors.weight}
                onChangeText={(text) => {
                  handleNestedInputChange('ncdRiskFactors.weight', text);
                  calculateBMI();
                }}
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>Height (cm)</Text>
              <TextInput
                style={styles.input}
                value={form.ncdRiskFactors.height}
                onChangeText={(text) => {
                  handleNestedInputChange('ncdRiskFactors.height', text);
                  calculateBMI();
                }}
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>BMI</Text>
            <TextInput
              style={[styles.input, styles.disabledInput]}
              value={form.ncdRiskFactors.bmi}
              editable={false}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Waist Circumference (cm)</Text>
            <TextInput
              style={styles.input}
              value={form.ncdRiskFactors.waistCircumference}
              onChangeText={(text) => handleNestedInputChange('ncdRiskFactors.waistCircumference', text)}
              keyboardType="numeric"
            />
          </View>

          <Text style={styles.subsectionTitle}>Blood Pressure</Text>
          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>Systolic</Text>
              <TextInput
                style={styles.input}
                value={form.ncdRiskFactors.bloodPressure.systolic}
                onChangeText={(text) => handleNestedInputChange('ncdRiskFactors.bloodPressure.systolic', text)}
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>Diastolic</Text>
              <TextInput
                style={styles.input}
                value={form.ncdRiskFactors.bloodPressure.diastolic}
                onChangeText={(text) => handleNestedInputChange('ncdRiskFactors.bloodPressure.diastolic', text)}
                keyboardType="numeric"
              />
            </View>
          </View>
        </View>
      )}
    </View>
  );

  const renderRiskScreening = () => (
    <View style={styles.section}>
      <TouchableOpacity 
        style={styles.sectionHeader}
        onPress={() => toggleSection('riskScreening')}
        activeOpacity={0.8}
      >
        <Text style={styles.sectionHeaderText}>VII. Risk Screening</Text>
        <Ionicons 
          name={activeSections.riskScreening ? 'chevron-up' : 'chevron-down'} 
          size={20} 
          color="#666" 
        />
      </TouchableOpacity>
      
      {activeSections.riskScreening && (
        <View style={styles.sectionContent}>
          <Text style={styles.subsectionTitle}>Hypertension/Diabetes/Hypercholesterolemia/Renal Diseases</Text>
          
          <Text style={styles.fieldLabel}>Blood Sugar</Text>
          <View style={styles.formGroup}>
            <Text style={styles.label}>FBS Result</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.bloodSugar.fbs}
              onChangeText={(text) => handleNestedInputChange('riskScreening.bloodSugar.fbs', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>RBS Result</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.bloodSugar.rbs}
              onChangeText={(text) => handleNestedInputChange('riskScreening.bloodSugar.rbs', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Date Taken</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('bloodSugarDate')}
            >
              <Text>{form.riskScreening.bloodSugar.dateTaken || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={[styles.card, { marginTop: 16 }]}>
            {renderToggleSwitch(
              'DM Clinical Symptoms Present (Polyphagia, Polydipsia, Polyuria)',
              form.riskScreening.bloodSugar.dmSymptoms,
              (value) => handleNestedInputChange('riskScreening.bloodSugar.dmSymptoms', value)
            )}
          </View>

          <Text style={styles.fieldLabel}>Lipid Profile</Text>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Total Cholesterol</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.lipidProfile.totalCholesterol}
              onChangeText={(text) => handleNestedInputChange('riskScreening.lipidProfile.totalCholesterol', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>HDL</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.lipidProfile.hdl}
              onChangeText={(text) => handleNestedInputChange('riskScreening.lipidProfile.hdl', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>LDL</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.lipidProfile.ldl}
              onChangeText={(text) => handleNestedInputChange('riskScreening.lipidProfile.ldl', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>VLDL</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.lipidProfile.vldl}
              onChangeText={(text) => handleNestedInputChange('riskScreening.lipidProfile.vldl', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Triglycerides</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.lipidProfile.triglycerides}
              onChangeText={(text) => handleNestedInputChange('riskScreening.lipidProfile.triglycerides', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Date Taken</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('lipidProfileDate')}
            >
              <Text>{form.riskScreening.lipidProfile.dateTaken || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <Text style={styles.fieldLabel}>Urinalysis/Urine Dipstick Test</Text>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Protein</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.urinalysis.protein.value}
              onChangeText={(text) => handleNestedInputChange('riskScreening.urinalysis.protein.value', text)}
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Protein Date Taken</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('proteinDate')}
            >
              <Text>{form.riskScreening.urinalysis.protein.dateTaken || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Ketones</Text>
            <TextInput
              style={styles.input}
              value={form.riskScreening.urinalysis.ketones.value}
              onChangeText={(text) => handleNestedInputChange('riskScreening.urinalysis.ketones.value', text)}
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Ketones Date Taken</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('ketonesDate')}
            >
              <Text>{form.riskScreening.urinalysis.ketones.dateTaken || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <Text style={styles.subsectionTitle}>Chronic Respiratory Disease (Asthma and COPD)</Text>
          <View style={styles.card}>
            {Object.entries(form.riskScreening.respiratorySymptoms).map(([key, value], index, array) => (
              <View key={key}>
                {renderToggleSwitch(
                  key.split(/(?=[A-Z])/).join(' ').replace(/(^\w|\s\w)/g, m => m.toUpperCase()),
                  value,
                  (val) => handleNestedInputChange(`riskScreening.respiratorySymptoms.${key}`, val)
                )}
                {index < array.length - 1 && <View style={styles.toggleDivider} />}
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );

  const renderManagement = () => (
    <View style={styles.section}>
      <TouchableOpacity 
        style={styles.sectionHeader}
        onPress={() => toggleSection('management')}
        activeOpacity={0.8}
      >
        <Text style={styles.sectionHeaderText}>VIII. Management</Text>
        <Ionicons 
          name={activeSections.management ? 'chevron-up' : 'chevron-down'} 
          size={20} 
          color="#666" 
        />
      </TouchableOpacity>
      
      {activeSections.management && (
        <View style={styles.sectionContent}>
          <View style={styles.card}>
            {renderToggleSwitch(
              'Lifestyle Modification',
              form.management.lifestyleModification,
              (value) => handleNestedInputChange('management.lifestyleModification', value)
            )}
          </View>

          <Text style={[styles.subsectionTitle, { marginTop: 16 }]}>Medications</Text>
          <View style={styles.card}>
            {renderToggleSwitch(
              'Anti-hypertensive',
              form.management.medications.antihypertensive,
              (value) => handleNestedInputChange('management.medications.antihypertensive', value)
            )}
            <View style={styles.toggleDivider} />
            {renderToggleSwitch(
              'Oral Hypoglycemic',
              form.management.medications.oralHypoglycemic,
              (value) => handleNestedInputChange('management.medications.oralHypoglycemic', value)
            )}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Date of Follow Up</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('followUpDate')}
            >
              <Text>{form.management.followUpDate || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Remarks</Text>
            <TextInput
              style={[styles.input, { height: 100 }]}
              value={form.management.remarks}
              onChangeText={(text) => handleNestedInputChange('management.remarks', text)}
              multiline
            />
          </View>
        </View>
      )}
    </View>
  );

  const renderDatePicker = () => {
    if (showDatePicker) {
      return (
        <DateTimePicker
          value={selectedDate || new Date()}
          mode="date"
          display="default"
          onChange={handleDateChange}
          minimumDate={dateField === 'followUpDate' ? new Date() : new Date(1900, 0, 1)}
        />
      );
    }
    return null;
  };

  return (
    <KeyboardAvoidingView 
      style={styles.keyboardAvoidingView}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      {/* Offline Status Banner */}
      {!isOnline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>⚠️ You are currently offline - Forms will be saved locally</Text>
        </View>
      )}

      {/* Pending Forms Banner */}
      {offlineFormsCount > 0 && (
        <View style={[
          styles.pendingFormsBanner,
          isOnline ? styles.pendingFormsOnline : styles.pendingFormsOffline
        ]}>
          <Text style={styles.pendingFormsText}>
            {offlineFormsCount} health assessment form{offlineFormsCount !== 1 ? 's' : ''} waiting to sync
          </Text>
          <TouchableOpacity 
            style={[
              styles.syncButton,
              (!isOnline || isSyncing) && styles.syncButtonDisabled
            ]}
            onPress={handleManualSync}
            disabled={!isOnline || isSyncing}
          >
            <Text style={styles.syncButtonText}>
              {isSyncing ? 'Syncing...' : 'Sync Now'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView 
        ref={scrollViewRef}
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >        
        {error ? (
          <View style={[styles.section, { backgroundColor: '#fff8f8', borderColor: '#ffebee' }]}>
            <Text style={[styles.errorText, { margin: 16 }]}>{error}</Text>
          </View>
        ) : null}
        
        {/* Render form sections */}
        {renderFacilityInfo()}
        {renderPatientInfo()}
        {renderRedFlags()}
        {renderPastMedicalHistory()}
        {renderFamilyHistory()}
        {renderNcdRiskFactors()}
        {renderRiskScreening()}
        {renderManagement()}

        {/* Submit Button */}
        <TouchableOpacity 
          style={[
            styles.button, 
            !isOnline && styles.offlineButton,
            isSubmitting && styles.buttonDisabled
          ]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          activeOpacity={0.8}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>
              {!isOnline ? 'Save Offline' : 'Submit Form'}
            </Text>
          )}
        </TouchableOpacity>
        
        {error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Date Picker */}
      {renderDatePicker()}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  // Modal styles
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalView: {
    margin: 20,
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 25,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    width: '80%',
  },
  modalTitle: {
    marginBottom: 15,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2e7d32',
  },
  modalText: {
    marginBottom: 20,
    textAlign: 'center',
    fontSize: 16,
  },
  buttonClose: {
    backgroundColor: '#2e7d32',
    padding: 10,
    borderRadius: 5,
    width: '100%',
  },
  textStyle: {
    color: 'white',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  container: {
    padding: 16,
    backgroundColor: '#f8f9fa',
    flex: 1,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    textAlign: 'center',
    color: '#2c3e50',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  sectionHeader: {
    backgroundColor: '#e9ecef',
    padding: 15,
    borderRadius: 8,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#dee2e6',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#495057',
  },
  sectionContent: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    marginBottom: 8,
    color: '#495057',
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ced4da',
    borderRadius: 6,
    padding: 12,
    fontSize: 15,
    backgroundColor: '#fff',
    color: '#212529',
  },
  disabledInput: {
    backgroundColor: '#f8f9fa',
    color: '#6c757d',
  },
  dateInput: {
    borderWidth: 1,
    borderColor: '#ced4da',
    borderRadius: 6,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ced4da',
    borderRadius: 6,
    marginBottom: 16,
    overflow: 'hidden',
  },
  picker: {
    backgroundColor: '#fff',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 0,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  toggleCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 0,
    overflow: 'hidden',
  },
  toggleCardActive: {
    backgroundColor: '#f9f9f9',
  },
  toggleDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 15,
    padding: 2,
  },
  toggleContainerActive: {
    backgroundColor: '#e8f5e9',
  },
  toggleText: {
    paddingHorizontal: 8,
    color: '#666',
    fontSize: 14,
  },
  toggleTextActive: {
    color: '#4CAF50',
    fontWeight: '500',
  },
  activeToggleLabel: {
    color: '#333',
    fontWeight: '500',
  },
  toggleLabel: {
    flex: 1,
    fontSize: 15,
    color: '#666',
    marginRight: 12,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 0,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginTop: 8,
    borderRadius: 4,
  },
  alertBannerDanger: {
    backgroundColor: '#ffebee',
  },
  alertBannerSuccess: {
    backgroundColor: '#e8f5e9',
  },
  alertBannerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#343a40',
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
    marginTop: 20,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  noteText: {
    fontSize: 12,
    color: '#e74c3c',
    marginTop: 4,
  },
  radioGroupContainer: {
    marginBottom: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  radioContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 0,
    padding: 8,
    borderRadius: 6,
  },
  radioCard: {
    backgroundColor: '#fff',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  radioButton: {
    marginRight: 8,
  },
  radioOuter: {
    height: 22,
    width: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
  },
  radioOuterSelected: {
    borderColor: '#4CAF50',
    backgroundColor: '#e8f5e9',
  },
  radioOuterEnhanced: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  radioInner: {
    height: 12,
    width: 12,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
  },
  radioLabel: {
    fontSize: 15,
    color: '#666',
    marginLeft: 4,
  },
  radioLabelSelected: {
    color: '#2e7d32',
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    marginHorizontal: -8,
  },
  col: {
    flex: 1,
    marginHorizontal: 8,
  },
  button: {
    backgroundColor: '#0084ffff',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 40,
    elevation: 2,
  },
  offlineButton: {
    backgroundColor: '#ff9800',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDisabled: {
    backgroundColor: '#cccccc',
  },
  errorContainer: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#ffebee',
    borderRadius: 5,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  errorText: {
    color: '#f44336',
    fontWeight: '500',
    fontSize: 14,
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2c3e50',
    marginTop: 16,
    marginBottom: 8,
  },
  inputWrapper: {
    position: 'relative',
  },
  
  // Offline functionality styles
  offlineBanner: {
    backgroundColor: '#ff9800',
    padding: 12,
    alignItems: 'center',
  },
  offlineText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
  pendingFormsBanner: {
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pendingFormsOnline: {
    backgroundColor: '#2196f3',
  },
  pendingFormsOffline: {
    backgroundColor: '#ff9800',
  },
  pendingFormsText: {
    color: 'white',
    fontWeight: '500',
    fontSize: 14,
  },
  syncButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  syncButtonDisabled: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  syncButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
});

export default HealthAssessmentForm;