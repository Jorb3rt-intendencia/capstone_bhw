import React, { useState, useEffect, useRef } from 'react';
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
  ActivityIndicator
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import { getImmunizationRecord, updateImmunizationRecord } from '../services/immunizationService';

const ImmunizationUpdate = () => {
  const { id } = useLocalSearchParams();
  const scrollViewRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState({ show: false, field: null });
  const [activeSections, setActiveSections] = useState({
    childInfo: true,
    vaccinationInfo: true,
  });
  const [age, setAge] = useState({ months: 0, days: 0 });

  // Form state
  const [form, setForm] = useState({
    childLastName: '',
    childFirstName: '',
    childMiddleName: '',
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
    vaccinations: {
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
    }
  });

  // Fetch record data on component mount
  useEffect(() => {
    const fetchRecord = async () => {
      try {
        const data = await getImmunizationRecord(id);
        
        // Parse vaccinations if they exist
        let vaccinations = {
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
        };

        if (data.vaccinations) {
          const parsedVaccinations = JSON.parse(data.vaccinations);
          // Map the API vaccination data to our form structure
          vaccinations = {
            bcgDose1: parsedVaccinations.bcg_dose_1 || vaccinations.bcgDose1,
            hepatitisBDose1: parsedVaccinations.hepatitis_b_dose_1 || vaccinations.hepatitisBDose1,
            pentavalentDose1: parsedVaccinations.pentavalent_dose_1 || vaccinations.pentavalentDose1,
            pentavalentDose2: parsedVaccinations.pentavalent_dose_2 || vaccinations.pentavalentDose2,
            pentavalentDose3: parsedVaccinations.pentavalent_dose_3 || vaccinations.pentavalentDose3,
            opvDose1: parsedVaccinations.opv_dose_1 || vaccinations.opvDose1,
            opvDose2: parsedVaccinations.opv_dose_2 || vaccinations.opvDose2,
            opvDose3: parsedVaccinations.opv_dose_3 || vaccinations.opvDose3,
            ipvDose1: parsedVaccinations.ipv_dose_1 || vaccinations.ipvDose1,
            ipvDose2: parsedVaccinations.ipv_dose_2 || vaccinations.ipvDose2,
            pcvDose1: parsedVaccinations.pcv_dose_1 || vaccinations.pcvDose1,
            pcvDose2: parsedVaccinations.pcv_dose_2 || vaccinations.pcvDose2,
            pcvDose3: parsedVaccinations.pcv_dose_3 || vaccinations.pcvDose3,
            mmrDose1: parsedVaccinations.mmr_dose_1 || vaccinations.mmrDose1,
            mmrDose2: parsedVaccinations.mmr_dose_2 || vaccinations.mmrDose2,
          };
        }

        setForm({
          childLastName: data.child_last_name || '',
          childFirstName: data.child_first_name || '',
          childMiddleName: data.child_middle_name || '',
          dateOfBirth: data.date_of_birth || '',
          placeOfBirth: data.place_of_birth || '',
          address: {
            purok: data.address_purok || '',
            street: data.address_street || '',
            barangay: data.address_barangay || 'San Francisco',
            otherBarangay: data.address_barangay === 'Other' ? data.address_barangay : '',
            city: data.address_city || 'Panabo',
            province: data.address_province || 'Davao del Norte'
          },
          parentsName: {
            mother: data.mother_name || '',
            father: data.father_name || ''
          },
          patientEmail: data.patient_email || '',
          birthWeight: data.birth_weight || '',
          birthHeight: data.birth_height || '',
          sex: data.sex || '',
          vaccinations: vaccinations
        });
        
        // Calculate age if DOB exists
        if (data.date_of_birth) {
          setAge(calculateAge(data.date_of_birth));
        }
      } catch (error) {
        Alert.alert('Error', 'Failed to load immunization record');
      } finally {
        setLoading(false);
      }
    };

    fetchRecord();
  }, [id]);

  // Helper function to calculate age in months and days
  const calculateAge = (birthDate) => {
    if (!birthDate) return { months: 0, days: 0 };
    
    const birth = new Date(birthDate);
    const today = new Date();
    
    let years = today.getFullYear() - birth.getFullYear();
    let months = today.getMonth() - birth.getMonth();
    let days = today.getDate() - birth.getDate();
    
    if (days < 0) {
      const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
      days += lastDayOfMonth;
      months--;
    }
    
    if (months < 0) {
      months += 12;
      years--;
    }
    
    const totalMonths = (years * 12) + months;
    
    return {
      months: totalMonths,
      days: days
    };
  };

  const handleInputChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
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

  const handleVaccineToggle = (vaccineKey, value) => {
    setForm(prev => ({
      ...prev,
      vaccinations: {
        ...prev.vaccinations,
        [vaccineKey]: {
          ...prev.vaccinations[vaccineKey],
          given: value,
          date: value ? new Date().toISOString().split('T')[0] : prev.vaccinations[vaccineKey].date
        }
      }
    }));
  };

  const handleDateChange = (event, selectedDate) => {
    const currentDate = selectedDate || new Date();
    
    // Format date as YYYY-MM-DD
    const year = currentDate.getFullYear();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const day = String(currentDate.getDate()).padStart(2, '0');
    const dateString = `${year}-${month}-${day}`;
    
    setShowDatePicker({ show: Platform.OS === 'ios', field: null });
    
    if (showDatePicker.field === 'dateOfBirth') {
      handleInputChange('dateOfBirth', dateString);
    } else if (showDatePicker.field && showDatePicker.field.startsWith('vaccination-')) {
      const vaccineKey = showDatePicker.field.replace('vaccination-', '');
      setForm(prev => ({
        ...prev,
        vaccinations: {
          ...prev.vaccinations,
          [vaccineKey]: {
            ...prev.vaccinations[vaccineKey],
            date: dateString,
            given: true
          }
        }
      }));
    }
  };

  const handleDatePicker = (field) => {
    setShowDatePicker({ show: true, field });
  };

  const handleSubmit = async () => {
    try {
      // Basic validation
      if (!form.childFirstName || !form.childLastName || !form.dateOfBirth || !form.patientEmail) {
        Alert.alert('Validation Error', 'Please fill in all required fields');
        return;
      }

      // Email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(form.patientEmail)) {
        Alert.alert('Validation Error', 'Please enter a valid email address');
        return;
      }

      setIsSubmitting(true);
      
      // Prepare vaccinations data in the format expected by the API
      const vaccinationsData = {
        bcg_dose_1: form.vaccinations.bcgDose1,
        hepatitis_b_dose_1: form.vaccinations.hepatitisBDose1,
        pentavalent_dose_1: form.vaccinations.pentavalentDose1,
        pentavalent_dose_2: form.vaccinations.pentavalentDose2,
        pentavalent_dose_3: form.vaccinations.pentavalentDose3,
        opv_dose_1: form.vaccinations.opvDose1,
        opv_dose_2: form.vaccinations.opvDose2,
        opv_dose_3: form.vaccinations.opvDose3,
        ipv_dose_1: form.vaccinations.ipvDose1,
        ipv_dose_2: form.vaccinations.ipvDose2,
        pcv_dose_1: form.vaccinations.pcvDose1,
        pcv_dose_2: form.vaccinations.pcvDose2,
        pcv_dose_3: form.vaccinations.pcvDose3,
        mmr_dose_1: form.vaccinations.mmrDose1,
        mmr_dose_2: form.vaccinations.mmrDose2,
      };

      const submissionData = {
        child_last_name: form.childLastName,
        child_first_name: form.childFirstName,
        child_middle_name: form.childMiddleName,
        date_of_birth: form.dateOfBirth,
        place_of_birth: form.placeOfBirth,
        address_purok: form.address.purok,
        address_street: form.address.street,
        address_barangay: form.address.barangay === 'Other' 
          ? form.address.otherBarangay 
          : form.address.barangay,
        address_city: form.address.city,
        address_province: form.address.province,
        mother_name: form.parentsName.mother,
        father_name: form.parentsName.father,
        patient_email: form.patientEmail,
        birth_weight: form.birthWeight,
        birth_height: form.birthHeight,
        sex: form.sex,
        vaccinations: JSON.stringify(vaccinationsData)
      };

      await updateImmunizationRecord(id, submissionData);
      
      Alert.alert(
        'Success',
        'Immunization record updated successfully',
        [{ text: 'OK', onPress: () => router.replace(`/immunization-view?id=${id}`) }]
      );
    } catch (error) {
      console.error('Update error:', error);
      Alert.alert('Error', 'Failed to update immunization record');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleSection = (section) => {
    setActiveSections(prev => ({ ...prev, [section]: !prev[section] }));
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

  const renderVaccineItem = (title, vaccineKey) => {
    const vaccine = form.vaccinations[vaccineKey] || { date: '', given: false };
    const isGiven = vaccine.given;
    const givenDate = vaccine.date ? new Date(vaccine.date) : null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const isDue = givenDate && givenDate <= today && !isGiven;
    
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
          
          {isGiven && (
            <View style={styles.vaccineDateContainer}>
              <Text style={styles.vaccineDateLabel}>Given on: </Text>
              <Text style={styles.vaccineDate}>
                {formatDisplayDate(vaccine.date)}
              </Text>
            </View>
          )}
          
          {!isGiven && vaccine.date && (
            <View style={styles.vaccineDateContainer}>
              <Text style={styles.vaccineDateLabel}>Scheduled: </Text>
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
            onValueChange={(value) => handleVaccineToggle(vaccineKey, value)}
            trackColor={{ false: '#e2e8f0', true: '#81b0ff' }}
            thumbColor={isGiven ? '#3b82f6' : '#f4f3f4'}
          />
          
          {!isGiven && (
            <TouchableOpacity 
              style={styles.scheduleButton}
              onPress={() => handleDatePicker(`vaccination-${vaccineKey}`)}
            >
              <Ionicons name="calendar-outline" size={16} color="#3b82f6" />
              <Text style={styles.scheduleButtonText}>Schedule</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4a6fa5" />
        <Text>Loading record...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <ScrollView 
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollViewContent}
      >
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
                    value={form.childMiddleName}
                    onChangeText={(text) => handleInputChange('childMiddleName', text)}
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
                  onPress={() => handleDatePicker('dateOfBirth')}
                >
                  <Text>{form.dateOfBirth || 'Select date'}</Text>
                  <Ionicons name="calendar" size={20} color="#666" />
                </TouchableOpacity>
                {form.dateOfBirth && (
                  <Text style={styles.ageText}>
                    Age: {age.months} month{age.months !== 1 ? 's' : ''} and {age.days} day{age.days !== 1 ? 's' : ''}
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
                {renderVaccineItem('BCG (Dose 1)', 'bcgDose1')}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Hepatitis B</Text>
                {renderVaccineItem('Hepatitis B (Dose 1)', 'hepatitisBDose1')}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Pentavalent Vaccine</Text>
                {renderVaccineItem('Pentavalent (Dose 1)', 'pentavalentDose1')}
                {renderVaccineItem('Pentavalent (Dose 2)', 'pentavalentDose2')}
                {renderVaccineItem('Pentavalent (Dose 3)', 'pentavalentDose3')}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Oral Polio Vaccine</Text>
                {renderVaccineItem('OPV (Dose 1)', 'opvDose1')}
                {renderVaccineItem('OPV (Dose 2)', 'opvDose2')}
                {renderVaccineItem('OPV (Dose 3)', 'opvDose3')}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Inactivated Polio Vaccine</Text>
                {renderVaccineItem('IPV (Dose 1)', 'ipvDose1')}
                {renderVaccineItem('IPV (Dose 2)', 'ipvDose2')}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Pneumococcal Conjugate Vaccine</Text>
                {renderVaccineItem('PCV (Dose 1)', 'pcvDose1')}
                {renderVaccineItem('PCV (Dose 2)', 'pcvDose2')}
                {renderVaccineItem('PCV (Dose 3)', 'pcvDose3')}
              </View>

              <View style={styles.vaccineSection}>
                <Text style={styles.sectionSubtitle}>Measles, Mumps, Rubella</Text>
                {renderVaccineItem('MMR (Dose 1)', 'mmrDose1')}
                {renderVaccineItem('MMR (Dose 2)', 'mmrDose2')}
              </View>
            </View>
          )}
        </View>

        {/* Submit Button */}
        <TouchableOpacity 
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          <Text style={styles.submitButtonText}>
            {isSubmitting ? 'Updating...' : 'Update Immunization Record'}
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
              value={
                showDatePicker.field === 'dateOfBirth' && form.dateOfBirth 
                  ? new Date(form.dateOfBirth) 
                  : new Date()
              }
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
                    const selectedDate = new Date();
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

// Styles (same as original form)
const styles = StyleSheet.create({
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
  submitButton: {
    backgroundColor: '#3b82f6',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 32,
  },
  submitButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  ageText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
});

export default ImmunizationUpdate;