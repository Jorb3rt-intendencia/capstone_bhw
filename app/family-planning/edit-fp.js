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
  Keyboard,
  Modal,
  Pressable,
  ActivityIndicator
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { useLocalSearchParams, router } from 'expo-router';
import { api } from '../../api';

const EditFamilyPlanning = () => {
  const { id } = useLocalSearchParams();
  const scrollViewRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateField, setDateField] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  // Initialize active sections state
  const [activeSections, setActiveSections] = useState({
    clientInfo: true,
    addressInfo: false,
    spouseInfo: false,
    reproductiveInfo: false,
    medicalInfo: false,
    obstetricalInfo: false,
    stiInfo: false,
    vawInfo: false,
    physicalExamInfo: false,
    acknowledgementInfo: false
  });

  // Form state
  const [form, setForm] = useState({
    clientLastName: '',
    clientFirstName: '',
    clientMI: '',
    birthDate: '',
    age: '',
    education: '',
    occupation: '',
    address: {
      purok: '',
      street: '',
      barangay: 'Sanfrancisco',
      municipality: 'Panabo',
      province: 'Davao del Norte'
    },
    contactNo: '',
    civilStatus: '',
    religion: '',
    spouseLastName: '',
    spouseFirstName: '',
    spouseMI: '',
    spouseDOB: '',
    spouseAge: '',
    spouseOccupation: '',
    livingChildren: '',
    wantsMoreChildren: false,
    income: '',
    clientType: '',
    reasonForFP: '',
    reasonOtherText: '',
    currentUserStatus: '',
    changeMethodReason: '',
    changeMethodOtherText: '',
    currentMethod: '',
    methodOtherText: '',
    medicalHistory: {
      headaches: false,
      stroke: false,
      bruising: false,
      breastCancer: false,
      chestPain: false,
      cough14days: false,
      jaundice: false,
      vaginalBleeding: false,
      vaginalDischarge: false,
      phenobarbital: false,
      rifampicin: false,
      smoker: false,
      disability: false,
      disabilityDetails: ''
    },
    obstetricalHistory: {
      g: '',
      p: '',
      fullTerm: '',
      premature: '',
      abortion: '',
      living: '',
      lastDeliveryDate: '',
      lastDeliveryType: '',
      lastMens: '',
      prevMens: '',
      flow: '',
      dysmenorrhea: false,
      mole: false,
      ectopic: false
    },
    stiRisk: {
      discharge: false,
      dischargeFrom: '',
      sores: false,
      pain: false,
      pastTreatment: false,
      hiv: false
    },
    vawRisk: {
      relationship: false,
      disapproval: false,
      violence: false,
      referredTo: '',
      referredOther: ''
    },
    physicalExam: {
      weight: '',
      height: '',
      bp: '',
      pulse: '',
      skin: '',
      conjunctiva: '',
      neck: '',
      breast: '',
      abdomen: '',
      extremities: '',
      pelvic: {
        exam: '',
        cervicalAbnormalities: '',
        cervicalConsistency: '',
        cervicalTenderness: '',
        adnexal: '',
        uterinePosition: '',
        uterineDepth: ''
      }
    },
    acknowledgement: {
      selectedMethod: '',
      otherMethod: '',
      consentDate: '',
      isWRA: false,
      signature: '',
      wraConsentDate: '',
      nextScheduleDate: ''
    }
  });

  // Render toggle switch with label and yes/no text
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

  // Toggle section visibility
  const toggleSection = (section) => {
    setActiveSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // Handle form input changes
  const handleInputChange = (field, value) => {
    // If age is being updated, also update WRA status
    if (field === 'age') {
      const ageNum = parseInt(value, 10);
      setForm(prev => ({
        ...prev,
        [field]: value,
        acknowledgement: {
          ...prev.acknowledgement,
          isWRA: !isNaN(ageNum) && ageNum < 18
        }
      }));
      return;
    } else {
      setForm(prev => ({ ...prev, [field]: value }));
    }
  };

  // Handle nested form updates
  const handleNestedChange = (section, field, value, subField = null) => {
    if (subField) {
      // Handle two levels of nesting (e.g., physicalExam.pelvic.exam)
      setForm(prev => ({
        ...prev,
        [section]: {
          ...prev[section],
          [field]: {
            ...(prev[section]?.[field] || {}),
            [subField]: value
          }
        }
      }));
    } else {
      // Handle one level of nesting (e.g., obstetricalHistory.g)
      setForm(prev => {
        // For numeric fields in obstetricalHistory, ensure we store them as strings
        const numericFields = ['g', 'p', 'fullTerm', 'premature', 'abortion', 'living'];
        const isNumericField = section === 'obstetricalHistory' && numericFields.includes(field);
        
        // If it's a numeric field, convert empty string to empty string, otherwise convert to number and back to string
        const processedValue = isNumericField 
          ? value === '' ? '' : String(Number(value) || '')
          : value;
          
        return {
          ...prev,
          [section]: {
            ...prev[section],
            [field]: processedValue
          }
        };
      });
    }
  };

  // Handle toggle changes
  const handleToggleChange = (section, field, value) => {
    setForm(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
  };

  // Show date picker for different fields
  const showDatepicker = (field) => {
    setDateField(field);
    const currentDate = field === 'birthDate' && form.birthDate 
      ? new Date(form.birthDate)
      : field === 'spouseDOB' && form.spouseDOB
      ? new Date(form.spouseDOB)
      : field === 'wraConsentDate' && form.acknowledgement.wraConsentDate
      ? new Date(form.acknowledgement.wraConsentDate)
      : field === 'consentDate' && form.acknowledgement.consentDate
      ? new Date(form.acknowledgement.consentDate)
      : new Date();
    setSelectedDate(currentDate);
    setShowDatePicker(true);
  };

  // Handle date changes
  const handleDateChange = (event, selected) => {
    const currentDate = selected || selectedDate;
    setShowDatePicker(Platform.OS === 'ios');
    
    if (event.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }
    
    if (selected) {
      const dateString = currentDate.toISOString().split('T')[0];
      
      // Handle birth date changes
      if (dateField === 'birthDate') {
        const today = new Date();
        const birthDate = new Date(dateString);
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        
        setForm(prev => ({
          ...prev,
          birthDate: dateString,
          age: age.toString(),
          acknowledgement: {
            ...prev.acknowledgement,
            isWRA: age < 18
          }
        }));
      } 
      // Handle spouse date of birth changes
      else if (dateField === 'spouseDOB') {
        const today = new Date();
        const birthDate = new Date(dateString);
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        
        setForm(prev => ({
          ...prev,
          spouseDOB: dateString,
          spouseAge: age.toString()
        }));
      }
      // Handle consent date changes
      else if (dateField === 'consentDate' || dateField === 'wraConsentDate') {
        setForm(prev => ({
          ...prev,
          acknowledgement: {
            ...prev.acknowledgement,
            [dateField]: dateString
          }
        }));
      } else {
        // Handle other date fields in obstetrical history
        handleNestedChange('obstetricalHistory', dateField, dateString);
      }
    }
  };

  // Calculate next schedule date based on selected method
  useEffect(() => {
    if (form.acknowledgement.selectedMethod && form.acknowledgement.consentDate) {
      const consentDate = new Date(form.acknowledgement.consentDate);
      let nextDate = new Date(consentDate);
      
      switch(form.acknowledgement.selectedMethod) {
        case 'COC':
        case 'POP':
          nextDate.setDate(consentDate.getDate() + 28);
          break;
        case 'INJECTABLE':
          nextDate.setDate(consentDate.getDate() + 85);
          break;
        case 'IMPLANT':
          nextDate.setFullYear(consentDate.getFullYear() + 3);
          break;
        case 'IUD':
          nextDate.setFullYear(consentDate.getFullYear() + 9); // Default to 9 years, can be adjusted to 12
          break;
        default:
          nextDate = null;
      }

      if (nextDate) {
        setForm(prev => ({
          ...prev,
          acknowledgement: {
            ...prev.acknowledgement,
            nextScheduleDate: nextDate.toISOString().split('T')[0]
          }
        }));
      } else {
        setForm(prev => ({
          ...prev,
          acknowledgement: {
            ...prev.acknowledgement,
            nextScheduleDate: ''
          }
        }));
      }
    }
  }, [form.acknowledgement.selectedMethod, form.acknowledgement.consentDate]);

  // Fetch record data
  useEffect(() => {
    const fetchRecord = async () => {
      try {
        const response = await api.get(`/v1/family-planning-records/${id}`);
        if (response.data) {
          const data = response.data;
          
          // Map the API response to the form state
          setForm({
            clientLastName: data.client_info?.last_name || '',
            clientFirstName: data.client_info?.first_name || '',
            clientMI: data.client_info?.middle_initial || '',
            birthDate: data.client_info?.birth_date || '',
            age: data.client_info?.age?.toString() || '',
            education: data.client_info?.education || '',
            occupation: data.client_info?.occupation || '',
            address: {
              purok: data.address_info?.purok || '',
              street: data.address_info?.street || '',
              barangay: data.address_info?.barangay || 'Sanfransisco',
              municipality: data.address_info?.municipality || 'Panabo',
              province: data.address_info?.province || 'Davao del Norte'
            },
            contactNo: data.client_info?.contact_no || '',
            civilStatus: data.client_info?.civil_status || '',
            religion: data.client_info?.religion || '',
            spouseLastName: data.spouse_info?.last_name || '',
            spouseFirstName: data.spouse_info?.first_name || '',
            spouseMI: data.spouse_info?.middle_initial || '',
            spouseDOB: data.spouse_info?.birth_date || '',
            spouseAge: data.spouse_info?.age?.toString() || '',
            spouseOccupation: data.spouse_info?.occupation || '',
            livingChildren: data.reproductive_details?.living_children?.toString() || '',
            wantsMoreChildren: data.reproductive_details?.wants_more_children || false,
            income: data.reproductive_details?.income || '',
            clientType: data.reproductive_details?.client_type || '',
            reasonForFP: data.reproductive_details?.reason_for_fp || '',
            reasonOtherText: data.reproductive_details?.reason_other || '',
            currentUserStatus: data.reproductive_details?.current_user_status || '',
            changeMethodReason: data.reproductive_details?.change_method_reason || '',
            changeMethodOtherText: data.reproductive_details?.change_method_other || '',
            currentMethod: data.reproductive_details?.current_method || '',
            methodOtherText: data.reproductive_details?.method_other || '',
            medicalHistory: data.medical_history ? {
              headaches: data.medical_history.headaches || false,
              stroke: data.medical_history.stroke || false,
              bruising: data.medical_history.bruising || false,
              breastCancer: data.medical_history.breast_cancer || false,
              chestPain: data.medical_history.chest_pain || false,
              cough14days: data.medical_history.cough_14_days || false,
              jaundice: data.medical_history.jaundice || false,
              vaginalBleeding: data.medical_history.vaginal_bleeding || false,
              vaginalDischarge: data.medical_history.vaginal_discharge || false,
              phenobarbital: data.medical_history.phenobarbital || false,
              rifampicin: data.medical_history.rifampicin || false,
              smoker: data.medical_history.smoker || false,
              disability: data.medical_history.disability || false,
              disabilityDetails: data.medical_history.disability_details || ''
            } : {
              headaches: false,
              stroke: false,
              bruising: false,
              breastCancer: false,
              chestPain: false,
              cough14days: false,
              jaundice: false,
              vaginalBleeding: false,
              vaginalDischarge: false,
              phenobarbital: false,
              rifampicin: false,
              smoker: false,
              disability: false,
              disabilityDetails: ''
            },
            obstetricalHistory: data.obstetrical_history ? {
              g: data.obstetrical_history.gravida !== null && data.obstetrical_history.gravida !== undefined ? String(data.obstetrical_history.gravida) : '',
              p: data.obstetrical_history.para !== null && data.obstetrical_history.para !== undefined ? String(data.obstetrical_history.para) : '',
              fullTerm: data.obstetrical_history.full_term !== null && data.obstetrical_history.full_term !== undefined ? String(data.obstetrical_history.full_term) : '',
              premature: data.obstetrical_history.premature !== null && data.obstetrical_history.premature !== undefined ? String(data.obstetrical_history.premature) : '',
              abortion: data.obstetrical_history.abortion !== null && data.obstetrical_history.abortion !== undefined ? String(data.obstetrical_history.abortion) : '',
              living: data.obstetrical_history.living !== null && data.obstetrical_history.living !== undefined ? String(data.obstetrical_history.living) : '',
              lastDeliveryDate: data.obstetrical_history.last_delivery_date || '',
              lastDeliveryType: data.obstetrical_history.last_delivery_type || '',
              lastMens: data.obstetrical_history.last_menstrual_period || '',
              prevMens: data.obstetrical_history.previous_menstrual_period || '',
              flow: data.obstetrical_history.menstrual_flow || '',
              dysmenorrhea: data.obstetrical_history.dysmenorrhea || false,
              mole: data.obstetrical_history.hydatidiform_mole || false,
              ectopic: data.obstetrical_history.ectopic_pregnancy || false
            } : {
              g: '',
              p: '',
              fullTerm: '',
              premature: '',
              abortion: '',
              living: '',
              lastDeliveryDate: '',
              lastDeliveryType: '',
              lastMens: '',
              prevMens: '',
              flow: '',
              dysmenorrhea: false,
              mole: false,
              ectopic: false
            },
            stiRisk: data.sti_risk ? {
              discharge: data.sti_risk.abnormal_discharge || false,
              dischargeFrom: data.sti_risk.discharge_from || '',
              sores: data.sti_risk.genital_sores || false,
              pain: data.sti_risk.genital_pain || false,
              pastTreatment: data.sti_risk.past_treatment || false,
              hiv: data.sti_risk.hiv_positive || false
            } : {
              discharge: false,
              dischargeFrom: '',
              sores: false,
              pain: false,
              pastTreatment: false,
              hiv: false
            },
            vawRisk: data.vaw_risk ? {
              relationship: data.vaw_risk.relationship_issues || false,
              disapproval: data.vaw_risk.family_disapproval || false,
              violence: data.vaw_risk.violence_experience || false,
              referredTo: data.vaw_risk.referred_to || '',
              referredOther: data.vaw_risk.referred_other || ''
            } : {
              relationship: false,
              disapproval: false,
              violence: false,
              referredTo: '',
              referredOther: ''
            },
            physicalExam: data.physical_exam ? {
              weight: data.physical_exam.weight?.toString() || '',
              height: data.physical_exam.height?.toString() || '',
              bp: data.physical_exam.blood_pressure || '',
              pulse: data.physical_exam.pulse_rate?.toString() || '',
              skin: data.physical_exam.skin || '',
              conjunctiva: data.physical_exam.conjunctiva || '',
              neck: data.physical_exam.neck || '',
              breast: data.physical_exam.breast || '',
              abdomen: data.physical_exam.abdomen || '',
              extremities: data.physical_exam.extremities || '',
              pelvic: {
                exam: data.physical_exam.pelvic_exam || '',
                cervicalAbnormalities: data.physical_exam.cervical_abnormalities || '',
                cervicalConsistency: data.physical_exam.cervical_consistency || '',
                cervicalTenderness: data.physical_exam.cervical_tenderness || '',
                adnexal: data.physical_exam.adnexal || '',
                uterinePosition: data.physical_exam.uterine_position || '',
                uterineDepth: data.physical_exam.uterine_depth?.toString() || ''
              }
            } : {
              weight: '',
              height: '',
              bp: '',
              pulse: '',
              skin: '',
              conjunctiva: '',
              neck: '',
              breast: '',
              abdomen: '',
              extremities: '',
              pelvic: {
                exam: '',
                cervicalAbnormalities: '',
                cervicalConsistency: '',
                cervicalTenderness: '',
                adnexal: '',
                uterinePosition: '',
                uterineDepth: ''
              }
            },
            acknowledgement: {
              selectedMethod: data.acknowledgement?.selected_method || '',
              otherMethod: data.acknowledgement?.other_method || '',
              consentDate: data.acknowledgement?.consent_date || '',
              patientEmail: data.acknowledgement?.patient_email || data.patient_email || '',
              isWRA: data.acknowledgement?.is_wra || false,
              signature: data.acknowledgement?.signature || '',
              wraConsentDate: data.acknowledgement?.wra_consent_date || '',
              nextScheduleDate: data.acknowledgement?.next_schedule_date || ''
            }
          });
        }
      } catch (error) {
        console.error('Error fetching record:', error);
        Alert.alert('Error', 'Failed to load record');
        router.back();
      } finally {
        setLoading(false);
      }
    };

    fetchRecord();
  }, [id]);

  // Handle form submission
  const handleSubmit = async () => {
    try {
      console.log('Starting form submission...');
      
      // Basic form validation
      const requiredFields = {
        'clientFirstName': 'First Name',
        'clientLastName': 'Last Name',
        'birthDate': 'Birth Date',
        'civilStatus': 'Civil Status',
        'contactNo': 'Contact Number'
      };
      
      // Check for WRA requirements if applicable
      if (form.acknowledgement?.isWRA) {
        console.log('WRA validation check...');
        if (!form.acknowledgement?.signature) {
          throw new Error('Signature is required for women 18 years old and below');
        }
        if (!form.acknowledgement?.wraConsentDate) {
          throw new Error('WRA consent date is required for women 18 years old and below');
        }
      }
      
      const missingFields = Object.entries(requiredFields)
        .filter(([key]) => !form[key])
        .map(([_, label]) => label);
      
      if (missingFields.length > 0) {
        throw new Error(`Please fill in all required fields: ${missingFields.join(', ')}`);
      }

      console.log('Form validation passed');
      setIsSubmitting(true);
      setError(null);

      // Get the token to ensure we're authenticated
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        throw new Error('Authentication required. Please log in to submit this form.');
      }
      
      console.log('User authenticated, preparing form data...');

      // Transform data to match Laravel expectations
      const formData = {
        client_info: {
          last_name: form.clientLastName ? form.clientLastName.trim() : null,
          first_name: form.clientFirstName ? form.clientFirstName.trim() : null,
          middle_initial: form.clientMI ? form.clientMI.trim() : null,
          birth_date: form.birthDate || null,
          age: form.age ? parseInt(form.age, 10) : null,
          education: form.education ? form.education.trim() : null,
          occupation: form.occupation ? form.occupation.trim() : null,
          civil_status: form.civilStatus ? form.civilStatus.trim() : null,
          contact_no: form.contactNo ? form.contactNo.trim() : null,
          religion: form.religion ? form.religion.trim() : null
        },
        address_info: {
          purok: form.address?.purok ? form.address.purok.trim() : null,
          street: form.address?.street ? form.address.street.trim() : null,
          barangay: form.address?.barangay ? form.address.barangay.trim() : null,
          municipality: form.address?.municipality ? form.address.municipality.trim() : null,
          province: form.address?.province ? form.address.province.trim() : null
        },
        spouse_info: {
          last_name: form.spouseLastName ? form.spouseLastName.trim() : null,
          first_name: form.spouseFirstName ? form.spouseFirstName.trim() : null,
          middle_initial: form.spouseMI ? form.spouseMI.trim() : null,
          birth_date: form.spouseDOB || null,
          age: form.spouseAge ? parseInt(form.spouseAge, 10) : null,
          occupation: form.spouseOccupation ? form.spouseOccupation.trim() : null
        },
        reproductive_details: {
          living_children: form.livingChildren ? parseInt(form.livingChildren, 10) : null,
          wants_more_children: form.wantsMoreChildren || false,
          income: form.income ? form.income.trim() : null,
          client_type: form.clientType || null,
          reason_for_fp: form.reasonForFP || null,
          reason_other: form.reasonOtherText || null,
          current_user_status: form.currentUserStatus || null,
          change_method_reason: form.changeMethodReason || null,
          change_method_other: form.changeMethodOtherText || null,
          current_method: form.currentMethod || null,
          method_other: form.methodOtherText || null
        },
        medical_history: {
          ...form.medicalHistory,
          // Ensure all boolean fields are properly set
          headaches: form.medicalHistory?.headaches || false,
          stroke: form.medicalHistory?.stroke || false,
          bruising: form.medicalHistory?.bruising || false,
          breast_cancer: form.medicalHistory?.breastCancer || false,
          chest_pain: form.medicalHistory?.chestPain || false,
          cough_14_days: form.medicalHistory?.cough14days || false,
          jaundice: form.medicalHistory?.jaundice || false,
          vaginal_bleeding: form.medicalHistory?.vaginalBleeding || false,
          vaginal_discharge: form.medicalHistory?.vaginalDischarge || false,
          phenobarbital: form.medicalHistory?.phenobarbital || false,
          rifampicin: form.medicalHistory?.rifampicin || false,
          smoker: form.medicalHistory?.smoker || false,
          disability: form.medicalHistory?.disability || false,
          disability_details: (form.medicalHistory?.disabilityDetails || '').trim()
        },
        obstetrical_history: {
          gravida: form.obstetricalHistory?.g ? parseInt(form.obstetricalHistory.g, 10) : null,
          para: form.obstetricalHistory?.p ? parseInt(form.obstetricalHistory.p, 10) : null,
          full_term: form.obstetricalHistory?.fullTerm ? parseInt(form.obstetricalHistory.fullTerm, 10) : null,
          premature: form.obstetricalHistory?.premature ? parseInt(form.obstetricalHistory.premature, 10) : null,
          abortion: form.obstetricalHistory?.abortion ? parseInt(form.obstetricalHistory.abortion, 10) : null,
          living: form.obstetricalHistory?.living ? parseInt(form.obstetricalHistory.living, 10) : null,
          last_delivery_date: form.obstetricalHistory?.lastDeliveryDate || null,
          last_delivery_type: form.obstetricalHistory?.lastDeliveryType || null,
          last_menstrual_period: form.obstetricalHistory?.lastMens || null,
          previous_menstrual_period: form.obstetricalHistory?.prevMens || null,
          menstrual_flow: form.obstetricalHistory?.flow || null,
          dysmenorrhea: form.obstetricalHistory?.dysmenorrhea || false,
          hydatidiform_mole: form.obstetricalHistory?.mole || false,
          ectopic_pregnancy: form.obstetricalHistory?.ectopic || false
        },
        sti_risk: {
          abnormal_discharge: form.stiRisk?.discharge || false,
          discharge_from: form.stiRisk?.dischargeFrom || null,
          genital_sores: form.stiRisk?.sores || false,
          genital_pain: form.stiRisk?.pain || false,
          past_treatment: form.stiRisk?.pastTreatment || false,
          hiv_positive: form.stiRisk?.hiv || false
        },
        vaw_risk: {
          relationship_issues: form.vawRisk?.relationship || false,
          family_disapproval: form.vawRisk?.disapproval || false,
          violence_experience: form.vawRisk?.violence || false,
          referred_to: form.vawRisk?.referredTo || null,
          referred_other: form.vawRisk?.referredOther || null
        },
        physical_exam: {
          weight: form.physicalExam?.weight ? parseFloat(form.physicalExam.weight) : null,
          height: form.physicalExam?.height ? parseFloat(form.physicalExam.height) : null,
          blood_pressure: form.physicalExam?.bp || null,
          pulse_rate: form.physicalExam?.pulse || null,
          skin: form.physicalExam?.skin || null,
          conjunctiva: form.physicalExam?.conjunctiva || null,
          neck: form.physicalExam?.neck || null,
          breast: form.physicalExam?.breast || null,
          abdomen: form.physicalExam?.abdomen || null,
          extremities: form.physicalExam?.extremities || null,
          pelvic_exam: form.physicalExam?.pelvic?.exam || null,
          cervical_abnormalities: form.physicalExam?.pelvic?.cervicalAbnormalities || null,
          cervical_consistency: form.physicalExam?.pelvic?.cervicalConsistency || null,
          cervical_tenderness: form.physicalExam?.pelvic?.cervicalTenderness || null,
          adnexal: form.physicalExam?.pelvic?.adnexal || null,
          uterine_position: form.physicalExam?.pelvic?.uterinePosition || null,
          uterine_depth: form.physicalExam?.pelvic?.uterineDepth ? 
            (typeof form.physicalExam.pelvic.uterineDepth === 'string' ? 
              parseFloat(form.physicalExam.pelvic.uterineDepth) : 
              form.physicalExam.pelvic.uterineDepth) : null
        },
        acknowledgement: {
          selected_method: form.acknowledgement?.selectedMethod || null,
          other_method: form.acknowledgement?.otherMethod || null,
          consent_date: form.acknowledgement?.consentDate || null,
          patient_email: form.acknowledgement?.patientEmail || null,
          is_wra: form.acknowledgement?.isWRA || false,
          signature: form.acknowledgement?.signature || null,
          wra_consent_date: form.acknowledgement?.wraConsentDate || null,
          next_schedule_date: form.acknowledgement?.nextScheduleDate || null
        },
        patient_email: form.acknowledgement?.patientEmail || null
      };

      console.log('Form data prepared, sending to server...');
      console.log('Endpoint:', `/v1/family-planning-records/${id}`);
      console.log('Request data:', JSON.stringify(formData, null, 2));
      
      try {
        // Use the service to update the record
        const response = await api.put(`/v1/family-planning-records/${id}`, formData, {
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          timeout: 30000, // 30 seconds timeout
        });
        
        console.log('Form submission successful - Status:', response.status);
        console.log('Response data:', response.data);
        
        Alert.alert(
          'Success', 
          'Family planning record has been updated successfully!',
          [
            {
              text: 'OK',
              onPress: () => {
                router.back();
              },
            },
          ]
        );
      } catch (apiError) {
        console.error('API Error details:', {
          message: apiError.message,
          response: apiError.response?.data,
          status: apiError.response?.status,
          headers: apiError.response?.headers,
          request: apiError.request,
        });
        throw apiError; // Re-throw to be caught by the outer catch
      }
      
    } catch (error) {
      console.error('Submission error details:', {
        name: error.name,
        message: error.message,
        code: error.code,
        config: {
          url: error.config?.url,
          method: error.config?.method,
          data: error.config?.data,
          headers: error.config?.headers,
        },
        response: {
          status: error.response?.status,
          statusText: error.response?.statusText,
          data: error.response?.data,
          headers: error.response?.headers,
        },
        stack: error.stack,
      });
      
      // Format error message
      let errorMessage = 'Failed to submit form. Please try again.';
      let errorDetails = '';
      
      if (error.response?.status === 500) {
        errorMessage = 'Server error. Please try again later or contact support.';
        errorDetails = 'The server encountered an internal error. Our team has been notified.';
      } else if (error.code === 'ECONNABORTED') {
        errorMessage = 'Request timed out.';
        errorDetails = 'Please check your internet connection and try again.';
      } else if (!error.response) {
        errorMessage = 'Network error';
        errorDetails = 'Unable to connect to the server. Please check your internet connection.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.errors) {
        // Handle validation errors
        const validationErrors = Object.values(error.response.data.errors).flat();
        errorMessage = 'Validation error';
        errorDetails = validationErrors.join('\n');
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      console.log('Displaying error to user:', { errorMessage, errorDetails });
      
      // Show detailed error alert
      Alert.alert(
        'Error',
        `${errorMessage}${errorDetails ? '\n\n' + errorDetails : ''}`,
        [{ text: 'OK' }]
      );
      
      // Set error state for form display
      setError(`${errorMessage}${errorDetails ? ' - ' + errorDetails : ''}`);
      
      // If unauthorized, redirect to login after a delay
      if (error.response?.status === 401) {
        console.log('Unauthorized - redirecting to login...');
        setTimeout(() => {
          router.replace('/login');
        }, 2000);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text>Loading record...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.keyboardAvoidingView}
    >
      <ScrollView 
        ref={scrollViewRef}
        style={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.header}>Edit Family Planning Record</Text>

        {/* 1. Client Information */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('clientInfo')}
        >
          <Text style={styles.sectionHeaderText}>1. Client Information</Text>
          <Text>{activeSections.clientInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.clientInfo && (
          <View style={styles.sectionContent}>
            <View style={styles.nameRow}>
              <View style={[styles.inputContainer, { flex: 3 }]}>
                <Text style={styles.label}>Last Name</Text>
                <TextInput 
                  placeholder="Enter last name" 
                  style={styles.input}
                  value={form.clientLastName} 
                  onChangeText={text => handleInputChange('clientLastName', text)}
                />
              </View>
              <View style={[styles.inputContainer, { flex: 3 }]}>
                <Text style={styles.label}>First Name</Text>
                <TextInput 
                  placeholder="Enter first name" 
                  style={styles.input}
                  value={form.clientFirstName} 
                  onChangeText={text => handleInputChange('clientFirstName', text)}
                />
              </View>
              <View style={[styles.inputContainer, { flex: 1 }]}>
                <Text style={styles.label}>M.I.</Text>
                <TextInput 
                  placeholder="MI" 
                  style={styles.input}
                  maxLength={1}
                  value={form.clientMI} 
                  onChangeText={text => handleInputChange('clientMI', text)}
                />
              </View>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Date of Birth</Text>
              <TouchableOpacity onPress={() => showDatepicker('birthDate')}>
                <TextInput 
                  placeholder="Select birth date" 
                  style={styles.input}
                  value={form.birthDate} 
                  editable={false}
                />
              </TouchableOpacity>
            </View>

            {showDatePicker && dateField === 'birthDate' && Platform.OS === 'ios' && (
              <View style={styles.datePickerContainer}>
                <DateTimePicker
                  value={selectedDate}
                  mode="date"
                  display="spinner"
                  onChange={handleDateChange}
                  maximumDate={new Date()}
                />
                <TouchableOpacity
                  style={styles.datePickerButton}
                  onPress={() => setShowDatePicker(false)}
                >
                  <Text style={styles.datePickerButtonText}>Done</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Age</Text>
              <TextInput 
                placeholder="Enter age" 
                style={styles.input}
                keyboardType='numeric'
                value={form.age} 
                onChangeText={text => handleInputChange('age', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Educational Attainment</Text>
              <Picker
                selectedValue={form.education}
                onValueChange={(itemValue) => handleInputChange('education', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select education level" value="" />
                <Picker.Item label="No formal education" value="none" />
                <Picker.Item label="Elementary" value="Elementary" />
                <Picker.Item label="High School" value="High School" />
                <Picker.Item label="Vocational" value="Vocational" />
                <Picker.Item label="College" value="College" />
                <Picker.Item label="Post-graduate" value="Post Graduate" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Occupation</Text>
              <TextInput 
                placeholder="Enter occupation" 
                style={styles.input}
                value={form.occupation} 
                onChangeText={text => handleInputChange('occupation', text)}
              />
            </View>
          </View>
        )}

        {/* 2. Address Information */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('addressInfo')}
        >
          <Text style={styles.sectionHeaderText}>2. Address Information</Text>
          <Text>{activeSections.addressInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.addressInfo && (
          <View style={styles.sectionContent}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Purok No.</Text>
              <TextInput 
                placeholder="Enter purok number" 
                style={styles.input}
                value={form.address.purok} 
                onChangeText={text => handleNestedChange('address', 'purok', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Street</Text>
              <TextInput 
                placeholder="Enter street" 
                style={styles.input}
                value={form.address.street} 
                onChangeText={text => handleNestedChange('address', 'street', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Barangay</Text>
              <Picker
                selectedValue={form.address.barangay}
                onValueChange={(itemValue) => handleNestedChange('address', 'barangay', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select Barangay" value="" />
                <Picker.Item label="San Francisco" value="San Francisco" />
                <Picker.Item label="Other" value="Other" />
              </Picker>
              {form.address.barangay === 'Other' && (
                <TextInput 
                  placeholder="Specify barangay" 
                  style={[styles.input, { marginTop: 8 }]}
                  value={form.address.otherBarangay} 
                  onChangeText={text => handleNestedChange('address', 'otherBarangay', text)}
                />
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Municipality/City</Text>
              <Picker
                selectedValue={form.address.municipality}
                onValueChange={(itemValue) => handleNestedChange('address', 'municipality', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select Municipality/City" value="" />
                <Picker.Item label="Panabo" value="Panabo" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Province</Text>
              <Picker
                selectedValue={form.address.province}
                onValueChange={(itemValue) => handleNestedChange('address', 'province', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select Province" value="" />
                <Picker.Item label="Davao del Norte" value="Davao del Norte" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Contact No.</Text>
              <TextInput 
                placeholder="Enter contact number" 
                style={styles.input}
                keyboardType='phone-pad'
                value={form.contactNo} 
                onChangeText={text => handleInputChange('contactNo', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Civil Status</Text>
              <Picker
                selectedValue={form.civilStatus}
                onValueChange={(itemValue) => handleInputChange('civilStatus', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select civil status" value="" />
                <Picker.Item label="Single" value="Single" />
                <Picker.Item label="Live-in" value="Live-in" />
                <Picker.Item label="Married" value="Married" />
                <Picker.Item label="Widowed" value="Widowed" />
                <Picker.Item label="Separated" value="Separated" />
                <Picker.Item label="Divorced" value="Divorced" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Religion</Text>
              <TextInput 
                placeholder="Enter religion" 
                style={styles.input}
                value={form.religion} 
                onChangeText={text => handleInputChange('religion', text)}
              />
            </View>
          </View>
        )}

       {/* 3. Spouse Information - Only show if not Single, Widowed, Separated, or Divorced */}
        {!["Single", "Widowed", "Separated", "Divorced"].includes(form.civilStatus) && (
          <>
            <TouchableOpacity 
              style={styles.sectionHeader}
              onPress={() => toggleSection('spouseInfo')}
            >
              <Text style={styles.sectionHeaderText}>3. Spouse Information</Text>
              <Text>{activeSections.spouseInfo ? '−' : '+'}</Text>
            </TouchableOpacity>
            {activeSections.spouseInfo && (
              <View style={styles.sectionContent}>
                <View style={styles.nameRow}>
                  <View style={[styles.inputContainer, { flex: 3 }]}>
                    <Text style={styles.label}>Last Name</Text>
                    <TextInput 
                      placeholder="Enter last name" 
                      style={styles.input}
                      value={form.spouseLastName} 
                      onChangeText={text => handleInputChange('spouseLastName', text)}
                    />
                  </View>
                  <View style={[styles.inputContainer, { flex: 3 }]}>
                    <Text style={styles.label}>First Name</Text>
                    <TextInput 
                      placeholder="Enter first name" 
                      style={styles.input}
                      value={form.spouseFirstName} 
                      onChangeText={text => handleInputChange('spouseFirstName', text)}
                    />
                  </View>
                  <View style={[styles.inputContainer, { flex: 1 }]}>
                    <Text style={styles.label}>M.I.</Text>
                    <TextInput 
                      placeholder="MI" 
                      style={styles.input}
                      maxLength={1}
                      value={form.spouseMI} 
                      onChangeText={text => handleInputChange('spouseMI', text)}
                    />
                  </View>
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Date of Birth</Text>
                  <TouchableOpacity onPress={() => showDatepicker('spouseDOB')}>
                    <TextInput 
                      placeholder="Select birth date" 
                      style={styles.input}
                      value={form.spouseDOB} 
                      editable={false}
                    />
                  </TouchableOpacity>
                </View>

                {showDatePicker && dateField === 'spouseDOB' && Platform.OS === 'ios' && (
                  <View style={styles.datePickerContainer}>
                    <DateTimePicker
                      value={selectedDate}
                      mode="date"
                      display="spinner"
                      onChange={handleDateChange}
                      maximumDate={new Date()}
                    />
                    <TouchableOpacity
                      style={styles.datePickerButton}
                      onPress={() => setShowDatePicker(false)}
                    >
                      <Text style={styles.datePickerButtonText}>Done</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Age</Text>
                  <TextInput 
                    placeholder="Enter age" 
                    style={styles.input}
                    keyboardType='numeric'
                    value={form.spouseAge} 
                    onChangeText={text => handleInputChange('spouseAge', text)}
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Occupation</Text>
                  <TextInput 
                    placeholder="Enter occupation" 
                    style={styles.input}
                    value={form.spouseOccupation} 
                    onChangeText={text => handleInputChange('spouseOccupation', text)}
                  />
                </View>
              </View>
            )}
          </>
        )}

        {/* 4. Reproductive Details */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('reproductiveInfo')}
        >
          <Text style={styles.sectionHeaderText}>4. Reproductive Details</Text>
          <Text>{activeSections.reproductiveInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.reproductiveInfo && (
          <View style={styles.sectionContent}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Number of Living Children</Text>
              <TextInput 
                placeholder="Enter number" 
                style={styles.input}
                keyboardType='numeric'
                value={form.livingChildren} 
                onChangeText={text => handleInputChange('livingChildren', text)}
              />
            </View>

            {renderToggleSwitch(
              'Plan to Have More Children?',
              form.wantsMoreChildren,
              (value) => handleInputChange('wantsMoreChildren', value)
            )}

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Average Monthly Income (PHP)</Text>
              <TextInput 
                placeholder="Enter amount" 
                style={styles.input}
                keyboardType='numeric'
                value={form.income} 
                onChangeText={text => handleInputChange('income', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Type of Client</Text>
              <Picker
                selectedValue={form.clientType}
                onValueChange={(itemValue) => handleInputChange('clientType', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select client type" value="" />
                <Picker.Item label="New Acceptor" value="New Acceptor" />
                <Picker.Item label="Current User" value="Current User" />
                <Picker.Item label="Non-User" value="Non-User" />
              </Picker>
            </View>

            {form.clientType === 'New Acceptor' && (
              <>
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Reason for Family Planning</Text>
                  <Picker
                    selectedValue={form.reasonForFP}
                    onValueChange={(itemValue) => handleInputChange('reasonForFP', itemValue)}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select reason" value="" />
                    <Picker.Item label="Spacing" value="Spacing" />
                    <Picker.Item label="Limiting" value="Limiting" />
                    <Picker.Item label="Others" value="Others" />
                  </Picker>
                </View>

                {form.reasonForFP === 'Others' && (
                  <View style={styles.inputContainer}>
                    <Text style={styles.label}>Specify Other Reason</Text>
                    <TextInput 
                      placeholder="Enter reason" 
                      style={styles.input}
                      value={form.reasonOtherText} 
                      onChangeText={text => handleInputChange('reasonOtherText', text)}
                    />
                  </View>
                )}
              </>
            )}

            {form.clientType === 'Current User' && (
              <>
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Current User Status</Text>
                  <Picker
                    selectedValue={form.currentUserStatus}
                    onValueChange={(itemValue) => handleInputChange('currentUserStatus', itemValue)}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select status" value="" />
                    <Picker.Item label="Changing Method" value="Changing Method" />
                    <Picker.Item label="Change Clinic" value="Change Clinic" />
                    <Picker.Item label="Dropout Restart" value="Dropout Restart" />
                  </Picker>
                </View>

                {form.currentUserStatus === 'Changing Method' && (
                  <>
                    <View style={styles.inputContainer}>
                      <Text style={styles.label}>Reason for Changing Method</Text>
                      <Picker
                        selectedValue={form.changeMethodReason}
                        onValueChange={(itemValue) => handleInputChange('changeMethodReason', itemValue)}
                        style={styles.picker}
                      >
                        <Picker.Item label="Select reason" value="" />
                        <Picker.Item label="Medical Condition" value="Medical Condition" />
                        <Picker.Item label="Side Effect" value="Side Effect" />
                      </Picker>
                    </View>

                    {form.changeMethodReason === 'Side Effect' && (
                      <View style={styles.inputContainer}>
                        <Text style={styles.label}>Describe Side Effect</Text>
                        <TextInput 
                          placeholder="Enter details" 
                          style={styles.input}
                          value={form.changeMethodOtherText} 
                          onChangeText={text => handleInputChange('changeMethodOtherText', text)}
                        />
                      </View>
                    )}

                    <View style={styles.inputContainer}>
                      <Text style={styles.label}>Current Method Used</Text>
                      <Picker
                        selectedValue={form.currentMethod}
                        onValueChange={(itemValue) => handleInputChange('currentMethod', itemValue)}
                        style={styles.picker}
                      >
                        <Picker.Item label="Select method" value="" />
                        <Picker.Item label="COC" value="COC" />
                        <Picker.Item label="POP" value="POP" />
                        <Picker.Item label="Injectable" value="INJECTABLE" />
                        <Picker.Item label="Implant" value="IMPLANT" />
                        <Picker.Item label="IUD" value="IUD" />
                        <Picker.Item label="Condom" value="CONDOM" />
                        <Picker.Item label="BOM/CMM" value="BOM/CMM" />
                        <Picker.Item label="BBT" value="BBT" />
                        <Picker.Item label="STM" value="STM" />
                        <Picker.Item label="SDM" value="SDM" />
                        <Picker.Item label="LAM" value="LAM" />
                        <Picker.Item label="Others" value="others" />
                      </Picker>
                    </View>

                    {form.currentMethod.toLowerCase() === 'others' && (
                      <View style={styles.inputContainer}>
                        <Text style={styles.label}>Specify Other Method</Text>
                        <TextInput 
                          placeholder="Enter method" 
                          style={styles.input}
                          value={form.methodOtherText} 
                          onChangeText={text => handleInputChange('methodOtherText', text)}
                        />
                      </View>
                    )}
                  </>
                )}
              </>
            )}
          </View>
        )}

        {/* 5. Medical History */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('medicalInfo')}
        >
          <Text style={styles.sectionHeaderText}>5. Medical History</Text>
          <Text>{activeSections.medicalInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.medicalInfo && (
          <View style={styles.sectionContent}>
            <Text style={styles.subsectionTitle}>Does the client have any of the following?</Text>
            
            {renderToggleSwitch(
              'Severe headaches/migraine',
              form.medicalHistory.headaches,
              (value) => handleToggleChange('medicalHistory', 'headaches', value)
            )}

            {renderToggleSwitch(
              'History of stroke/heart attack/hypertension',
              form.medicalHistory.stroke,
              (value) => handleToggleChange('medicalHistory', 'stroke', value)
            )}

            {renderToggleSwitch(
              'Non-traumatic hematoma/frequent bruising or gum bleeding',
              form.medicalHistory.bruising,
              (value) => handleToggleChange('medicalHistory', 'bruising', value)
            )}

            {renderToggleSwitch(
              'Current or history of breast cancer/breast mass',
              form.medicalHistory.breastCancer,
              (value) => handleToggleChange('medicalHistory', 'breastCancer', value)
            )}

            {renderToggleSwitch(
              'Severe chest pain',
              form.medicalHistory.chestPain,
              (value) => handleToggleChange('medicalHistory', 'chestPain', value)
            )}

            {renderToggleSwitch(
              'Cough for more than 14 days',
              form.medicalHistory.cough14days,
              (value) => handleToggleChange('medicalHistory', 'cough14days', value)
            )}

            {renderToggleSwitch(
              'Jaundice',
              form.medicalHistory.jaundice,
              (value) => handleToggleChange('medicalHistory', 'jaundice', value)
            )}

            {renderToggleSwitch(
              'Unexplained vaginal bleeding',
              form.medicalHistory.vaginalBleeding,
              (value) => handleToggleChange('medicalHistory', 'vaginalBleeding', value)
            )}

            {renderToggleSwitch(
              'Abnormal vaginal discharge',
              form.medicalHistory.vaginalDischarge,
              (value) => handleToggleChange('medicalHistory', 'vaginalDischarge', value)
            )}

            {renderToggleSwitch(
              'Intake of phenobarbital (anti-seizure)',
              form.medicalHistory.phenobarbital,
              (value) => handleToggleChange('medicalHistory', 'phenobarbital', value)
            )}

            {renderToggleSwitch(
              'Intake of rifampicin (anti-TB)',
              form.medicalHistory.rifampicin,
              (value) => handleToggleChange('medicalHistory', 'rifampicin', value)
            )}

            {renderToggleSwitch(
              'Is the client smoker?',
              form.medicalHistory.smoker,
              (value) => handleToggleChange('medicalHistory', 'smoker', value)
            )}

            {renderToggleSwitch(
              'With disability?',
              form.medicalHistory.disability,
              (value) => handleToggleChange('medicalHistory', 'disability', value)
            )}

            {form.medicalHistory.disability && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Please specify disability</Text>
                <TextInput 
                  placeholder="Enter disability details" 
                  style={styles.input}
                  value={form.medicalHistory.disabilityDetails} 
                  onChangeText={text => handleNestedChange('medicalHistory', 'disabilityDetails', text)}
                />
              </View>
            )}
          </View>
        )}

        {/* 6. Obstetrical History */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('obstetricalInfo')}
        >
          <Text style={styles.sectionHeaderText}>6. Obstetrical History</Text>
          <Text>{activeSections.obstetricalInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.obstetricalInfo && (
          <View style={styles.sectionContent}>
            <Text style={styles.subsectionTitle}>Number of Pregnancy</Text>
            
            <View style={styles.numberRow}>
              <View style={styles.numberInputContainer}>
                <Text style={styles.label}>G</Text>
                <TextInput 
                  placeholder="G" 
                  style={styles.numberInput}
                  keyboardType='numeric'
                  value={form.obstetricalHistory.g} 
                  onChangeText={text => handleNestedChange('obstetricalHistory', 'g', text)}
                />
              </View>
              <View style={styles.numberInputContainer}>
                <Text style={styles.label}>P</Text>
                <TextInput 
                  placeholder="P" 
                  style={styles.numberInput}
                  keyboardType='numeric'
                  value={form.obstetricalHistory.p} 
                  onChangeText={text => handleNestedChange('obstetricalHistory', 'p', text)}
                />
              </View>
            </View>

            <View style={styles.numberRow}>
              <View style={styles.numberInputContainer}>
                <Text style={styles.label}>Full Term</Text>
                <TextInput 
                  placeholder="FT" 
                  style={styles.numberInput}
                  keyboardType='numeric'
                  value={form.obstetricalHistory.fullTerm} 
                  onChangeText={text => handleNestedChange('obstetricalHistory', 'fullTerm', text)}
                />
              </View>
              <View style={styles.numberInputContainer}>
                <Text style={styles.label}>Premature</Text>
                <TextInput 
                  placeholder="Prem" 
                  style={styles.numberInput}
                  keyboardType='numeric'
                  value={form.obstetricalHistory.premature} 
                  onChangeText={text => handleNestedChange('obstetricalHistory', 'premature', text)}
                />
              </View>
            </View>

            <View style={styles.numberRow}>
              <View style={styles.numberInputContainer}>
                <Text style={styles.label}>Abortion</Text>
                <TextInput 
                  placeholder="Ab" 
                  style={styles.numberInput}
                  keyboardType='numeric'
                  value={form.obstetricalHistory.abortion} 
                  onChangeText={text => handleNestedChange('obstetricalHistory', 'abortion', text)}
                />
              </View>
              <View style={styles.numberInputContainer}>
                <Text style={styles.label}>Living Children</Text>
                <TextInput 
                  placeholder="Living" 
                  style={styles.numberInput}
                  keyboardType='numeric'
                  value={form.obstetricalHistory.living} 
                  onChangeText={text => handleNestedChange('obstetricalHistory', 'living', text)}
                />
              </View>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Date of Last Delivery</Text>
              <TouchableOpacity onPress={() => showDatepicker('lastDeliveryDate')}>
                <TextInput 
                  placeholder="MM/DD/YYYY" 
                  style={styles.input}
                  value={form.obstetricalHistory.lastDeliveryDate} 
                  editable={false}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Type of Last Delivery</Text>
              <Picker
                selectedValue={form.obstetricalHistory.lastDeliveryType}
                onValueChange={(itemValue) => handleNestedChange('obstetricalHistory', 'lastDeliveryType', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select delivery type" value="" />
                <Picker.Item label="Vaginal" value="vaginal" />
                <Picker.Item label="Cesarean Section" value="cesarean" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Last Menstrual Period</Text>
              <TouchableOpacity onPress={() => showDatepicker('lastMens')}>
                <TextInput 
                  placeholder="MM/DD/YYYY" 
                  style={styles.input}
                  value={form.obstetricalHistory.lastMens} 
                  editable={false}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Previous Menstrual Period</Text>
              <TouchableOpacity onPress={() => showDatepicker('prevMens')}>
                <TextInput 
                  placeholder="MM/DD/YYYY" 
                  style={styles.input}
                  value={form.obstetricalHistory.prevMens} 
                  editable={false}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Menstrual Flow</Text>
              <Picker
                selectedValue={form.obstetricalHistory.flow}
                onValueChange={(itemValue) => handleNestedChange('obstetricalHistory', 'flow', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select menstrual flow" value="" />
                <Picker.Item label="Scanty (1-2 pads per day)" value="scanty" />
                <Picker.Item label="Moderate (3-5 pads per day)" value="moderate" />
                <Picker.Item label="Heavy (>5 pads per day)" value="heavy" />
              </Picker>
            </View>

            {renderToggleSwitch(
              'Dysmenorrhea',
              form.obstetricalHistory.dysmenorrhea,
              (value) => handleToggleChange('obstetricalHistory', 'dysmenorrhea', value)
            )}

            {renderToggleSwitch(
              'Hydatidiform mole (within the last 12 months)',
              form.obstetricalHistory.mole,
              (value) => handleToggleChange('obstetricalHistory', 'mole', value)
            )}

            {renderToggleSwitch(
              'History of ectopic pregnancy',
              form.obstetricalHistory.ectopic,
              (value) => handleToggleChange('obstetricalHistory', 'ectopic', value)
            )}
          </View>
        )}

        {/* 7. STI Risk Assessment */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('stiInfo')}
        >
          <Text style={styles.sectionHeaderText}>7. STI Risk Assessment</Text>
          <Text>{activeSections.stiInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.stiInfo && (
          <View style={styles.sectionContent}>
            <Text style={styles.subsectionTitle}>Does the client or the client's partner have any of the following?</Text>
            
            {renderToggleSwitch(
              'Abnormal discharge from the genital area',
              form.stiRisk.discharge,
              (value) => handleToggleChange('stiRisk', 'discharge', value)
            )}

            {form.stiRisk.discharge && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>If yes, indicate from:</Text>
                <Picker
                  selectedValue={form.stiRisk.dischargeFrom}
                  onValueChange={(itemValue) => handleNestedChange('stiRisk', 'dischargeFrom', itemValue)}
                  style={styles.picker}
                >
                  <Picker.Item label="Select area" value="" />
                  <Picker.Item label="Vagina" value="vagina" />
                  <Picker.Item label="Penis" value="penis" />
                </Picker>
              </View>
            )}

            {renderToggleSwitch(
              'Sores or ulcers in the genital area',
              form.stiRisk.sores,
              (value) => handleToggleChange('stiRisk', 'sores', value)
            )}

            {renderToggleSwitch(
              'Pain or burning sensation in the genital area',
              form.stiRisk.pain,
              (value) => handleToggleChange('stiRisk', 'pain', value)
            )}

            {renderToggleSwitch(
              'History of treatment for sexually transmitted infections',
              form.stiRisk.pastTreatment,
              (value) => handleToggleChange('stiRisk', 'pastTreatment', value)
            )}

            {renderToggleSwitch(
              'HIV/AIDS/Pelvic Inflammatory Disease',
              form.stiRisk.hiv,
              (value) => handleToggleChange('stiRisk', 'hiv', value)
            )}
          </View>
        )}

        {/* 8. VAW Risk Assessment */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('vawInfo')}
        >
          <Text style={styles.sectionHeaderText}>8. VAW Risk Assessment</Text>
          <Text>{activeSections.vawInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.vawInfo && (
          <View style={styles.sectionContent}>
            {renderToggleSwitch(
              'Unpleasant relationship with partner',
              form.vawRisk.relationship,
              (value) => handleToggleChange('vawRisk', 'relationship', value)
            )}

            {renderToggleSwitch(
              'Partner does not approve of the visit to FP clinic',
              form.vawRisk.disapproval,
              (value) => handleToggleChange('vawRisk', 'disapproval', value)
            )}

            {renderToggleSwitch(
              'History of domestic violence or VAW',
              form.vawRisk.violence,
              (value) => handleToggleChange('vawRisk', 'violence', value)
            )}

            {form.vawRisk.violence && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Referred to:</Text>
                <Picker
                  selectedValue={form.vawRisk.referredTo}
                  onValueChange={(itemValue) => handleNestedChange('vawRisk', 'referredTo', itemValue)}
                  style={styles.picker}
                >
                  <Picker.Item label="Select referral" value="" />
                  <Picker.Item label="DSWD" value="dswd" />
                  <Picker.Item label="WCPU" value="wcpu" />
                  <Picker.Item label="NGO" value="ngo" />
                  <Picker.Item label="Others" value="others" />
                </Picker>
              </View>
            )}

            {form.vawRisk.referredTo === 'others' && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Specify other referral:</Text>
                <TextInput 
                  placeholder="Enter referral details" 
                  style={styles.input}
                  value={form.vawRisk.referredOther} 
                  onChangeText={text => handleNestedChange('vawRisk', 'referredOther', text)}
                />
              </View>
            )}
          </View>
        )}

        {/* 9. Physical Examination */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('physicalExamInfo')}
        >
          <Text style={styles.sectionHeaderText}>9. Physical Examination</Text>
          <Text>{activeSections.physicalExamInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.physicalExamInfo && (
          <View style={styles.sectionContent}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Weight (kg)</Text>
              <TextInput 
                placeholder="Enter weight" 
                style={styles.input}
                keyboardType='numeric'
                value={form.physicalExam.weight} 
                onChangeText={text => handleNestedChange('physicalExam', 'weight', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Height (cm)</Text>
              <TextInput 
                placeholder="Enter height" 
                style={styles.input}
                keyboardType='numeric'
                value={form.physicalExam.height} 
                onChangeText={text => handleNestedChange('physicalExam', 'height', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Blood Pressure (mmHg)</Text>
              <TextInput 
                placeholder="Enter BP (e.g., 120/80)" 
                style={styles.input}
                value={form.physicalExam.bp} 
                onChangeText={text => handleNestedChange('physicalExam', 'bp', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Pulse Rate (bpm)</Text>
              <TextInput 
                placeholder="Enter pulse rate" 
                style={styles.input}
                keyboardType='numeric'
                value={form.physicalExam.pulse} 
                onChangeText={text => handleNestedChange('physicalExam', 'pulse', text)}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Skin</Text>
              <Picker
                selectedValue={form.physicalExam.skin}
                onValueChange={(itemValue) => handleNestedChange('physicalExam', 'skin', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select skin condition" value="" />
                <Picker.Item label="Normal" value="normal" />
                <Picker.Item label="Pale" value="pale" />
                <Picker.Item label="Yellowish" value="yellowish" />
                <Picker.Item label="Hematoma" value="hematoma" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Conjunctiva</Text>
              <Picker
                selectedValue={form.physicalExam.conjunctiva}
                onValueChange={(itemValue) => handleNestedChange('physicalExam', 'conjunctiva', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select conjunctiva condition" value="" />
                <Picker.Item label="Normal" value="normal" />
                <Picker.Item label="Pale" value="pale" />
                <Picker.Item label="Yellowish" value="yellowish" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Neck</Text>
              <Picker
                selectedValue={form.physicalExam.neck}
                onValueChange={(itemValue) => handleNestedChange('physicalExam', 'neck', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select neck condition" value="" />
                <Picker.Item label="Normal" value="normal" />
                <Picker.Item label="Neck mass" value="mass" />
                <Picker.Item label="Enlarged lymph nodes" value="lymph_nodes" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Breast</Text>
              <Picker
                selectedValue={form.physicalExam.breast}
                onValueChange={(itemValue) => handleNestedChange('physicalExam', 'breast', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select breast condition" value="" />
                <Picker.Item label="Normal" value="normal" />
                <Picker.Item label="Mass" value="mass" />
                <Picker.Item label="Nipple discharge" value="discharge" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Abdomen</Text>
              <Picker
                selectedValue={form.physicalExam.abdomen}
                onValueChange={(itemValue) => handleNestedChange('physicalExam', 'abdomen', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select abdomen condition" value="" />
                <Picker.Item label="Normal" value="normal" />
                <Picker.Item label="Abdominal mass" value="mass" />
                <Picker.Item label="Varicosities" value="varicosities" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Extremities</Text>
              <Picker
                selectedValue={form.physicalExam.extremities}
                onValueChange={(itemValue) => handleNestedChange('physicalExam', 'extremities', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select extremities condition" value="" />
                <Picker.Item label="Normal" value="normal" />
                <Picker.Item label="Edema" value="edema" />
                <Picker.Item label="Varicosities" value="varicosities" />
              </Picker>
            </View>

            {form.clientType === 'current_user' && form.currentUserStatus === 'changing_method' && form.currentMethod === 'IUD' && (
              <>
                <Text style={styles.subsectionTitle}>Pelvic Examination (for IUD acceptors)</Text>
                
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Pelvic Exam</Text>
                  <Picker
                    selectedValue={form.physicalExam?.pelvic?.exam || ''}
                    onValueChange={(itemValue) => handleNestedChange('physicalExam', 'pelvic', itemValue, 'exam')}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select pelvic exam result" value="" />
                    <Picker.Item label="Normal" value="normal" />
                    <Picker.Item label="Mass" value="mass" />
                    <Picker.Item label="Abnormal discharge" value="discharge" />
                  </Picker>
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Cervical Abnormalities</Text>
                  <Picker
                    selectedValue={form.physicalExam?.pelvic?.cervicalAbnormalities || ''}
                    onValueChange={(itemValue) => handleNestedChange('physicalExam', 'pelvic', itemValue, 'cervicalAbnormalities')}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select cervical abnormalities" value="" />
                    <Picker.Item label="None" value="none" />
                    <Picker.Item label="Warts" value="warts" />
                    <Picker.Item label="Polyp or cyst" value="polyp_cyst" />
                    <Picker.Item label="Inflammation or erosion" value="inflammation" />
                    <Picker.Item label="Bloody discharge" value="bloody_discharge" />
                  </Picker>
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Cervical Consistency</Text>
                  <Picker
                    selectedValue={form.physicalExam?.pelvic?.cervicalConsistency || ''}
                    onValueChange={(itemValue) => handleNestedChange('physicalExam', 'pelvic', itemValue, 'cervicalConsistency')}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select cervical consistency" value="" />
                    <Picker.Item label="Firm" value="firm" />
                    <Picker.Item label="Soft" value="soft" />
                  </Picker>
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Cervical Tenderness</Text>
                  <Picker
                    selectedValue={form.physicalExam?.pelvic?.cervicalTenderness || ''}
                    onValueChange={(itemValue) => handleNestedChange('physicalExam', 'pelvic', itemValue, 'cervicalTenderness')}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select cervical tenderness" value="" />
                    <Picker.Item label="None" value="none" />
                    <Picker.Item label="Mild" value="mild" />
                    <Picker.Item label="Moderate" value="moderate" />
                    <Picker.Item label="Severe" value="severe" />
                  </Picker>
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Adnexal Mass/Tenderness</Text>
                  <Picker
                    selectedValue={form.physicalExam?.pelvic?.adnexal || ''}
                    onValueChange={(itemValue) => handleNestedChange('physicalExam', 'pelvic', itemValue, 'adnexal')}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select adnexal findings" value="" />
                    <Picker.Item label="None" value="none" />
                    <Picker.Item label="Mass" value="mass" />
                    <Picker.Item label="Tenderness" value="tenderness" />
                    <Picker.Item label="Both" value="both" />
                  </Picker>
                </View>
              </>
            )}

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Uterine Position</Text>
              <Picker
                selectedValue={form.physicalExam?.pelvic?.uterinePosition || ''}
                onValueChange={(itemValue) => handleNestedChange('physicalExam', 'pelvic', itemValue, 'uterinePosition')}
                style={styles.picker}
              >
                <Picker.Item label="Select uterine position" value="" />
                <Picker.Item label="Mid" value="mid" />
                <Picker.Item label="Anteflexed" value="anteflexed" />
                <Picker.Item label="Retroflexed" value="retroflexed" />
              </Picker>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Uterine Depth (cm)</Text>
              <TextInput 
                placeholder="Enter uterine depth" 
                style={styles.input}
                keyboardType='numeric'
                value={form.physicalExam?.pelvic?.uterineDepth || ''} 
                onChangeText={text => handleNestedChange('physicalExam', 'pelvic', text, 'uterineDepth')}
              />
            </View>
          </View>
        )}

        {/* 10. Acknowledgement */}
        <TouchableOpacity 
          style={styles.sectionHeader}
          onPress={() => toggleSection('acknowledgementInfo')}
        >
          <Text style={styles.sectionHeaderText}>10. Acknowledgement</Text>
          <Text>{activeSections.acknowledgementInfo ? '−' : '+'}</Text>
        </TouchableOpacity>
        {activeSections.acknowledgementInfo && (
          <View style={styles.sectionContent}>
            <Text style={styles.acknowledgementText}>
              This is to certify that the physician/nurse/midwife of the clinic has fully explained to me the different methods available in my family planning and I freely choose the options:
            </Text>

            {/* WRA Status - Read only */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>WRA (Woman of Reproductive Age)</Text>
              <View style={[styles.input, { backgroundColor: '#f5f5f5', paddingVertical: 12 }]}>
                <Text style={{ color: form.acknowledgement.isWRA ? '#4CAF50' : '#f44336', fontWeight: '500' }}>
                  {form.acknowledgement.isWRA ? 'YES - Signature Required' : 'NO - Signature Not Required'}
                </Text>
              </View>
              {form.acknowledgement.isWRA && (
                <Text style={[styles.helperText, { color: '#f44336' }]}>
                  * Signature is required for women below 18 years old
                </Text>
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Selected Method</Text>
              <Picker
                selectedValue={form.acknowledgement.selectedMethod}
                onValueChange={(itemValue) => handleNestedChange('acknowledgement', 'selectedMethod', itemValue)}
                style={styles.picker}
              >
                <Picker.Item label="Select method" value="" />
                <Picker.Item label="COC (28 days)" value="COC" />
                <Picker.Item label="POP (28 days)" value="POP" />
                <Picker.Item label="Injectable (85 days)" value="INJECTABLE" />
                <Picker.Item label="Implant (3 years)" value="IMPLANT" />
                <Picker.Item label="IUD (9-12 years)" value="IUD" />
                <Picker.Item label="Condom" value="CONDOM" />
                <Picker.Item label="BOM/CMM" value="BOM/CMM" />
                <Picker.Item label="BBT" value="BBT" />
                <Picker.Item label="STM" value="STM" />
                <Picker.Item label="SDM" value="SDM" />
                <Picker.Item label="LAM" value="LAM" />
                <Picker.Item label="Others" value="others" />
              </Picker>
            </View>

            {form.acknowledgement.selectedMethod === 'others' && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Specify Other Method</Text>
                <TextInput 
                  placeholder="Enter method" 
                  style={styles.input}
                  value={form.acknowledgement.otherMethod} 
                  onChangeText={text => handleNestedChange('acknowledgement', 'otherMethod', text)}
                />
              </View>
            )}

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Consent Date</Text>
              <TouchableOpacity onPress={() => showDatepicker('consentDate')}>
                <TextInput 
                  placeholder="Select date" 
                  style={styles.input}
                  value={form.acknowledgement.consentDate || ''} 
                  editable={false}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Patient Email <Text style={{ color: 'red' }}>*</Text></Text>
              <TextInput 
                placeholder="Enter patient's email" 
                style={[
                  styles.input,
                  !form.acknowledgement.patientEmail && styles.requiredField
                ]}
                keyboardType="email-address"
                autoCapitalize="none"
                value={form.acknowledgement.patientEmail || ''}
                onChangeText={text => handleNestedChange('acknowledgement', 'patientEmail', text)}
              />
            </View>

            {form.acknowledgement.selectedMethod && form.acknowledgement.consentDate && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Next Schedule Date</Text>
                <TextInput 
                  placeholder="Next schedule date" 
                  style={[styles.input, { color: '#666' }]}
                  value={form.acknowledgement.nextScheduleDate || 'N/A'} 
                  editable={false}
                />
              </View>
            )}

            {renderToggleSwitch(
              'Is client 18 years old or below (WRA)?',
              form.acknowledgement.isWRA,
              (value) => handleNestedChange('acknowledgement', 'isWRA', value)
            )}

            {form.acknowledgement.isWRA && (
              <>
                <Text style={styles.acknowledgementText}>
                  For clients below 18 years old (WRA), I hereby consent to accept the family planning method:
                </Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>
                    Signature <Text style={{ color: 'red' }}>*</Text>
                  </Text>
                  <TextInput 
                    placeholder="Enter your full name" 
                    style={[
                      styles.input,
                      !form.acknowledgement.signature && styles.requiredField
                    ]}
                    value={form.acknowledgement.signature} 
                    onChangeText={text => handleNestedChange('acknowledgement', 'signature', text)}
                  />
                </View>

                {/* WRA Consent Date - Show only when isWRA is true */}
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>WRA Consent Date <Text style={{ color: 'red' }}>*</Text></Text>
                  <TouchableOpacity onPress={() => showDatepicker('wraConsentDate')}>
                    <TextInput 
                      placeholder="Select WRA consent date" 
                      style={[
                        styles.input,
                        !form.acknowledgement.wraConsentDate && styles.requiredField
                      ]}
                      value={form.acknowledgement.wraConsentDate || ''} 
                      editable={false}
                    />
                  </TouchableOpacity>
                  {showDatePicker && dateField === 'wraConsentDate' && Platform.OS === 'ios' && (
                    <View style={styles.datePickerContainer}>
                      <DateTimePicker
                        value={selectedDate}
                        mode="date"
                        display="spinner"
                        onChange={handleDateChange}
                        maximumDate={new Date()}
                      />
                      <TouchableOpacity
                        style={styles.datePickerButton}
                        onPress={() => setShowDatePicker(false)}
                      >
                        <Text style={styles.datePickerButtonText}>Done</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </>
            )}
          </View>
        )}

        <TouchableOpacity 
          style={styles.button}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          <Text style={styles.buttonText}>
            {isSubmitting ? 'Updating...' : 'Update Record'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Date Picker */}
      {showDatePicker && (
        <DateTimePicker
          testID="dateTimePicker"
          value={selectedDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
          maximumDate={new Date()}
          minimumDate={new Date(1900, 0, 1)}
          style={styles.datePicker}
        />
      )}

      {/* Success Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.centeredView}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Form Updated Successfully</Text>
            <Text style={styles.modalText}>
              The family planning record has been updated.
            </Text>
            <Pressable
              style={[styles.button, styles.buttonClose]}
              onPress={() => {
                setModalVisible(false);
                router.back();
              }}
            >
              <Text style={styles.textStyle}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1,
  },
  container: {
    padding: 16,
    backgroundColor: '#f8f9fa'
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
    color: '#2c3e50'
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
    alignItems: 'center'
  },
  sectionHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#495057'
  },
  sectionContent: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#2c3e50'
  },
  acknowledgementText: {
    fontSize: 14,
    marginBottom: 16,
    color: '#495057',
    lineHeight: 20
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10
  },
  numberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10
  },
  numberInputContainer: {
    flex: 1
  },
  numberInput: {
    borderWidth: 1,
    borderColor: '#ced4da',
    borderRadius: 6,
    padding: 12,
    backgroundColor: '#fff',
    fontSize: 16,
    textAlign: 'center'
  },
  inputContainer: {
    marginBottom: 15
  },
  label: {
    marginBottom: 8,
    fontSize: 14,
    color: '#495057',
    fontWeight: '500'
  },
  input: {
    borderWidth: 1,
    borderColor: '#ced4da',
    borderRadius: 6,
    padding: 12,
    backgroundColor: '#fff',
    fontSize: 16
  },
  picker: {
    borderWidth: 1,
    borderColor: '#ced4da',
    borderRadius: 6,
    backgroundColor: '#fff'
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
  toggleLabel: {
    flex: 1,
    fontSize: 14,
    color: '#424242',
    marginRight: 16,
  },
  activeToggleLabel: {
    color: '#000',
    fontWeight: '500',
  },
  toggleText: {
    paddingHorizontal: 8,
    color: '#9e9e9e',
    fontSize: 14,
  },
  toggleTextActive: {
    color: '#2e7d32',
    fontWeight: '500',
  },
  toggleCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  requiredField: {
    borderColor: '#f44336',
    borderWidth: 1,
  },
  helperText: {
    fontSize: 12,
    marginTop: 4,
    color: '#666',
  },
  button: {
    backgroundColor: '#1e90ff',
    padding: 16,
    borderRadius: 8,
    marginTop: 30,
    marginBottom: 60,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  buttonText: {
    color: 'white',
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 18
  },
  datePickerContainer: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginTop: 10
  },
  datePickerButton: {
    backgroundColor: '#1e90ff',
    padding: 10,
    borderRadius: 5,
    marginTop: 10,
    alignItems: 'center'
  },
  datePickerButtonText: {
    color: 'white',
    fontWeight: 'bold'
  },
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)'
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
    width: '80%'
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
    color: '#2c3e50'
  },
  modalText: {
    fontSize: 16,
    marginBottom: 20,
    textAlign: 'center',
    color: '#495057'
  },
  buttonClose: {
    backgroundColor: '#1e90ff',
    borderRadius: 6,
    padding: 12,
    elevation: 2,
    width: '100%'
  },
  textStyle: {
    color: 'white',
    fontWeight: 'bold',
    textAlign: 'center',
    fontSize: 16
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa'
  }
});

export default EditFamilyPlanning;