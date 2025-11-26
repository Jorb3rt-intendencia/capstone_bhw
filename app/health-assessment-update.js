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
  ActivityIndicator
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { updateHealthAssessmentRecord, getHealthAssessmentRecord } from '../services/healthAssessmentService';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';

const HealthAssessmentUpdate = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const scrollViewRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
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

  // Form state - initialized with empty values that will be populated from API
  const [form, setForm] = useState({
    health_facility: 'Barangay Health Center',
    assessment_date: new Date().toISOString().split('T')[0],
    last_name: '',
    first_name: '',
    middle_name: '',
    age: '',
    sex: '',
    birth_date: '',
    philhealth_no: '',
    civil_status: '',
    religion: '',
    contact_no: '',
    patient_email: '',
    purok: '',
    street: '',
    barangay: 'San Francisco',
    other_barangay: '',
    city: 'Panabo',
    province: 'Davao del Norte',
    pwd_id_no: '',
    employment_status: '',
    is_ip: 'No',
    ethnicity: '',
    red_flags: {},
    past_medical_history: {},
    family_history: {},
    tobacco_use: 'never',
    alcohol_intake: 'never',
    physical_activity: false,
    unhealthy_diet: false,
    weight: '',
    height: '',
    bmi: '',
    waist_circumference: '',
    blood_pressure_systolic: '',
    blood_pressure_diastolic: '',
    fbs: '',
    rbs: '',
    blood_sugar_date_taken: '',
    dm_symptoms: false,
    total_cholesterol: '',
    hdl: '',
    ldl: '',
    vldl: '',
    triglycerides: '',
    lipid_profile_date_taken: '',
    urinalysis_protein: '',
    urinalysis_protein_date: '',
    urinalysis_ketones: '',
    urinalysis_ketones_date: '',
    respiratory_breathlessness: false,
    respiratory_chronic_cough: false,
    respiratory_sputum: false,
    respiratory_chest_tightness: false,
    respiratory_wheezing: false,
    lifestyle_modification: false,
    medication_antihypertensive: false,
    medication_oral_hypoglycemic: false,
    follow_up_date: '',
    remarks: '',
    status: 'completed'
  });

  // Fetch the existing record data
  useEffect(() => {
    const fetchAssessment = async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
          throw new Error('Authentication required');
        }

        const assessment = await getHealthAssessmentRecord(id);
        
        if (assessment) {
          // Helper function to safely parse JSON strings
          const safeParse = (str, fallback = {}) => {
            try {
              return typeof str === 'string' ? JSON.parse(str) : (str || fallback);
            } catch (e) {
              console.error('Error parsing JSON:', e);
              return fallback;
            }
          };
          
          // Transform the API response to match our form structure
          const formattedData = {
            ...form,
            health_facility: assessment.health_facility || 'Barangay Health Center',
            assessment_date: assessment.assessment_date || new Date().toISOString().split('T')[0],
            last_name: assessment.last_name || '',
            first_name: assessment.first_name || '',
            middle_name: assessment.middle_name || '',
            age: assessment.age?.toString() || '',
            sex: assessment.sex || '',
            birth_date: assessment.birth_date || '',
            civil_status: assessment.civil_status || '',
            contact_no: assessment.contact_no || '',
            patient_email: assessment.patient_email || '',
            philhealth_no: assessment.philhealth_no || '',
            pwd_id_no: assessment.pwd_id_no || '',
            employment_status: assessment.employment_status || '',
            is_ip: assessment.is_ip || 'No',
            ethnicity: assessment.ethnicity || '',
            religion: assessment.religion || '',
            purok: assessment.purok || '',
            street: assessment.street || '',
            barangay: assessment.barangay || 'San Francisco',
            other_barangay: assessment.other_barangay || '',
            city: assessment.city || 'Panabo',
            province: assessment.province || 'Davao del Norte',
            red_flags: safeParse(assessment.red_flags, {}),
            past_medical_history: safeParse(assessment.past_medical_history, {}),
            family_history: safeParse(assessment.family_history, {}),
            tobacco_use: assessment.tobacco_use || 'never',
            alcohol_intake: assessment.alcohol_intake || 'never',
            physical_activity: assessment.physical_activity || false,
            unhealthy_diet: assessment.unhealthy_diet || false,
            weight: assessment.weight?.toString() || '',
            height: assessment.height?.toString() || '',
            bmi: assessment.bmi?.toString() || '',
            waist_circumference: assessment.waist_circumference?.toString() || '',
            blood_pressure_systolic: assessment.blood_pressure_systolic?.toString() || '',
            blood_pressure_diastolic: assessment.blood_pressure_diastolic?.toString() || '',
            fbs: assessment.fbs?.toString() || '',
            rbs: assessment.rbs?.toString() || '',
            blood_sugar_date_taken: assessment.blood_sugar_date_taken || '',
            dm_symptoms: assessment.dm_symptoms || false,
            total_cholesterol: assessment.total_cholesterol?.toString() || '',
            hdl: assessment.hdl?.toString() || '',
            ldl: assessment.ldl?.toString() || '',
            vldl: assessment.vldl?.toString() || '',
            triglycerides: assessment.triglycerides?.toString() || '',
            lipid_profile_date_taken: assessment.lipid_profile_date_taken || '',
            urinalysis_protein: assessment.urinalysis_protein || '',
            urinalysis_protein_date: assessment.urinalysis_protein_date || '',
            urinalysis_ketones: assessment.urinalysis_ketones || '',
            urinalysis_ketones_date: assessment.urinalysis_ketones_date || '',
            respiratory_breathlessness: assessment.respiratory_breathlessness || false,
            respiratory_chronic_cough: assessment.respiratory_chronic_cough || false,
            respiratory_sputum: assessment.respiratory_sputum || false,
            respiratory_chest_tightness: assessment.respiratory_chest_tightness || false,
            respiratory_wheezing: assessment.respiratory_wheezing || false,
            lifestyle_modification: assessment.lifestyle_modification || false,
            medication_antihypertensive: assessment.medication_antihypertensive || false,
            medication_oral_hypoglycemic: assessment.medication_oral_hypoglycemic || false,
            follow_up_date: assessment.follow_up_date || '',
            remarks: assessment.remarks || '',
            status: assessment.status || 'completed'
          };
          
          setForm(formattedData);
        }
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching assessment:', error);
        setError(error.message || 'Failed to load assessment data');
        setIsLoading(false);
      }
    };

    fetchAssessment();
  }, [id]);

  // Toggle section visibility
  const toggleSection = (section) => {
    setActiveSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // Handle form input changes
  const handleInputChange = (field, value) => {
    setForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Handle nested input changes for JSON fields
  const handleNestedInputChange = (section, field, value) => {
    setForm(prev => {
      // Create a deep copy of the section to avoid reference issues
      const sectionCopy = prev[section] ? { ...prev[section] } : {};
      
      // Update the specific field
      sectionCopy[field] = value;
      
      // Return the new state with the updated section
      return {
        ...prev,
        [section]: sectionCopy
      };
    });
  };

  // Show date picker
  const showDatepicker = (field) => {
    setDateField(field);
    
    // Set initial date based on field type
    let initialDate = new Date();
    if (field === 'follow_up_date' && form.follow_up_date) {
      initialDate = new Date(form.follow_up_date);
    } else if (field === 'birth_date' && form.birth_date) {
      initialDate = new Date(form.birth_date);
    } else if (field === 'assessment_date' && form.assessment_date) {
      initialDate = new Date(form.assessment_date);
    } else if (field === 'blood_sugar_date_taken' && form.blood_sugar_date_taken) {
      initialDate = new Date(form.blood_sugar_date_taken);
    } else if (field === 'lipid_profile_date_taken' && form.lipid_profile_date_taken) {
      initialDate = new Date(form.lipid_profile_date_taken);
    } else if (field === 'urinalysis_protein_date' && form.urinalysis_protein_date) {
      initialDate = new Date(form.urinalysis_protein_date);
    } else if (field === 'urinalysis_ketones_date' && form.urinalysis_ketones_date) {
      initialDate = new Date(form.urinalysis_ketones_date);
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
        handleInputChange(dateField, formattedDate);
        
        // Calculate age if birth date is changed
        if (dateField === 'birth_date') {
          const today = new Date();
          const birthDate = new Date(selectedDate);
          let age = today.getFullYear() - birthDate.getFullYear();
          const monthDiff = today.getMonth() - birthDate.getMonth();
          
          if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
          }
          
          handleInputChange('age', age.toString());
        }
      }
    }
  };

  // Calculate BMI
  const calculateBMI = () => {
    if (form.weight && form.height) {
      const heightInMeters = parseFloat(form.height) / 100;
      const bmiValue = (parseFloat(form.weight) / (heightInMeters * heightInMeters)).toFixed(1);
      handleInputChange('bmi', bmiValue);
    }
  };

  // Handle form submission for update
  const handleSubmit = async () => {
    try {
      setError('');
      setIsSubmitting(true);
      
      // Basic form validation
      if (!form.first_name || !form.last_name || !form.birth_date) {
        throw new Error('Please fill in all required fields');
      }

      const token = await AsyncStorage.getItem('token');
      if (!token) {
        throw new Error('No authentication token found');
      }

      // Check for red flags
      const redFlags = form.red_flags || {};
      const hasRedFlags = Object.values(redFlags).some(flag => flag === true);
      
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
                  await submitUpdate();
                } catch (err) {
                  console.error('Update error:', err);
                  setError(err.message || 'Failed to update health assessment. Please try again.');
                  Alert.alert('Error', err.message || 'Failed to update health assessment. Please try again.');
                }
              }
            }
          ]
        );
        return;
      }
      
      // If no red flags, proceed with update
      await submitUpdate();
      
    } catch (error) {
      console.error('Error in form submission:', error);
      const errorMessage = error.message || 'An unexpected error occurred. Please try again.';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit the update to the API
  const submitUpdate = async () => {
    try {
      setIsSubmitting(true);
      
      // Get user info from storage
      const userJson = await AsyncStorage.getItem('user');
      if (!userJson) {
        throw new Error('User not authenticated');
      }
      
      const user = JSON.parse(userJson);
      
      // Prepare the data for update
      const updateData = {
        // Patient Information
        health_facility: form.health_facility || 'Barangay Health Center',
        assessment_date: form.assessment_date || new Date().toISOString().split('T')[0],
        first_name: form.first_name || '',
        last_name: form.last_name || '',
        middle_name: form.middle_name || '',
        age: form.age || '',
        sex: form.sex || '',
        birth_date: form.birth_date || '',
        philhealth_no: form.philhealth_no || '',
        civil_status: form.civil_status || '',
        religion: form.religion || '',
        contact_no: form.contact_no || '',
        patient_email: form.patient_email || '',
        purok: form.purok || '',
        street: form.street || '',
        barangay: form.barangay || 'San Francisco',
        other_barangay: form.other_barangay || '',
        city: form.city || 'Panabo',
        province: form.province || 'Davao del Norte',
        pwd_id_no: form.pwd_id_no || '',
        employment_status: form.employment_status || '',
        is_ip: form.is_ip || 'No',
        ethnicity: form.ethnicity || '',
        
        // NCD Risk Factors
        tobacco_use: form.tobacco_use || 'never',
        alcohol_intake: form.alcohol_intake || 'never',
        physical_activity: form.physical_activity || false,
        unhealthy_diet: form.unhealthy_diet || false,
        weight: form.weight || '',
        height: form.height || '',
        bmi: form.bmi || '',
        waist_circumference: form.waist_circumference || '',
        blood_pressure_systolic: form.blood_pressure_systolic || '',
        blood_pressure_diastolic: form.blood_pressure_diastolic || '',
        
        // Risk Screening
        fbs: form.fbs || '',
        rbs: form.rbs || '',
        blood_sugar_date_taken: form.blood_sugar_date_taken || '',
        dm_symptoms: form.dm_symptoms || false,
        total_cholesterol: form.total_cholesterol || '',
        hdl: form.hdl || '',
        ldl: form.ldl || '',
        vldl: form.vldl || '',
        triglycerides: form.triglycerides || '',
        lipid_profile_date_taken: form.lipid_profile_date_taken || '',
        urinalysis_protein: form.urinalysis_protein || '',
        urinalysis_protein_date: form.urinalysis_protein_date || '',
        urinalysis_ketones: form.urinalysis_ketones || '',
        urinalysis_ketones_date: form.urinalysis_ketones_date || '',
        respiratory_breathlessness: form.respiratory_breathlessness || false,
        respiratory_chronic_cough: form.respiratory_chronic_cough || false,
        respiratory_sputum: form.respiratory_sputum || false,
        respiratory_chest_tightness: form.respiratory_chest_tightness || false,
        respiratory_wheezing: form.respiratory_wheezing || false,
        
        // Management
        lifestyle_modification: form.lifestyle_modification || false,
        medication_antihypertensive: form.medication_antihypertensive || false,
        medication_oral_hypoglycemic: form.medication_oral_hypoglycemic || false,
        follow_up_date: form.follow_up_date || '',
        remarks: form.remarks || '',
        
        // JSON fields - ensure they are objects (will be stringified by the service)
        red_flags: form.red_flags || {},
        past_medical_history: form.past_medical_history || {},
        family_history: form.family_history || {},
        
        // System fields
        status: 'completed'
      };
      
      console.log('Updating health assessment with data:', updateData);
      
      // Submit the form data
      const result = await updateHealthAssessmentRecord(id, updateData);
      
      console.log('Health assessment updated successfully:', result);
      setSuccess(true);
      setError('');
      
      Alert.alert(
        'Success',
        'Health assessment updated successfully!',
        [
          {
            text: 'OK',
            onPress: () => {
              // Navigate back to the previous screen
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/health-assessments');
              }
            }
          }
        ]
      );
      
    } catch (error) {
      console.error('Error in submitUpdate:', error);
      
      let errorMessage = 'Failed to update health assessment. Please try again.';
      
      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error('Response data:', error.response.data);
        console.error('Response status:', error.response.status);
        console.error('Response headers:', error.response.headers);
        
        if (error.response.status === 401) {
          // Unauthorized - token expired or invalid
          await AsyncStorage.multiRemove(['token', 'user']);
          router.replace('/login');
          return;
        }
        
        errorMessage = error.response.data?.message || errorMessage;
      } else if (error.request) {
        // The request was made but no response was received
        console.error('No response received:', error.request);
        errorMessage = 'No response from server. Please check your internet connection.';
      } else {
        // Something happened in setting up the request
        console.error('Error setting up request:', error.message);
        errorMessage = error.message || errorMessage;
      }
      
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Form validation
  const validateForm = useCallback(() => {
    const requiredFields = [
      { field: 'first_name', label: 'First Name' },
      { field: 'last_name', label: 'Last Name' },
      { field: 'sex', label: 'Sex' },
      { field: 'birth_date', label: 'Birth Date' },
      { field: 'contact_no', label: 'Contact Number' },
      { field: 'barangay', label: 'Barangay' },
      { field: 'city', label: 'City' },
      { field: 'province', label: 'Province' },
    ];

    for (const { field, label } of requiredFields) {
      if (!form[field]) {
        Alert.alert('Validation Error', `${label} is required`);
        return false;
      }
    }
    return true;
  }, [form]);

  // Render form group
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

  // Render input field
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

  // Render date input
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

  // Render select dropdown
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

  // Render toggle switch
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

  // Render radio group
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

  // Render facility info section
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
            form.health_facility,
            (text) => handleInputChange('health_facility', text),
            { required: true }
          )}
          
          {renderDateInput(
            'Date of Assessment',
            form.assessment_date,
            () => showDatepicker('assessment_date'),
            { required: true }
          )}
        </View>
      )}
    </View>
  );

  // Render patient info section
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
                  form.last_name,
                  (text) => handleInputChange('last_name', text),
                  { required: true, containerStyle: { flex: 1 } }
                )}
              </View>
              <View style={styles.col}>
                {renderInput(
                  'First Name',
                  form.first_name,
                  (text) => handleInputChange('first_name', text),
                  { required: true, containerStyle: { flex: 1 } }
                )}
              </View>
              <View style={styles.col}>
                {renderInput(
                  'Middle Name',
                  form.middle_name,
                  (text) => handleInputChange('middle_name', text),
                  { containerStyle: { flex: 1 } }
                )}
              </View>
            </View>

            <Text style={styles.subsectionTitle}>Personal Information</Text>
            <View style={styles.row}>
              <View style={[styles.col, { flex: 2 }]}>
                {renderDateInput(
                  'Birth Date',
                  form.birth_date,
                  () => showDatepicker('birth_date'),
                  { required: true }
                )}
              </View>
              <View style={[styles.col, { flex: 1 }]}>
                {renderInput(
                  'Age',
                  form.age,
                  (text) => handleInputChange('age', text),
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
              form.sex,
              (value) => handleInputChange('sex', value),
              { required: true, direction: 'row' }
            )}

            {renderInput(
              'PhilHealth Number',
              form.philhealth_no,
              (text) => handleInputChange('philhealth_no', text),
              { 
                keyboardType: 'number-pad',
                placeholder: '12-digit number',
                maxLength: 12
              }
            )}

            {renderSelect(
              'Civil Status',
              form.civil_status,
              (value) => handleInputChange('civil_status', value),
              civilStatusOptions,
              { required: true }
            )}

            {renderInput(
              'Religion',
              form.religion,
              (text) => handleInputChange('religion', text)
            )}

            {renderInput(
              'Contact Number',
              form.contact_no,
              (text) => handleInputChange('contact_no', text),
              { 
                keyboardType: 'phone-pad',
                required: true,
                maxLength: 11
              }
            )}

            {renderInput(
              'Email Address',
              form.patient_email,
              (text) => handleInputChange('patient_email', text),
              { 
                keyboardType: 'email-address',
                autoCapitalize: 'none',
                autoCorrect: false
              }
            )}

            <Text style={styles.subsectionTitle}>Address</Text>
            <View style={styles.row}>
              <View style={styles.col}>
                {renderInput(
                  'Purok',
                  form.purok,
                  (text) => handleInputChange('purok', text)
                )}
              </View>
              <View style={styles.col}>
                {renderInput(
                  'Street',
                  form.street,
                  (text) => handleInputChange('street', text)
                )}
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.col, { flex: 1 }]}>
                {renderSelect(
                  'Barangay',
                  form.barangay,
                  (value) => {
                    handleInputChange('barangay', value);
                    if (value !== 'Other') {
                      handleInputChange('other_barangay', '');
                    }
                  },
                  [
                    { label: 'San Francisco', value: 'San Francisco' },
                    { label: 'Other', value: 'Other' }
                  ],
                  { required: true, placeholder: 'Select Barangay' }
                )}
                {form.barangay === 'Other' && (
                  <View style={{ marginTop: 8 }}>
                    {renderInput(
                      'Specify Barangay',
                      form.other_barangay || '',
                      (text) => handleInputChange('other_barangay', text),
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
                  form.city,
                  (value) => handleInputChange('city', value),
                  [
                    { label: 'Panabo', value: 'Panabo' }
                  ],
                  { required: true, placeholder: 'Select City' }
                )}
              </View>
              <View style={[styles.col, { flex: 1 }]}>
                {renderSelect(
                  'Province',
                  form.province,
                  (value) => handleInputChange('province', value),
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
              form.pwd_id_no,
              (text) => handleInputChange('pwd_id_no', text)
            )}

            {renderSelect(
              'Employment Status',
              form.employment_status,
              (value) => handleInputChange('employment_status', value),
              employmentOptions
            )}

            {renderRadioGroup(
              'Are you an Indigenous People (IP)?',
              ipOptions,
              form.is_ip,
              (value) => handleInputChange('is_ip', value),
              { required: true, direction: 'row' }
            )}

            {form.is_ip === 'Yes' && (
              <View style={{ marginBottom: 16 }}>
                {renderInput(
                  'Ethnicity',
                  form.ethnicity,
                  (text) => handleInputChange('ethnicity', text),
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

  // Render red flags section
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

    const hasRedFlags = Object.values(form.red_flags || {}).some(v => v);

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
                If yes to any of the following, refer immediately to a physician for further assessment.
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
                  <Text style={[styles.toggleLabel, form.red_flags[item.key] && styles.activeToggleLabel]}>
                    {item.label}
                  </Text>
                  <View style={[styles.toggleContainer, form.red_flags[item.key] && styles.toggleContainerActive]}>
                    <Text style={[styles.toggleText, !form.red_flags[item.key] && styles.toggleTextActive]}>
                      No
                    </Text>
                    <Switch
                      value={form.red_flags[item.key] || false}
                      onValueChange={() => handleNestedInputChange('red_flags', item.key, !form.red_flags[item.key])}
                      trackColor={{ false: '#e0e0e0', true: '#a5d6a7' }}
                      thumbColor={form.red_flags[item.key] ? '#4CAF50' : '#f5f5f5'}
                      ios_backgroundColor="#e0e0e0"
                    />
                    <Text style={[styles.toggleText, form.red_flags[item.key] && styles.toggleTextActive]}>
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

  // Render past medical history section
  const renderPastMedicalHistory = () => {
    const medicalHistoryItems = [
      { key: 'hypertension', label: 'Hypertension' },
      { key: 'heartDisease', label: 'Heart Disease' },
      { key: 'diabetes', label: 'Diabetes' },
      { key: 'cancer', label: 'Cancer' },
      { key: 'copd', label: 'COPD' },
      { key: 'asthma', label: 'Asthma' },
      { key: 'allergies', label: 'Allergies' },
      { key: 'mentalDisorder', label: 'Mental Disorder' },
      { key: 'visionProblem', label: 'Vision Problem' },
      { key: 'surgicalHistory', label: 'Surgical History' },
      { key: 'thyroidDisorder', label: 'Thyroid Disorder' },
      { key: 'kidneyDisorder', label: 'Kidney Disorder' }
    ];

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
                    form.past_medical_history[item.key] || false,
                    (value) => handleNestedInputChange('past_medical_history', item.key, value)
                  )}
                </View>
              ))}
            </View>

            {renderInput(
              'Other (please specify)',
              form.past_medical_history.other || '',
              (text) => handleNestedInputChange('past_medical_history', 'other', text),
              { containerStyle: { marginTop: 16 } }
            )}
          </View>
        )}
      </View>
    );
  };

  // Render family history section
  const renderFamilyHistory = () => {
    const familyHistoryItems = [
      { key: 'hypertension', label: 'Hypertension' },
      { key: 'stroke', label: 'Stroke' },
      { key: 'heartDisease', label: 'Heart Disease' },
      { key: 'diabetesMellitus', label: 'Diabetes Mellitus' },
      { key: 'asthma', label: 'Asthma' },
      { key: 'cancer', label: 'Cancer' },
      { key: 'kidneyDisease', label: 'Kidney Disease' },
      { key: 'prematureCoronaryDisease', label: '1st degree relative with premature coronary disease' },
      { key: 'tuberculosis', label: 'TB in last 5 years' },
      { key: 'mentalDisorder', label: 'Mental Disorder' },
      { key: 'copd', label: 'COPD' }
    ];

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
                    form.family_history[item.key] || false,
                    (value) => handleNestedInputChange('family_history', item.key, value)
                  )}
                </View>
              ))}
            </View>

            {renderInput(
              'Other (please specify)',
              form.family_history.other || '',
              (text) => handleNestedInputChange('family_history', 'other', text),
              { containerStyle: { marginTop: 16 } }
            )}
          </View>
        )}
      </View>
    );
  };

  // Render NCD risk factors section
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
              selectedValue={form.tobacco_use}
              onValueChange={(value) => handleInputChange('tobacco_use', value)}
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
              selectedValue={form.alcohol_intake}
              onValueChange={(value) => handleInputChange('alcohol_intake', value)}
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
              form.physical_activity,
              (value) => handleInputChange('physical_activity', value)
            )}
            
            <View style={styles.toggleDivider} />
            
            {renderToggleSwitch(
              'Eats high fat, high salt, high sugar foods weekly?',
              form.unhealthy_diet,
              (value) => handleInputChange('unhealthy_diet', value)
            )}
          </View>

          <Text style={styles.subsectionTitle}>Measurements</Text>
          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>Weight (kg)</Text>
              <TextInput
                style={styles.input}
                value={form.weight}
                onChangeText={(text) => {
                  handleInputChange('weight', text);
                  calculateBMI();
                }}
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>Height (cm)</Text>
              <TextInput
                style={styles.input}
                value={form.height}
                onChangeText={(text) => {
                  handleInputChange('height', text);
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
              value={form.bmi}
              editable={false}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Waist Circumference (cm)</Text>
            <TextInput
              style={styles.input}
              value={form.waist_circumference}
              onChangeText={(text) => handleInputChange('waist_circumference', text)}
              keyboardType="numeric"
            />
          </View>

          <Text style={styles.subsectionTitle}>Blood Pressure</Text>
          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>Systolic</Text>
              <TextInput
                style={styles.input}
                value={form.blood_pressure_systolic}
                onChangeText={(text) => handleInputChange('blood_pressure_systolic', text)}
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>Diastolic</Text>
              <TextInput
                style={styles.input}
                value={form.blood_pressure_diastolic}
                onChangeText={(text) => handleInputChange('blood_pressure_diastolic', text)}
                keyboardType="numeric"
              />
            </View>
          </View>
        </View>
      )}
    </View>
  );

  // Render risk screening section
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
              value={form.fbs}
              onChangeText={(text) => handleInputChange('fbs', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>RBS Result</Text>
            <TextInput
              style={styles.input}
              value={form.rbs}
              onChangeText={(text) => handleInputChange('rbs', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Date Taken</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('blood_sugar_date_taken')}
            >
              <Text>{form.blood_sugar_date_taken || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={[styles.card, { marginTop: 16 }]}>
            {renderToggleSwitch(
              'DM Clinical Symptoms Present (Polyphagia, Polydipsia, Polyuria)',
              form.dm_symptoms,
              (value) => handleInputChange('dm_symptoms', value)
            )}
          </View>

          <Text style={styles.fieldLabel}>Lipid Profile</Text>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Total Cholesterol</Text>
            <TextInput
              style={styles.input}
              value={form.total_cholesterol}
              onChangeText={(text) => handleInputChange('total_cholesterol', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>HDL</Text>
            <TextInput
              style={styles.input}
              value={form.hdl}
              onChangeText={(text) => handleInputChange('hdl', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>LDL</Text>
            <TextInput
              style={styles.input}
              value={form.ldl}
              onChangeText={(text) => handleInputChange('ldl', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>VLDL</Text>
            <TextInput
              style={styles.input}
              value={form.vldl}
              onChangeText={(text) => handleInputChange('vldl', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Triglycerides</Text>
            <TextInput
              style={styles.input}
              value={form.triglycerides}
              onChangeText={(text) => handleInputChange('triglycerides', text)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Date Taken</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('lipid_profile_date_taken')}
            >
              <Text>{form.lipid_profile_date_taken || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <Text style={styles.fieldLabel}>Urinalysis/Urine Dipstick Test</Text>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Protein</Text>
            <TextInput
              style={styles.input}
              value={form.urinalysis_protein}
              onChangeText={(text) => handleInputChange('urinalysis_protein', text)}
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Protein Date Taken</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('urinalysis_protein_date')}
            >
              <Text>{form.urinalysis_protein_date || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Ketones</Text>
            <TextInput
              style={styles.input}
              value={form.urinalysis_ketones}
              onChangeText={(text) => handleInputChange('urinalysis_ketones', text)}
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Ketones Date Taken</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('urinalysis_ketones_date')}
            >
              <Text>{form.urinalysis_ketones_date || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <Text style={styles.subsectionTitle}>Chronic Respiratory Disease (Asthma and COPD)</Text>
          <View style={styles.card}>
            {renderToggleSwitch(
              'Breathlessness',
              form.respiratory_breathlessness,
              (value) => handleInputChange('respiratory_breathlessness', value)
            )}
            <View style={styles.toggleDivider} />
            {renderToggleSwitch(
              'Chronic Cough',
              form.respiratory_chronic_cough,
              (value) => handleInputChange('respiratory_chronic_cough', value)
            )}
            <View style={styles.toggleDivider} />
            {renderToggleSwitch(
              'Sputum',
              form.respiratory_sputum,
              (value) => handleInputChange('respiratory_sputum', value)
            )}
            <View style={styles.toggleDivider} />
            {renderToggleSwitch(
              'Chest Tightness',
              form.respiratory_chest_tightness,
              (value) => handleInputChange('respiratory_chest_tightness', value)
            )}
            <View style={styles.toggleDivider} />
            {renderToggleSwitch(
              'Wheezing',
              form.respiratory_wheezing,
              (value) => handleInputChange('respiratory_wheezing', value)
            )}
          </View>
        </View>
      )}
    </View>
  );

  // Render management section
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
              form.lifestyle_modification,
              (value) => handleInputChange('lifestyle_modification', value)
            )}
          </View>

          <Text style={[styles.subsectionTitle, { marginTop: 16 }]}>Medications</Text>
          <View style={styles.card}>
            {renderToggleSwitch(
              'Anti-hypertensive',
              form.medication_antihypertensive,
              (value) => handleInputChange('medication_antihypertensive', value)
            )}
            <View style={styles.toggleDivider} />
            {renderToggleSwitch(
              'Oral Hypoglycemic',
              form.medication_oral_hypoglycemic,
              (value) => handleInputChange('medication_oral_hypoglycemic', value)
            )}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Date of Follow Up</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => showDatepicker('follow_up_date')}
            >
              <Text>{form.follow_up_date || 'Select date'}</Text>
              <Ionicons name="calendar" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Remarks</Text>
            <TextInput
              style={[styles.input, { height: 100 }]}
              value={form.remarks}
              onChangeText={(text) => handleInputChange('remarks', text)}
              multiline
            />
          </View>
        </View>
      )}
    </View>
  );

  // Render date picker
  const renderDatePicker = () => {
    if (showDatePicker) {
      return (
        <DateTimePicker
          value={selectedDate || new Date()}
          mode="date"
          display="default"
          onChange={handleDateChange}
          minimumDate={dateField === 'follow_up_date' ? new Date() : new Date(1900, 0, 1)}
        />
      );
    }
    return null;
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading health assessment data...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.keyboardAvoidingView}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <ScrollView 
        ref={scrollViewRef}
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.header}>Update Health Assessment</Text>
        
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
          style={[styles.button, isSubmitting && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          activeOpacity={0.8}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Update Assessment</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Date Picker */}
      {renderDatePicker()}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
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
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 40,
    elevation: 2,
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#495057',
  },
});

export default HealthAssessmentUpdate;