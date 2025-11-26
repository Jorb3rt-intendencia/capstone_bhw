import React, { useState, useRef, useEffect } from 'react';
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
  Modal,
  Pressable,
  AppState
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import { createImmunizationRecord, manualSync, offlineService } from '../services/immunizationService';
import { findFamilyPlanningRecordsByPatientEmail } from '../services/familyPlanningService';
import NetInfo from '@react-native-community/netinfo';

// Helper function to calculate age in months and days
const calculateAge = (birthDate) => {
  if (!birthDate) return { months: 0, days: 0 };
  
  const birth = new Date(birthDate);
  const today = new Date();
  
  // Calculate the difference in years and months
  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  let days = today.getDate() - birth.getDate();
  
  // Adjust for negative days (e.g., if today is the 5th and birthdate is the 10th)
  if (days < 0) {
    // Get the last day of the previous month
    const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    days += lastDayOfMonth;
    months--;
  }
  
  // Adjust for negative months
  if (months < 0) {
    months += 12;
    years--;
  }
  
  // Convert years to months
  const totalMonths = (years * 12) + months;
  
  return {
    months: totalMonths,
    days: days
  };
};

const ImmunizationForm = () => {
  const scrollViewRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState({ show: false, vaccineKey: null });
  const [activeSections, setActiveSections] = useState({
    childInfo: true,
    vaccinationInfo: false,
  });

  // Offline functionality state
  const [isOnline, setIsOnline] = useState(true);
  const [offlineFormsCount, setOfflineFormsCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(0);

  // Form state
  const [form, setForm] = useState({
    // Child Information
    childLastName: '',
    childFirstName: '',
    childMiddlename: '',
    dateOfBirth: '',
    placeOfBirth: '',
    address: {
      purok: '',
      street: '',
      barangay: 'San Francisco',
      otherBarangay: '',
      city: 'Panabo',
      province: 'Davao del Norte'
    },
    parentsName: {
      mother: '',
      father: ''
    },
    patientEmail: '',
    birthWeight: '',
    birthHeight: '',
    sex: '',
    
    // Vaccination Records
    bcgDose1: { date: '', given: false },
    hepatitisBDose1: { date: '', given: false },
    pentavalentDose1: { date: '', given: false },
    pentavalentDose2: { date: '', given: false },
    pentavalentDose3: { date: '', given: false },
    opvDose1: { date: '', given: false },
    opvDose2: { date: '', given: false },
    opvDose3: { date: '', given: false },
    ipvDose1: { date: '', given: false },
    ipvDose2: { date: '', given: false },
    pcvDose1: { date: '', given: false },
    pcvDose2: { date: '', given: false },
    pcvDose3: { date: '', given: false },
    mmrDose1: { date: '', given: false },
    mmrDose2: { date: '', given: false },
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
          `Successfully synced ${result.synced} immunization form${result.synced !== 1 ? 's' : ''}.`
        );
      } else if (result.total > 0 && result.synced === 0) {
        Alert.alert(
          'Sync Issues', 
          'Some immunization forms failed to sync. They will be retried on your next manual sync.'
        );
      } else {
        Alert.alert('Sync Complete', 'No immunization forms to sync.');
      }
      
      checkOfflineFormsCount();
      setLastSyncTime(Date.now());
    } catch (error) {
      Alert.alert('Sync Error', 'Failed to sync immunization forms. Please try again.');
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleSection = (section) => {
    setActiveSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // Helper function to find the next Wednesday on or after a given date
  const findNextWednesday = (date) => {
    const result = new Date(date);
    // Get the day of the week (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
    const dayOfWeek = result.getDay();
    // Calculate days to add to get to the next Wednesday (3 = Wednesday)
    // If it's already Wednesday, stay on the same day
    const daysToAdd = (3 + 7 - dayOfWeek) % 7;
    result.setDate(result.getDate() + daysToAdd);
    return result;
  };

  const calculateVaccinationSchedule = (birthDate) => {
    if (!birthDate) return;
    
    const birth = new Date(birthDate);
    const schedule = {};
    
    // Helper function to add days to a date
    const addDays = (date, days) => {
      const result = new Date(date);
      result.setDate(result.getDate() + days);
      return result;
    };
    
    // Helper function to format date as YYYY-MM-DD
    const formatDate = (date) => date.toISOString().split('T')[0];
    
    // BCG - At birth
    schedule.bcgDose1 = { date: formatDate(birth), given: false };
    
    // Hepatitis B - At birth
    schedule.hepatitisBDose1 = { date: formatDate(birth), given: false };
    
    // Calculate the first dose date (45 days after birth, adjusted to next Wednesday on or after)
    const firstDoseTarget = addDays(birth, 45);
    const firstDoseDate = findNextWednesday(firstDoseTarget);
    
    // Calculate second dose (28 days after first dose, on a Wednesday)
    const secondDoseTarget = addDays(firstDoseDate, 28);
    const secondDoseDate = findNextWednesday(secondDoseTarget);
    
    // Calculate third dose (28 days after second dose, on a Wednesday)
    const thirdDoseTarget = addDays(secondDoseDate, 28);
    const thirdDoseDate = findNextWednesday(thirdDoseTarget);
    
    // Pentavalent (dose 1,2,3) - 28 days apart, on Wednesdays
    schedule.pentavalentDose1 = { date: formatDate(firstDoseDate), given: false };
    schedule.pentavalentDose2 = { date: formatDate(secondDoseDate), given: false };
    schedule.pentavalentDose3 = { date: formatDate(thirdDoseDate), given: false };
    
    // OPV (dose 1,2,3) - Same schedule as Pentavalent (28 days apart, on Wednesdays)
    schedule.opvDose1 = { date: formatDate(firstDoseDate), given: false };
    schedule.opvDose2 = { date: formatDate(secondDoseDate), given: false };
    schedule.opvDose3 = { date: formatDate(thirdDoseDate), given: false };
    
    // PCV (dose 1,2,3) - Same schedule as Pentavalent (28 days apart, on Wednesdays)
    schedule.pcvDose1 = { date: formatDate(firstDoseDate), given: false };
    schedule.pcvDose2 = { date: formatDate(secondDoseDate), given: false };
    schedule.pcvDose3 = { date: formatDate(thirdDoseDate), given: false };
    
    // IPV (1st dose) - Same day as 3rd dose of OPV, Pentavalent, and PCV
    schedule.ipvDose1 = { date: formatDate(thirdDoseDate), given: false };
    
    // Calculate 9 months from birth for MMR1 and IPV2
    const nineMonthsFromBirth = new Date(birth);
    nineMonthsFromBirth.setMonth(nineMonthsFromBirth.getMonth() + 9);
    const nineMonthWednesday = findNextWednesday(nineMonthsFromBirth);
    
    // IPV (2nd dose) - 9 months after birth, on a Wednesday
    schedule.ipvDose2 = { date: formatDate(nineMonthWednesday), given: false };
    
    // MMR (1st dose) - Also 9 months after birth, on the same Wednesday as IPV2
    schedule.mmrDose1 = { date: formatDate(nineMonthWednesday), given: false };
    
    // MMR (2nd dose) - 12 months after birth, on a Wednesday
    const twelveMonthsFromBirth = new Date(birth);
    twelveMonthsFromBirth.setMonth(twelveMonthsFromBirth.getMonth() + 12);
    schedule.mmrDose2 = { date: formatDate(findNextWednesday(twelveMonthsFromBirth)), given: false };
    
    return schedule;
  };

  const [age, setAge] = useState({ months: 0, days: 0 });

  const handleInputChange = (field, value) => {
    setForm(prev => {
      const updatedForm = {
        ...prev,
        [field]: value
      };
      
      // If date of birth is being updated, recalculate the vaccination schedule and age
      if (field === 'dateOfBirth' && value) {
        const schedule = calculateVaccinationSchedule(value);
        const calculatedAge = calculateAge(value);
        setAge(calculatedAge);
        
        if (schedule) {
          return { ...updatedForm, ...schedule };
        }
      }
      
      return updatedForm;
    });
  };

  const handleNestedInputChange = (parent, field, value) => {
    setForm(prev => ({
      ...prev,
      [parent]: {
        ...prev[parent],
        [field]: value
      }
    }));
  };

  const calculateNextDoseDate = (vaccine, currentDate) => {
    const date = new Date(currentDate);
    
    switch(vaccine) {
      case 'bcgDose1':
      case 'hepatitisBDose1':
        // These are one-time vaccines at birth
        return null;
      
      case 'pentavalentDose1':
      case 'opvDose1':
      case 'pcvDose1':
        // 1.5 months after first dose
        date.setMonth(date.getMonth() + 1);
        date.setDate(15); // Approximate 1.5 months
        return date.toISOString().split('T')[0];
      
      case 'pentavalentDose2':
      case 'opvDose2':
      case 'pcvDose2':
        // 1.5 months after second dose
        date.setMonth(date.getMonth() + 1);
        date.setDate(15);
        return date.toISOString().split('T')[0];
      
      case 'ipvDose1':
        // 3.5 months after birth
        const ipvDate = new Date(form.dateOfBirth);
        ipvDate.setMonth(ipvDate.getMonth() + 3);
        ipvDate.setDate(15);
        return ipvDate.toISOString().split('T')[0];
      
      case 'ipvDose2':
        // 3.5 months after first IPV
        date.setMonth(date.getMonth() + 3);
        date.setDate(15);
        return date.toISOString().split('T')[0];
      
      case 'mmrDose1':
        // 9 months after birth
        const mmrDate1 = new Date(form.dateOfBirth);
        mmrDate1.setMonth(mmrDate1.getMonth() + 9);
        return mmrDate1.toISOString().split('T')[0];
      
      case 'mmrDose2':
        // 1 year after first MMR
        date.setFullYear(date.getFullYear() + 1);
        return date.toISOString().split('T')[0];
      
      default:
        return null;
    }
  };

  const handleVaccineToggle = (vaccine, field, value) => {
    setForm(prev => {
      const updatedForm = {
        ...prev,
        [vaccine]: {
          ...prev[vaccine],
          [field]: value
        }
      };

      // If marking a vaccine as given, set the current date
      if (field === 'given' && value === true) {
        updatedForm[vaccine].date = new Date().toISOString().split('T')[0];
        
        // Calculate next dose date if applicable
        const nextDoseDate = calculateNextDoseDate(vaccine, updatedForm[vaccine].date);
        if (nextDoseDate) {
          updatedForm[vaccine].nextDoseDate = nextDoseDate;
        }
      }

      return updatedForm;
    });
  };

  const handleDateChange = (event, selectedDate) => {
    const currentDate = selectedDate || new Date();
    const dateString = currentDate.toISOString().split('T')[0];
    
    setShowDatePicker({ show: Platform.OS === 'ios', vaccineKey: null });
    
    if (showDatePicker.vaccineKey) {
      setForm(prev => ({
        ...prev,
        [showDatePicker.vaccineKey]: {
          ...prev[showDatePicker.vaccineKey],
          date: dateString,
          given: true
        }
      }));
    } else {
      handleInputChange('dateOfBirth', dateString);
    }
  };

  const handleSubmit = async () => {
    try {
      setError(null);
      setIsSubmitting(true);
      
      console.log('Starting form submission...');
      
      // Basic validation
      if (!form.childFirstName || !form.childLastName || !form.dateOfBirth || !form.patientEmail) {
        const errorMsg = 'Please fill in all required fields';
        console.error('Validation error:', errorMsg);
        throw new Error(errorMsg);
      }

      if (!form.parentsName?.mother) {
        const errorMsg = "Please enter the mother's name";
        console.error('Validation error:', errorMsg);
        throw new Error(errorMsg);
      }

      if (isOnline) {
        try {
          const trimmedEmail = form.patientEmail.trim().toLowerCase();
          console.log('Checking Family Planning records for email:', trimmedEmail);
          const fpRecords = await findFamilyPlanningRecordsByPatientEmail(trimmedEmail);

          if (!fpRecords || fpRecords.length === 0) {
            setIsSubmitting(false);
            const warningMessage = 'The mother is not yet registered in the Family Planning module. Please add the mother in Family Planning first before recording an immunization.';
            console.warn('Family Planning validation:', warningMessage);
            Alert.alert('Mother not found in Family Planning', warningMessage);
            return;
          }

          const normalizeToTokens = (name) =>
            (name || '')
              .toLowerCase()
              .replace(/[.,]/g, ' ')
              .split(/\s+/)
              .filter(Boolean);

          const motherTokens = normalizeToTokens(form.parentsName?.mother);

          const hasMatchingMotherName = fpRecords.some((record) => {
            const clientInfo = record.client_info || record.clientInfo || {};
            const fpFirst = (clientInfo.first_name || clientInfo.firstName || '').trim();
            const fpLast = (clientInfo.last_name || clientInfo.lastName || '').trim();
            const fpTokens = normalizeToTokens(`${fpFirst} ${fpLast}`);

            if (fpTokens.length === 0 || motherTokens.length === 0) {
              return false;
            }

            return fpTokens.every((token) => motherTokens.includes(token));
          });

          if (!hasMatchingMotherName) {
            setIsSubmitting(false);
            const warningMessage = 'The mother\'s full name does not match any Family Planning record for this email. Please ensure the correct mother is registered in Family Planning before recording an immunization.';
            console.warn('Family Planning name validation:', warningMessage);
            Alert.alert('Mother name does not match', warningMessage);
            return;
          }
        } catch (validationError) {
          console.error('Error validating mother in Family Planning:', validationError);
          setIsSubmitting(false);
          Alert.alert('Validation Error', 'Unable to verify the mother in Family Planning. Please try again.');
          return;
        }
      }

      // Transform data for API
      const formData = {
        child_info: {
          last_name: form.childLastName.trim(),
          first_name: form.childFirstName.trim(),
          middle_name: (form.childMiddlename || '').trim(),
          date_of_birth: form.dateOfBirth,
          place_of_birth: form.placeOfBirth,
          address: form.address,
          parents_name: form.parentsName,
          patient_email: form.patientEmail,
          birth_weight: form.birthWeight,
          birth_height: form.birthHeight,
          sex: form.sex,
        },
        vaccinations: {
          bcg_dose_1: form.bcgDose1,
          hepatitis_b_dose_1: form.hepatitisBDose1,
          pentavalent_dose_1: form.pentavalentDose1,
          pentavalent_dose_2: form.pentavalentDose2,
          pentavalent_dose_3: form.pentavalentDose3,
          opv_dose_1: form.opvDose1,
          opv_dose_2: form.opvDose2,
          opv_dose_3: form.opvDose3,
          ipv_dose_1: form.ipvDose1,
          ipv_dose_2: form.ipvDose2,
          pcv_dose_1: form.pcvDose1,
          pcv_dose_2: form.pcvDose2,
          pcv_dose_3: form.pcvDose3,
          mmr_dose_1: form.mmrDose1,
          mmr_dose_2: form.mmrDose2,
        }
      };

      console.log('Form data prepared:', JSON.stringify(formData, null, 2));
      
      // Make API call to save the record
      console.log('Calling createImmunizationRecord...');
      const response = await createImmunizationRecord(formData);
      console.log('API Response:', response);

      if (response.offline) {
        // Form was saved offline
        Alert.alert(
          'Saved Offline', 
          response.message,
          [
            {
              text: 'OK',
              onPress: () => {
                // Reset form after successful offline save
                resetForm();
                checkOfflineFormsCount();
              },
            },
          ]
        );
      } else {
        // Form was submitted online successfully
        Alert.alert(
          'Success',
          response.message,
          [
            {
              text: 'OK',
              onPress: () => {
                // Reset form after successful submission
                resetForm();
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error('Form submission error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'An error occurred while submitting the form';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm({
      childLastName: '',
      childFirstName: '',
      childMiddlename: '',
      dateOfBirth: '',
      patientEmail: '',
      placeOfBirth: '',
      address: { purok: '', street: '', barangay: '', city: '', province: '' },
      parentsName: { mother: '', father: '' },
      birthWeight: '',
      birthHeight: '',
      sex: '',
      bcgDose1: { date: '', given: false },
      hepatitisBDose1: { date: '', given: false },
      pentavalentDose1: { date: '', given: false },
      pentavalentDose2: { date: '', given: false },
      pentavalentDose3: { date: '', given: false },
      opvDose1: { date: '', given: false },
      opvDose2: { date: '', given: false },
      opvDose3: { date: '', given: false },
      ipvDose1: { date: '', given: false },
      ipvDose2: { date: '', given: false },
      pcvDose1: { date: '', given: false },
      pcvDose2: { date: '', given: false },
      pcvDose3: { date: '', given: false },
      mmrDose1: { date: '', given: false },
      mmrDose2: { date: '', given: false },
    });
    
    // Scroll to top
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollTo({ y: 0, animated: true });
    }
  };

  const renderSectionHeader = (title, sectionKey) => (
    <TouchableOpacity 
      style={styles.sectionHeader} 
      onPress={() => toggleSection(sectionKey)}
    >
      <Text style={styles.sectionHeaderText}>{title}</Text>
      <Ionicons 
        name={activeSections[sectionKey] ? 'chevron-up' : 'chevron-down'} 
        size={24} 
        color="#333" 
      />
    </TouchableOpacity>
  );

  const formatDisplayDate = (dateString) => {
    if (!dateString) return 'Not scheduled';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const renderVaccineItem = (title, vaccineKey, scheduledDate) => {
    const vaccine = form[vaccineKey] || { date: '', given: false };
    const isGiven = vaccine.given;
    const givenDate = vaccine.date ? new Date(vaccine.date) : null;
    const scheduledDateObj = scheduledDate ? new Date(scheduledDate) : null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Check if vaccine is due
    const isDue = scheduledDateObj && scheduledDateObj <= today && !isGiven;
    
    return (
      <View style={[
        styles.vaccineItem,
        isDue && styles.dueVaccine,
        isGiven && styles.givenVaccine
      ]}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[styles.vaccineTitle, isGiven && { textDecorationLine: 'line-through' }]}>
              {title}
            </Text>
            {isDue && (
              <View style={styles.dueBadge}>
                <Text style={styles.dueBadgeText}>Due</Text>
              </View>
            )}
            {isGiven && (
              <View style={styles.givenBadge}>
                <Text style={styles.givenBadgeText}>Given</Text>
              </View>
            )}
          </View>
          
          <View style={styles.vaccineDateContainer}>
            <Text style={styles.vaccineDateLabel}>Scheduled: </Text>
            <Text style={styles.vaccineDate}>
              {scheduledDate ? formatDisplayDate(scheduledDate) : 'Not scheduled'}
            </Text>
          </View>
          
          {isGiven && (
            <View style={styles.vaccineDateContainer}>
              <Text style={styles.vaccineDateLabel}>Given on: </Text>
              <Text style={styles.vaccineDate}>
                {formatDisplayDate(vaccine.date)}
              </Text>
            </View>
          )}
          
          {isDue && (
            <Text style={styles.dueText}>
              This vaccine is due! Please schedule an appointment.
            </Text>
          )}
        </View>
        
        <View style={styles.vaccineActions}>
          <Switch
            value={isGiven}
            onValueChange={(value) => handleVaccineToggle(vaccineKey, 'given', value)}
            trackColor={{ false: '#e2e8f0', true: '#81b0ff' }}
            thumbColor={isGiven ? '#3b82f6' : '#f4f3f4'}
          />
          
          {!isGiven && scheduledDate && (
            <TouchableOpacity 
              style={styles.scheduleButton}
              onPress={() => {
                setShowDatePicker({ show: true, vaccineKey });
              }}
            >
              <Ionicons name="calendar-outline" size={16} color="#3b82f6" />
              <Text style={styles.scheduleButtonText}>Schedule</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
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
            {offlineFormsCount} immunization form{offlineFormsCount !== 1 ? 's' : ''} waiting to sync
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
        style={styles.scrollView}
        contentContainerStyle={styles.scrollViewContent}
      >
        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Child Information Section */}
        <View style={styles.section}>
          {renderSectionHeader('Child Information', 'childInfo')}
          
          {activeSections.childInfo && (
            <View style={styles.sectionContent}>
              <View style={styles.row}>
                <View style={[styles.inputContainer, { flex: 1, marginRight: 10 }]}>
                  <Text style={styles.label}>First Name *</Text>
                  <TextInput
                    style={styles.input}
                    value={form.childFirstName}
                    onChangeText={(text) => handleInputChange('childFirstName', text)}
                    placeholder="Enter first name"
                  />
                </View>
                <View style={[styles.inputContainer, { width: 80 }]}>
                  <Text style={styles.label}>MI</Text>
                  <TextInput
                    style={styles.input}
                    value={form.childMiddlename}
                    onChangeText={(text) => handleInputChange('childMiddlename', text)}
                    placeholder="MI"
                    maxLength={3}
                  />
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Last Name *</Text>
                <TextInput
                  style={styles.input}
                  value={form.childLastName}
                  onChangeText={(text) => handleInputChange('childLastName', text)}
                  placeholder="Enter last name"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Date of Birth*</Text>
                <TouchableOpacity 
                  style={styles.dateInput} 
                  onPress={() => setShowDatePicker({ show: true, vaccineKey: null })}
                >
                  <Text>{form.dateOfBirth || 'Select date'}</Text>
                  <Ionicons name="calendar" size={20} color="#666" />
                </TouchableOpacity>
                {form.dateOfBirth && (
                  <Text style={styles.ageText}>
                    Age: {calculateAge(new Date(form.dateOfBirth)).months} month{calculateAge(new Date(form.dateOfBirth)).months !== 1 ? 's' : ''} and {calculateAge(new Date(form.dateOfBirth)).days} day{calculateAge(new Date(form.dateOfBirth)).days !== 1 ? 's' : ''}
                  </Text>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Sex *</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={form.sex}
                    onValueChange={(value) => handleInputChange('sex', value)}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select sex" value="" />
                    <Picker.Item label="Male" value="male" />
                    <Picker.Item label="Female" value="female" />
                  </Picker>
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Place of Birth</Text>
                <TextInput
                  style={styles.input}
                  value={form.placeOfBirth}
                  onChangeText={(text) => handleInputChange('placeOfBirth', text)}
                  placeholder="Enter place of birth"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Mother's Name</Text>
                <TextInput
                  style={styles.input}
                  value={form.parentsName.mother}
                  onChangeText={(text) => handleNestedInputChange('parentsName', 'mother', text)}
                  placeholder="Mother's full name"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Father's Name</Text>
                <TextInput
                  style={styles.input}
                  value={form.parentsName.father}
                  onChangeText={(text) => handleNestedInputChange('parentsName', 'father', text)}
                  placeholder="Father's full name"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Patient's Email <Text style={{color: 'red'}}>*</Text></Text>
                <TextInput
                  style={[styles.input, !form.patientEmail && styles.requiredField]}
                  value={form.patientEmail}
                  onChangeText={(text) => handleInputChange('patientEmail', text)}
                  placeholder="Enter patient's email address"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.row}>
                <View style={[styles.inputContainer, { flex: 1, marginRight: 10 }]}>
                  <Text style={styles.label}>Birth Weight (kg)</Text>
                  <TextInput
                    style={styles.input}
                    value={form.birthWeight}
                    onChangeText={(text) => handleInputChange('birthWeight', text)}
                    placeholder="e.g., 3.2"
                    keyboardType="numeric"
                  />
                </View>
                <View style={[styles.inputContainer, { flex: 1 }]}>
                  <Text style={styles.label}>Birth Height (cm)</Text>
                  <TextInput
                    style={styles.input}
                    value={form.birthHeight}
                    onChangeText={(text) => handleInputChange('birthHeight', text)}
                    placeholder="e.g., 50"
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={[styles.inputContainer, { width: 100 }]}>
                  <Text style={styles.label}>Purok No.</Text>
                  <TextInput
                    style={styles.input}
                    value={form.address.purok}
                    onChangeText={(text) => handleNestedInputChange('address', 'purok', text)}
                    placeholder="Purok # or Name"
                  />
                </View>
                <View style={[styles.inputContainer, { flex: 1, marginLeft: 10 }]}>
                  <Text style={styles.label}>Street</Text>
                  <TextInput
                    style={styles.input}
                    value={form.address.street}
                    onChangeText={(text) => handleNestedInputChange('address', 'street', text)}
                    placeholder="Street name"
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={[styles.inputContainer, { flex: 1, marginRight: 10 }]}>
                  <Text style={styles.label}>Barangay</Text>
                  <View style={styles.pickerContainer}>
                    <Picker
                      selectedValue={form.address.barangay}
                      onValueChange={(value) => handleNestedInputChange('address', 'barangay', value)}
                      style={styles.picker}
                    >
                      <Picker.Item label="Select Barangay" value="" />
                      <Picker.Item label="San Francisco" value="San Francisco" />
                      <Picker.Item label="Other" value="Other" />
                    </Picker>
                  </View>
                  {form.address.barangay === 'Other' && (
                    <TextInput
                      style={[styles.input, { marginTop: 8 }]}
                      value={form.address.otherBarangay}
                      onChangeText={(text) => handleNestedInputChange('address', 'otherBarangay', text)}
                      placeholder="Specify barangay"
                    />
                  )}
                </View>
                <View style={[styles.inputContainer, { flex: 1 }]}>
                  <Text style={styles.label}>City</Text>
                  <View style={styles.pickerContainer}>
                    <Picker
                      selectedValue={form.address.city}
                      onValueChange={(value) => handleNestedInputChange('address', 'city', value)}
                      style={styles.picker}
                    >
                      <Picker.Item label="Select City" value="" />
                      <Picker.Item label="Panabo" value="Panabo" />
                    </Picker>
                  </View>
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Province</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={form.address.province}
                    onValueChange={(value) => handleNestedInputChange('address', 'province', value)}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select Province" value="" />
                    <Picker.Item label="Davao del Norte" value="Davao del Norte" />
                  </Picker>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Vaccination Records Section */}
        <View style={styles.section}>
          {renderSectionHeader('Vaccination Records', 'vaccinationInfo')}
          
          {activeSections.vaccinationInfo && (
            <View style={styles.sectionContent}>
              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>BCG</Text>
                {renderVaccineItem('BCG (Dose 1)', 'bcgDose1', form.bcgDose1?.date)}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Hepatitis B</Text>
                {renderVaccineItem('Hepatitis B (Dose 1)', 'hepatitisBDose1', form.hepatitisBDose1?.date)}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Pentavalent Vaccine</Text>
                {renderVaccineItem('Pentavalent (Dose 1)', 'pentavalentDose1', form.pentavalentDose1?.date)}
                {renderVaccineItem('Pentavalent (Dose 2)', 'pentavalentDose2', form.pentavalentDose2?.date)}
                {renderVaccineItem('Pentavalent (Dose 3)', 'pentavalentDose3', form.pentavalentDose3?.date)}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Oral Polio Vaccine</Text>
                {renderVaccineItem('OPV (Dose 1)', 'opvDose1', form.opvDose1?.date)}
                {renderVaccineItem('OPV (Dose 2)', 'opvDose2', form.opvDose2?.date)}
                {renderVaccineItem('OPV (Dose 3)', 'opvDose3', form.opvDose3?.date)}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Inactivated Polio Vaccine</Text>
                {renderVaccineItem('IPV (Dose 1)', 'ipvDose1', form.ipvDose1?.date)}
                {renderVaccineItem('IPV (Dose 2)', 'ipvDose2', form.ipvDose2?.date)}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Pneumococcal Conjugate Vaccine</Text>
                {renderVaccineItem('PCV (Dose 1)', 'pcvDose1', form.pcvDose1?.date)}
                {renderVaccineItem('PCV (Dose 2)', 'pcvDose2', form.pcvDose2?.date)}
                {renderVaccineItem('PCV (Dose 3)', 'pcvDose3', form.pcvDose3?.date)}
              </View>


              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Measles, Mumps, Rubella</Text>
                {renderVaccineItem('MMR (Dose 1)', 'mmrDose1', form.mmrDose1?.date)}
                {renderVaccineItem('MMR (Dose 2)', 'mmrDose2', form.mmrDose2?.date)}
              </View>
            </View>
          )}
        </View>

        {/* Submit Button */}
        <TouchableOpacity 
          style={[
            styles.submitButton, 
            !isOnline && styles.offlineButton,
            isSubmitting && styles.submitButtonDisabled
          ]}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          <Text style={styles.submitButtonText}>
            {isSubmitting 
              ? 'Submitting...' 
              : !isOnline 
                ? 'Save Offline' 
                : 'Submit Immunization Record'
            }
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Date Picker Modal */}
      <Modal
        transparent={true}
        animationType="slide"
        visible={showDatePicker.show}
        onRequestClose={() => setShowDatePicker({ show: false })}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <DateTimePicker
              value={form.dateOfBirth ? new Date(form.dateOfBirth) : new Date()}
              mode="date"
              display="default"
              maximumDate={new Date()}
              onChange={handleDateChange}
            />
            {Platform.OS === 'ios' && (
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, { backgroundColor: '#f0f0f0' }]}
                  onPress={() => setShowDatePicker({ show: false })}
                >
                  <Text>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, { backgroundColor: '#007AFF' }]}
                  onPress={() => {
                    const selectedDate = form.dateOfBirth ? new Date(form.dateOfBirth) : new Date();
                    handleDateChange({ type: 'set' }, selectedDate);
                  }}
                >
                  <Text style={{ color: 'white' }}>Done</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  // Layout
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollView: {
    flex: 1,
  },
  scrollViewContent: {
    padding: 16,
    paddingBottom: 40,
  },
  row: {
    flexDirection: 'row',
    marginHorizontal: -5,
  },
  
  // Sections
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f0f4f8',
  },
  sectionHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2d3748',
  },
  sectionContent: {
    padding: 16,
  },
  sectionSubtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4a5568',
    marginTop: 16,
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  
  // Form Inputs
  inputContainer: {
    marginBottom: 16,
    flex: 1,
  },
  label: {
    fontSize: 14,
    color: '#4a5568',
    marginBottom: 6,
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 6,
    padding: 12,
    fontSize: 16,
    marginBottom: 8,
  },
  requiredField: {
    borderColor: 'red',
    borderWidth: 1,
  },
  dateInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 12,
  },
  dateText: {
    fontSize: 16,
    color: '#1a202c',
  },
  placeholderText: {
    fontSize: 16,
    color: '#a0aec0',
  },
  pickerContainer: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  picker: {
    height: 50,
  },
  
  // Vaccine Items
  vaccineSection: {
    marginBottom: 16,
  },
  vaccineItem: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  dueVaccine: {
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  givenVaccine: {
    opacity: 0.7,
    backgroundColor: '#f0fdf4',
  },
  vaccineTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1f2937',
    marginBottom: 4,
    flex: 1,
  },
  vaccineDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  vaccineDateLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  vaccineDate: {
    fontSize: 12,
    color: '#1f2937',
    fontWeight: '500',
  },
  
  // Badges
  dueBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  dueBadgeText: {
    color: '#92400e',
    fontSize: 10,
    fontWeight: '600',
  },
  givenBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  givenBadgeText: {
    color: '#166534',
    fontSize: 10,
    fontWeight: '600',
  },
  dueText: {
    color: '#b45309',
    fontSize: 11,
    marginTop: 4,
    fontStyle: 'italic',
  },
  
  // Actions
  vaccineActions: {
    marginLeft: 12,
    alignItems: 'center',
  },
  scheduleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    padding: 4,
    borderRadius: 4,
    backgroundColor: '#eff6ff',
  },
  scheduleButtonText: {
    marginLeft: 4,
    color: '#3b82f6',
    fontSize: 11,
    fontWeight: '500',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#eff6ff',
  },
  dateButtonText: {
    marginLeft: 4,
    color: '#3b82f6',
    fontSize: 12,
    fontWeight: '500',
  },
  submitButton: {
    backgroundColor: '#3b82f6',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 32,
  },
  offlineButton: {
    backgroundColor: '#ff9800',
  },
  submitButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 10,
  },
  modalButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    marginLeft: 8,
  },
  modalButtonText: {
    fontSize: 16,
    color: '#4a5568',
  },
  modalButtonPrimary: {
    backgroundColor: '#f0f4f8',
  },
  errorContainer: {
    backgroundColor: '#fee2e2',
    borderLeftWidth: 4,
    borderLeftColor: '#ef4444',
    padding: 12,
    marginBottom: 16,
    borderRadius: 4,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 14,
  },
  ageText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
    fontStyle: 'italic',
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

export default ImmunizationForm;