import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  ActivityIndicator,
  TouchableOpacity 
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getImmunizationRecord, deleteImmunizationRecord } from '../services/immunizationService';
import { Alert } from 'react-native';

// Format date to 'MMM d, yyyy' format
const formatDate = (dateString) => {
  if (!dateString) return 'Not given';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid date';
  
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  
  const month = months[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  
  return `${month} ${day}, ${year}`;
};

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

const ImmunizationView = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // State for any future loading states if needed

  useEffect(() => {
    const fetchRecord = async () => {
      try {
        const data = await getImmunizationRecord(id);
        // Parse the vaccinations string to an object if it's a string
        const parsedData = {
          ...data,
          vaccinations: typeof data.vaccinations === 'string' 
            ? JSON.parse(data.vaccinations) 
            : data.vaccinations || {}
        };
        setRecord(parsedData);
        setError(null);
      } catch (err) {
        console.error('Error fetching record:', err);
        setError('Failed to load immunization record');
      } finally {
        setLoading(false);
      }
    };

    fetchRecord();
  }, [id]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#008081" />
        <Text style={styles.loadingText}>Loading record...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={48} color="#e74c3c" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity 
          style={styles.retryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.retryButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!record) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="document-outline" size={48} color="#95a5a6" />
        <Text style={styles.errorText}>Immunization record not found</Text>
        <TouchableOpacity 
          style={styles.retryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.retryButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const age = calculateAge(record.date_of_birth);

  const renderVaccineItem = (title, vaccine, doseNumber = '') => {
    const vaccineKey = `${vaccine}_dose_${doseNumber}`.toLowerCase();
    const vaccineData = record.vaccinations?.[vaccineKey] || {};
    const isGiven = vaccineData.given;
    const date = vaccineData.date;

    return (
      <View style={[styles.vaccineItem, isGiven && styles.givenVaccine]}>
        <Text style={styles.vaccineTitle}>
          {title} {doseNumber && `(Dose ${doseNumber})`}
        </Text>
        <View style={styles.vaccineStatus}>
          <Text style={styles.vaccineDate}>
            {isGiven ? formatDate(date) : 'Not given'}
          </Text>
          {isGiven ? (
            <View style={styles.givenBadge}>
              <Ionicons name="checkmark-circle" size={14} color="#166534" />
              <Text style={styles.givenBadgeText}>Given</Text>
            </View>
          ) : (
            <View style={styles.pendingBadge}>
              <Ionicons name="time-outline" size={14} color="#92400e" />
              <Text style={styles.pendingBadgeText}>Pending</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const handleImmunize = () => {
    router.push(`/immunize?id=${id}`);
  };

  const handleUpdate = () => {
    router.push({
      pathname: '/immunization-update',
      params: { id: id }
    });
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Child Information Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="person-outline" size={18} color="#fff" style={styles.sectionIcon} />
            <Text style={styles.sectionHeaderText}>Child Information</Text>
          </View>
          
          <View style={styles.sectionContent}>
            <View style={styles.row}>
              <View style={[styles.detailItem, styles.detailItemHalf]}>
                <Text style={styles.detailLabel}>Full Name</Text>
                <Text style={styles.detailText}>
                  {record.child_first_name || ''} {record.child_last_name || ''}
                </Text>
              </View>
              <View style={[styles.detailItem, styles.detailItemHalf]}>
                <Text style={styles.detailLabel}>Middle Initial</Text>
                <Text style={styles.detailText}>
                  {record.child_middle_name || 'N/A'}
                </Text>
              </View>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Date of Birth</Text>
              <Text style={styles.detailText}>
                {formatDate(record.date_of_birth)}
                {record.date_of_birth && (
                  <Text style={styles.ageText}>
                    {' '}({age.months} month{age.months !== 1 ? 's' : ''} {age.days} day{age.days !== 1 ? 's' : ''} old)
                  </Text>
                )}
              </Text>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Sex</Text>
              <Text style={styles.detailText}>
                {record.sex ? 
                  record.sex.charAt(0).toUpperCase() + record.sex.slice(1) : 
                  'N/A'}
              </Text>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Place of Birth</Text>
              <Text style={styles.detailText}>
                {record.place_of_birth || 'N/A'}
              </Text>
            </View>

            <View style={styles.row}>
              <View style={[styles.detailItem, styles.detailItemHalf]}>
                <Text style={styles.detailLabel}>Mother's Name</Text>
                <Text style={styles.detailText}>
                  {record.mother_name || 'N/A'}
                </Text>
              </View>
              <View style={[styles.detailItem, styles.detailItemHalf]}>
                <Text style={styles.detailLabel}>Father's Name</Text>
                <Text style={styles.detailText}>
                  {record.father_name || 'N/A'}
                </Text>
              </View>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Patient's Email</Text>
              <Text style={[styles.detailText, { textTransform: 'lowercase' }]}>
                {record.patient_email || 'N/A'}
              </Text>
            </View>

            <View style={styles.row}>
              <View style={[styles.detailItem, styles.detailItemHalf]}>
                <Text style={styles.detailLabel}>Birth Weight</Text>
                <Text style={styles.detailText}>
                  {record.birth_weight ? `${record.birth_weight} kg` : 'N/A'}
                </Text>
              </View>
              <View style={[styles.detailItem, styles.detailItemHalf]}>
                <Text style={styles.detailLabel}>Birth Height</Text>
                <Text style={styles.detailText}>
                  {record.birth_height ? `${record.birth_height} cm` : 'N/A'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Address Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="location-outline" size={18} color="#fff" style={styles.sectionIcon} />
            <Text style={styles.sectionHeaderText}>Address</Text>
          </View>
          
          <View style={styles.sectionContent}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Purok/Street</Text>
              <Text style={styles.detailText}>
                {record.address_purok || 'N/A'}{record.address_street ? `, ${record.address_street}` : ''}
              </Text>
            </View>

            <View style={styles.row}>
              <View style={[styles.detailItem, styles.detailItemHalf]}>
                <Text style={styles.detailLabel}>Barangay</Text>
                <Text style={styles.detailText}>
                  {record.address_barangay || 'N/A'}
                </Text>
              </View>
              <View style={[styles.detailItem, styles.detailItemHalf]}>
                <Text style={styles.detailLabel}>City</Text>
                <Text style={styles.detailText}>
                  {record.address_city || 'N/A'}
                </Text>
              </View>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Province</Text>
              <Text style={styles.detailText}>
                {record.address_province || 'N/A'}
              </Text>
            </View>
          </View>
        </View>

        {/* Vaccination Records Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="medical-outline" size={18} color="#fff" style={styles.sectionIcon} />
            <Text style={styles.sectionHeaderText}>Vaccination Status</Text>
          </View>
          
          <View style={styles.sectionContent}>
            <View style={styles.vaccineGroup}>
              <Text style={styles.vaccineGroupTitle}>At Birth</Text>
              {renderVaccineItem('BCG', 'bcg', '1')}
              {renderVaccineItem('Hepatitis B', 'hepatitis_b', '1')}
            </View>

            <View style={styles.vaccineGroup}>
              <Text style={styles.vaccineGroupTitle}>6 Weeks</Text>
              {renderVaccineItem('Pentavalent', 'pentavalent', '1')}
              {renderVaccineItem('OPV', 'opv', '1')}
              {renderVaccineItem('PCV', 'pcv', '1')}
            </View>

            <View style={styles.vaccineGroup}>
              <Text style={styles.vaccineGroupTitle}>10 Weeks</Text>
              {renderVaccineItem('Pentavalent', 'pentavalent', '2')}
              {renderVaccineItem('OPV', 'opv', '2')}
              {renderVaccineItem('PCV', 'pcv', '2')}
            </View>

            <View style={styles.vaccineGroup}>
              <Text style={styles.vaccineGroupTitle}>14 Weeks</Text>
              {renderVaccineItem('Pentavalent', 'pentavalent', '3')}
              {renderVaccineItem('OPV', 'opv', '3')}
              {renderVaccineItem('PCV', 'pcv', '3')}
              {renderVaccineItem('IPV', 'ipv', '1')}
            </View>

            <View style={styles.vaccineGroup}>
              <Text style={styles.vaccineGroupTitle}>9 Months</Text>
              {renderVaccineItem('MMR', 'mmr', '1')}
              {renderVaccineItem('IPV', 'ipv', '2')}
            </View>

            <View style={styles.vaccineGroup}>
              <Text style={styles.vaccineGroupTitle}>12 Months</Text>
              {renderVaccineItem('MMR', 'mmr', '2')}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Fixed action buttons at bottom */}
      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.actionButton, styles.updateButton]}
          onPress={handleUpdate}
        >
          <Ionicons name="pencil-outline" size={18} color="#fff" />
          <Text style={styles.actionButtonText}>Update</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.actionButton, styles.immunizeButton]}
          onPress={handleImmunize}
        >
          <Ionicons name="medical-outline" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>Immunize</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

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
    marginBottom: 70,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 30,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 20,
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
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  sectionIcon: {
    marginRight: 10,
  },
  sectionHeaderText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  sectionContent: {
    padding: 16,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailItem: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailItemHalf: {
    flex: 1,
    marginRight: 12,
  },
  detailLabel: {
    fontSize: 12,
    color: '#7f8c8d',
    marginBottom: 6,
    fontWeight: '500',
  },
  detailText: {
    fontSize: 14,
    fontWeight: '400',
    color: '#2c3e50',
  },
  ageText: {
    fontSize: 14,
    color: '#6b7280',
    fontStyle: 'italic',
  },
  vaccineGroup: {
    marginBottom: 20,
  },
  vaccineGroupTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1565c0',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e3e8f2',
  },
  vaccineItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    marginBottom: 8,
  },
  givenVaccine: {
    backgroundColor: '#f0fdf4',
    borderLeftWidth: 4,
    borderLeftColor: '#22c55e',
  },
  vaccineTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
    flex: 1,
    marginRight: 12,
  },
  vaccineStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  vaccineDate: {
    fontSize: 13,
    color: '#6b7280',
    marginRight: 10,
  },
  givenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    minWidth: 70,
    justifyContent: 'center',
  },
  givenBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#166534',
    marginLeft: 4,
  },
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    minWidth: 70,
    justifyContent: 'center',
  },
  pendingBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#92400e',
    marginLeft: 4,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    marginHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  updateButton: {
    backgroundColor: '#008081',
  },
  immunizeButton: {
    backgroundColor: '#008081',
    flex: 1,
  },
  actionButtonText: {
    color: '#fff',
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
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
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#008081',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 6,
  },
  retryButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
});

export default ImmunizationView;