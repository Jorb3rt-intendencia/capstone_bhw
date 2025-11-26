import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  ActivityIndicator, 
  RefreshControl,
  Alert,
  TouchableOpacity
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getHealthAssessmentRecord, deleteHealthAssessmentRecord } from '../services/healthAssessmentService';

const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid Date';
  
  const options = { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric',
    timeZone: 'UTC' 
  };
  
  return date.toLocaleDateString('en-US', options);
};

const calculateAge = (birthdate) => {
  if (!birthdate) return 'N/A';
  const birthDate = new Date(birthdate);
  if (isNaN(birthDate.getTime())) return 'N/A';
  
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
};

const formatLabel = (key) => {
  // Handle special cases first
  const specialCases = {
    'copd': 'COPD',
    'fbs': 'FBS',
    'rbs': 'RBS',
    'hdl': 'HDL',
    'ldl': 'LDL',
    'vldl': 'VLDL',
    'bmi': 'BMI',
    'tb': 'TB',
    'hiv': 'HIV',
    'aids': 'AIDS',
    'dm': 'DM',
    'fbs': 'Fasting Blood Sugar',
    'rbs': 'Random Blood Sugar',
    'bp': 'Blood Pressure',
    'htn': 'Hypertension',
    'cad': 'Coronary Artery Disease',
    'chf': 'Congestive Heart Failure',
    'cva': 'Cerebrovascular Accident',
    'mi': 'Myocardial Infarction',
    'gerd': 'GERD',
    'uri': 'Upper Respiratory Infection',
    'uti': 'Urinary Tract Infection'
  };

  // Handle known special cases
  const lowerKey = key.toLowerCase();
  if (specialCases[lowerKey]) {
    return specialCases[lowerKey];
  }

  // Handle camelCase and snake_case
  return key
    .replace(/([A-Z])/g, ' $1') // Add space before capital letters
    .replace(/_/g, ' ') // Replace underscores with spaces
    .replace(/(^|\s)\S/g, l => l.toUpperCase()) // Capitalize first letter of each word
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .trim();
};

const renderBooleanValue = (value) => {
  return value ? 'Yes' : 'No';
};

const renderRiskFactor = (value) => {
  switch(value) {
    case 'never': return 'Never';
    case 'secondHand': return 'Exposure to Second Hand Smoke';
    case 'former': return 'Former User';
    case 'current': return 'Current User';
    case 'yes': return 'Yes, Drinks Alcohol';
    case 'bingeDrinking': return 'Binge Drinking';
    default: return 'N/A';
  }
};

export default function HealthAssessmentView() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const parseJsonFields = (data) => {
    if (!data) return data;
    
    const parsed = { ...data };
    
    // Parse JSON fields if they are strings
    const jsonFields = ['red_flags', 'past_medical_history', 'family_history'];
    
    jsonFields.forEach(field => {
      if (parsed[field] && typeof parsed[field] === 'string') {
        try {
          parsed[field] = JSON.parse(parsed[field]);
        } catch (e) {
          console.warn(`Failed to parse ${field}:`, e);
          parsed[field] = {};
        }
      }
    });

    return parsed;
  };

  useEffect(() => {
    const fetchRecord = async () => {
      try {
        setLoading(true);
        const response = await getHealthAssessmentRecord(id);
        const parsedRecord = parseJsonFields(response.data || response);
        setRecord(parsedRecord);
      } catch (err) {
        console.error('Error fetching health assessment:', err);
        setError('Failed to load health assessment record');
        Alert.alert('Error', 'Failed to load health assessment record');
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchRecord();
    }
  }, [id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const response = await getHealthAssessmentRecord(id);
      const parsedRecord = parseJsonFields(response.data || response);
      setRecord(parsedRecord);
    } catch (err) {
      console.error('Error refreshing health assessment:', err);
      Alert.alert('Error', 'Failed to refresh health assessment record');
    } finally {
      setRefreshing(false);
    }
  };

  const handleUpdate = () => {
    router.push({
      pathname: '/health-assessment-update',
      params: { id: id }
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#008081" />
        <Text style={styles.loadingText}>Loading record...</Text>
      </View>
    );
  }

  if (error || !record) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={48} color="#e74c3c" />
        <Text style={styles.errorText}>{error || 'Record not found'}</Text>
        <TouchableOpacity 
          style={styles.retryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.retryButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ✅ Modified: label above value
  const renderInfoRow = (label, value) => (
    <View style={styles.infoRow}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value || 'N/A'}</Text>
    </View>
  );

  const renderSectionHeader = (title, iconName = 'document-outline') => (
    <View style={styles.sectionHeader}>
      <Ionicons name={iconName} size={18} color="#fff" style={styles.sectionIcon} />
      <Text style={styles.sectionHeaderText}>{title}</Text>
    </View>
  );

  const renderFacilityInfo = () => {
    return (
      <View style={styles.section}>
        {renderSectionHeader('I. Facility Information', 'business-outline')}
        <View style={styles.sectionContent}>
          {renderInfoRow('Health Facility', record.health_facility)}
          {renderInfoRow('Assessment Date', formatDate(record.assessment_date))}
        </View>
      </View>
    );
  };

  const renderPatientInfo = () => {
    return (
      <View style={styles.section}>
        {renderSectionHeader('II. Patient Information', 'person-outline')}
        <View style={styles.sectionContent}>
          <Text style={styles.subsectionTitle}>Patient Name</Text>
          {renderInfoRow('Last Name', record.last_name)}
          {renderInfoRow('First Name', record.first_name)}
          {renderInfoRow('Middle Name', record.middle_name)}

          <Text style={styles.subsectionTitle}>Personal Information</Text>
          {renderInfoRow('Birth Date', formatDate(record.birth_date))}
          {renderInfoRow('Age', calculateAge(record.birth_date) + ' years')}
          {renderInfoRow('Sex', record.sex)}
          {renderInfoRow('PhilHealth Number', record.philhealth_no)}
          {renderInfoRow('Civil Status', record.civil_status)}
          {renderInfoRow('Religion', record.religion)}
          {renderInfoRow('Contact Number', record.contact_no)}
          {renderInfoRow('Email', record.patient_email)}

          <Text style={styles.subsectionTitle}>Address</Text>
          {renderInfoRow('Purok', record.purok)}
          {renderInfoRow('Street', record.street)}
          {renderInfoRow('Barangay', record.barangay === 'Other' ? record.other_barangay : record.barangay)}
          {renderInfoRow('City', record.city)}
          {renderInfoRow('Province', record.province)}

          <Text style={styles.subsectionTitle}>Additional Information</Text>
          {renderInfoRow('PWD ID No.', record.pwd_id_no)}
          {renderInfoRow('Employment Status', record.employment_status)}
          {renderInfoRow('Indigenous People', record.is_ip)}
          {record.is_ip === 'Yes' && renderInfoRow('Ethnicity', record.ethnicity || 'N/A')}
        </View>
      </View>
    );
  };

  const renderRedFlags = () => {
    const redFlags = record.red_flags || {};
    const hasRedFlags = Object.values(redFlags).some(v => v === true);

    return (
      <View style={styles.section}>
        {renderSectionHeader('III. Assess for Red Flags', 'warning-outline')}
        <View style={styles.sectionContent}>
          <View style={[styles.card, styles.warningCard]}>
            <View style={styles.cardHeader}>
              <Ionicons name="warning" size={20} color="#d32f2f" style={{ marginRight: 8 }} />
              <Text style={[styles.cardTitle, { color: '#d32f2f' }]}>
                Important Note
              </Text>
            </View>
            <Text style={styles.noteText}>
              If yes to any of the following, refer immediately to a physician for further assessment.
            </Text>
          </View>
          
          <View style={styles.card}>
            {Object.entries(redFlags).map(([key, value]) => (
              <React.Fragment key={key}>
                {typeof value === 'boolean' && renderInfoRow(
                  formatLabel(key),
                  renderBooleanValue(value)
                )}
              </React.Fragment>
            ))}
          </View>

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
                ? 'Patient has red flags that require immediate medical attention!'
                : 'No red flags detected.'}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderPastMedicalHistory = () => {
    const pastMedicalHistory = record.past_medical_history || {};

    return (
      <View style={styles.section}>
        {renderSectionHeader('IV. Past Medical History', 'medical-outline')}
        <View style={styles.sectionContent}>
          <View style={styles.card}>
            {Object.entries(pastMedicalHistory).map(([key, value]) => (
              <React.Fragment key={key}>
                {typeof value === 'boolean' && renderInfoRow(
                  formatLabel(key),
                  renderBooleanValue(value)
                )}
                {key === 'other' && value && renderInfoRow('Other Condition', value)}
              </React.Fragment>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderFamilyHistory = () => {
    const familyHistory = record.family_history || {};

    return (
      <View style={styles.section}>
        {renderSectionHeader('V. Family History', 'people-outline')}
        <View style={styles.sectionContent}>
          <View style={styles.card}>
            {Object.entries(familyHistory).map(([key, value]) => (
              <React.Fragment key={key}>
                {typeof value === 'boolean' && renderInfoRow(
                  formatLabel(key),
                  renderBooleanValue(value)
                )}
                {key === 'other' && value && renderInfoRow('Other Family History', value)}
              </React.Fragment>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderNcdRiskFactors = () => {
    return (
      <View style={styles.section}>
        {renderSectionHeader('VI. NCDISK Factors', 'stats-chart-outline')}
        <View style={styles.sectionContent}>
          <Text style={styles.subsectionTitle}>Tobacco Use</Text>
          {renderInfoRow('Status', renderRiskFactor(record.tobacco_use))}

          <Text style={styles.subsectionTitle}>Alcohol Intake</Text>
          {renderInfoRow('Status', renderRiskFactor(record.alcohol_intake))}

          <View style={styles.card}>
            {renderInfoRow(
              'Does at least 2-5 hours/week of moderate-intensity physical activity', 
              renderBooleanValue(record.physical_activity)
            )}
            {renderInfoRow(
              'Eats high fat, high salt, high sugar foods weekly', 
              renderBooleanValue(record.unhealthy_diet)
            )}
          </View>

          <Text style={styles.subsectionTitle}>Measurements</Text>
          <View style={styles.row}>
            <View style={[styles.col, { flex: 1 }]}>
              {renderInfoRow('Weight (kg)', record.weight)}
            </View>
            <View style={[styles.col, { flex: 1 }]}>
              {renderInfoRow('Height (cm)', record.height)}
            </View>
          </View>
          {renderInfoRow('BMI', record.bmi)}
          {renderInfoRow('Waist Circumference (cm)', record.waist_circumference)}

          <Text style={styles.subsectionTitle}>Blood Pressure</Text>
          <View style={styles.row}>
            <View style={[styles.col, { flex: 1 }]}>
              {renderInfoRow('Systolic', record.blood_pressure_systolic)}
            </View>
            <View style={[styles.col, { flex: 1 }]}>
              {renderInfoRow('Diastolic', record.blood_pressure_diastolic)}
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderRiskScreening = () => {
    return (
      <View style={styles.section}>
        {renderSectionHeader('VII. Risk Screening', 'clipboard-outline')}
        <View style={styles.sectionContent}>
          <Text style={styles.subsectionTitle}>Hypertension/Diabetes/Hypercholesterolemia/Renal Diseases</Text>
          
          <Text style={styles.fieldLabel}>Blood Sugar</Text>
          {renderInfoRow('FBS Result', record.fbs)}
          {renderInfoRow('RBS Result', record.rbs)}
          {renderInfoRow('Date Taken', formatDate(record.blood_sugar_date_taken))}
          {renderInfoRow(
            'DM Clinical Symptoms Present (Polyphagia, Polydipsia, Polyuria)', 
            renderBooleanValue(record.dm_symptoms)
          )}

          <Text style={styles.fieldLabel}>Lipid Profile</Text>
          {renderInfoRow('Total Cholesterol', record.total_cholesterol)}
          {renderInfoRow('HDL', record.hdl)}
          {renderInfoRow('LDL', record.ldl)}
          {renderInfoRow('VLDL', record.vldl)}
          {renderInfoRow('Triglycerides', record.triglycerides)}
          {renderInfoRow('Date Taken', formatDate(record.lipid_profile_date_taken))}

          <Text style={styles.fieldLabel}>Urinalysis/Urine Dipstick Test</Text>
          {renderInfoRow('Protein', record.urinalysis_protein)}
          {renderInfoRow('Protein Date Taken', formatDate(record.urinalysis_protein_date))}
          {renderInfoRow('Ketones', record.urinalysis_ketones)}
          {renderInfoRow('Ketones Date Taken', formatDate(record.urinalysis_ketones_date))}

          <Text style={styles.subsectionTitle}>Chronic Respiratory Disease (Asthma and COPD)</Text>
          <View style={styles.card}>
            {renderInfoRow('Breathlessness', renderBooleanValue(record.respiratory_breathlessness))}
            {renderInfoRow('Chronic Cough', renderBooleanValue(record.respiratory_chronic_cough))}
            {renderInfoRow('Sputum', renderBooleanValue(record.respiratory_sputum))}
            {renderInfoRow('Chest Tightness', renderBooleanValue(record.respiratory_chest_tightness))}
            {renderInfoRow('Wheezing', renderBooleanValue(record.respiratory_wheezing))}
          </View>
        </View>
      </View>
    );
  };

  const renderManagement = () => {
    return (
      <View style={styles.section}>
        {renderSectionHeader('VIII. Management', 'medkit-outline')}
        <View style={styles.sectionContent}>
          <View style={styles.card}>
            {renderInfoRow(
              'Lifestyle Modification', 
              renderBooleanValue(record.lifestyle_modification)
            )}
          </View>

          <Text style={[styles.subsectionTitle, { marginTop: 16 }]}>Medications</Text>
          <View style={styles.card}>
            {renderInfoRow(
              'Anti-hypertensive', 
              renderBooleanValue(record.medication_antihypertensive)
            )}
            {renderInfoRow(
              'Oral Hypoglycemic', 
              renderBooleanValue(record.medication_oral_hypoglycemic)
            )}
          </View>

          {renderInfoRow('Date of Follow Up', formatDate(record.follow_up_date))}
          {renderInfoRow('Remarks', record.remarks)}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#008081']}
            tintColor="#008081"
          />
        }
      >
        <View style={styles.formContainer}>
          {renderFacilityInfo()}
          {renderPatientInfo()}
          {renderRedFlags()}
          {renderPastMedicalHistory()}
          {renderFamilyHistory()}
          {renderNcdRiskFactors()}
          {renderRiskScreening()}
          {renderManagement()}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.footerButton, styles.updateButton]}
          onPress={handleUpdate}
        >
          <Ionicons name="create-outline" size={20} color="white" />
          <Text style={styles.footerButtonText}>Update</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#008081',
    elevation: 4,
  },
  backButton: {
    padding: 4,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  formContainer: {
    flex: 1,
  },
  section: {
    marginBottom: 20,
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#008081',
    padding: 12,
  },
  sectionIcon: {
    marginRight: 8,
  },
  sectionHeaderText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  sectionContent: {
    padding: 16,
  },
  subsectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#008081',
    marginTop: 12,
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#424242',
    marginTop: 8,
    marginBottom: 4,
  },
  infoRow: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  label: {
    fontSize: 12,
    color: '#7f8c8d',
    marginBottom: 4,
    fontWeight: '500',
  },
  value: {
    fontSize: 14,
    color: '#2c3e50',
    fontWeight: '400',
  },
  card: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    marginVertical: 6,
  },
  warningCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#d32f2f',
    backgroundColor: '#fff5f5',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  noteText: {
    fontSize: 13,
    color: '#424242',
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 6,
    marginTop: 12,
  },
  alertBannerDanger: {
    backgroundColor: '#fdecea',
  },
  alertBannerSuccess: {
    backgroundColor: '#edf7ed',
  },
  alertBannerText: {
    fontSize: 13,
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  col: {
    flex: 1,
    marginRight: 8,
  },
  footer: {
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 8,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    justifyContent: 'center',
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  updateButton: {
    backgroundColor: '#008081',
  },
  footerButtonText: {
    color: 'white',
    fontWeight: '600',
    marginLeft: 6,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#008081',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f8f9fa',
  },
  errorText: {
    marginTop: 12,
    fontSize: 16,
    color: '#2c3e50',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 20,
    backgroundColor: '#008081',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 6,
  },
  retryButtonText: {
    color: 'white',
    fontWeight: '600',
  },
});