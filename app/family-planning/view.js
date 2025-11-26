import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert,
  RefreshControl
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../api';

const FamilyPlanningView = () => {
  const { id } = useLocalSearchParams();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchRecord = async () => {
    try {
      setError(null);
      const response = await api.get(`/v1/family-planning-records/${id}`);
      
      if (response.status === 200) {
        setRecord(response.data);
      } else {
        setError(response.data?.message || 'Failed to load record');
      }
    } catch (err) {
      setError('Failed to connect to the server');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchRecord();
  };

  const handleEdit = () => {
    router.push({
      pathname: '/family-planning/edit-fp',
      params: { id }
    });
  };


  useEffect(() => {
    fetchRecord();
  }, [id]);

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString();
    } catch (e) {
      return 'Invalid date';
    }
  };

  if (loading && !refreshing) {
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
        <TouchableOpacity style={styles.retryButton} onPress={fetchRecord}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!record) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="document-outline" size={48} color="#95a5a6" />
        <Text style={styles.errorText}>No record found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Main content */}
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollViewContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#008081']}
            tintColor="#008081"
          />
        }
        showsVerticalScrollIndicator={false}
      >

      {/* Client Information */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="person-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Client Information</Text>
        </View>
        <View style={styles.sectionContent}>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Name</Text>
            <Text style={styles.value}>
              {record.client_info?.last_name}, {record.client_info?.first_name} {record.client_info?.middle_initial}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Birth Date</Text>
            <Text style={styles.value}>{formatDate(record.client_info?.birth_date)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Age</Text>
            <Text style={styles.value}>{record.client_info?.age}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Education</Text>
            <Text style={styles.value}>{record.client_info?.education}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Occupation</Text>
            <Text style={styles.value}>{record.client_info?.occupation}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Civil Status</Text>
            <Text style={styles.value}>{record.client_info?.civil_status}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Contact No</Text>
            <Text style={styles.value}>{record.client_info?.contact_no}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Religion</Text>
            <Text style={styles.value}>{record.client_info?.religion}</Text>
          </View>
        </View>
      </View>

      {/* Address Information */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="location-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Address Information</Text>
        </View>
        <View style={styles.sectionContent}>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Purok</Text>
            <Text style={styles.value}>{record.address_info?.purok}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Street</Text>
            <Text style={styles.value}>{record.address_info?.street}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Barangay</Text>
            <Text style={styles.value}>{record.address_info?.barangay}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Municipality</Text>
            <Text style={styles.value}>{record.address_info?.municipality}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Province</Text>
            <Text style={styles.value}>{record.address_info?.province}</Text>
          </View>
        </View>
      </View>

      {/* Spouse Information - Only show if not Single, Widowed, Separated, or Divorced */}
      {!["Single", "Widowed", "Separated", "Divorced"].includes(record.client_info?.civil_status) && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="people-outline" size={18} color="#fff" style={styles.sectionIcon} />
            <Text style={styles.sectionTitle}>Spouse Information</Text>
          </View>
          <View style={styles.sectionContent}>
            <View style={styles.detailItem}>
              <Text style={styles.label}>Name</Text>
              <Text style={styles.value}>
                {record.spouse_info?.last_name}, {record.spouse_info?.first_name} {record.spouse_info?.middle_initial}
              </Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.label}>Birth Date</Text>
              <Text style={styles.value}>{formatDate(record.spouse_info?.birth_date)}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.label}>Age</Text>
              <Text style={styles.value}>{record.spouse_info?.age}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.label}>Occupation</Text>
              <Text style={styles.value}>{record.spouse_info?.occupation}</Text>
            </View>
          </View>
        </View>
      )}

      {/* Reproductive Details */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="heart-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Reproductive Details</Text>
        </View>
        <View style={styles.sectionContent}>
          {record.reproductive_details?.living_children != null && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Living Children</Text>
              <Text style={styles.value}>{record.reproductive_details.living_children}</Text>
            </View>
          )}
          {record.reproductive_details?.wants_more_children != null && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Wants More Children</Text>
              <Text style={styles.value}>{record.reproductive_details.wants_more_children ? 'Yes' : 'No'}</Text>
            </View>
          )}
          {record.reproductive_details?.income && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Income</Text>
              <Text style={styles.value}>{record.reproductive_details.income}</Text>
            </View>
          )}
          {record.reproductive_details?.client_type && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Client Type</Text>
              <Text style={styles.value}>{record.reproductive_details.client_type}</Text>
            </View>
          )}
          {record.reproductive_details?.reason_for_fp && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Reason for FP</Text>
              <Text style={styles.value}>{record.reproductive_details.reason_for_fp}</Text>
            </View>
          )}
          {record.reproductive_details?.reason_other && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Reason Other</Text>
              <Text style={styles.value}>{record.reproductive_details.reason_other}</Text>
            </View>
          )}
          {record.reproductive_details?.current_user_status && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Current User Status</Text>
              <Text style={styles.value}>{record.reproductive_details.current_user_status}</Text>
            </View>
          )}
          {record.reproductive_details?.change_method_reason && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Change Method Reason</Text>
              <Text style={styles.value}>{record.reproductive_details.change_method_reason}</Text>
            </View>
          )}
          {record.reproductive_details?.change_method_other && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Change Method Other</Text>
              <Text style={styles.value}>{record.reproductive_details.change_method_other}</Text>
            </View>
          )}
          {record.reproductive_details?.current_method && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Current Method</Text>
              <Text style={styles.value}>{record.reproductive_details.current_method}</Text>
            </View>
          )}
          {record.reproductive_details?.method_other && (
            <View style={styles.detailItem}>
              <Text style={styles.label}>Method Other</Text>
              <Text style={styles.value}>{record.reproductive_details.method_other}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Medical History */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="medical-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Medical History</Text>
        </View>
        <View style={styles.sectionContent}>
          {[
            'headaches', 'stroke', 'bruising', 'breast_cancer', 'chest_pain',
            'cough_14_days', 'jaundice', 'vaginal_bleeding', 'vaginal_discharge',
            'phenobarbital', 'rifampicin', 'smoker', 'disability'
          ].map(field => (
            <View key={field} style={styles.detailItem}>
              <Text style={styles.label}>
                {field.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ')}
              </Text>
              <Text style={styles.value}>{record.medical_history?.[field] ? 'Yes' : 'No'}</Text>
            </View>
          ))}
          <View style={styles.detailItem}>
            <Text style={styles.label}>Disability Details</Text>
            <Text style={styles.value}>{record.medical_history?.disability_details || 'N/A'}</Text>
          </View>
        </View>
      </View>

      {/* Obstetrical History */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="fitness-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Obstetrical History</Text>
        </View>
        <View style={styles.sectionContent}>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Gravida</Text>
            <Text style={styles.value}>{record.obstetrical_history?.gravida}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Para</Text>
            <Text style={styles.value}>{record.obstetrical_history?.para}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Full Term</Text>
            <Text style={styles.value}>{record.obstetrical_history?.full_term}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Premature</Text>
            <Text style={styles.value}>{record.obstetrical_history?.premature}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Abortion</Text>
            <Text style={styles.value}>{record.obstetrical_history?.abortion}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Living</Text>
            <Text style={styles.value}>{record.obstetrical_history?.living}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Last Delivery Date</Text>
            <Text style={styles.value}>{formatDate(record.obstetrical_history?.last_delivery_date)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Last Delivery Type</Text>
            <Text style={styles.value}>{record.obstetrical_history?.last_delivery_type}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Last Menstrual Period</Text>
            <Text style={styles.value}>{formatDate(record.obstetrical_history?.last_menstrual_period)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Previous Menstrual Period</Text>
            <Text style={styles.value}>{formatDate(record.obstetrical_history?.previous_menstrual_period)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Dysmenorrhea</Text>
            <Text style={styles.value}>{record.obstetrical_history?.dysmenorrhea ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Hydatidiform Mole</Text>
            <Text style={styles.value}>{record.obstetrical_history?.hydatidiform_mole ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Menstrual Flow</Text>
            <Text style={styles.value}>{record.obstetrical_history?.menstrual_flow || 'N/A'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Ectopic Pregnancy</Text>
            <Text style={styles.value}>{record.obstetrical_history?.ectopic_pregnancy ? 'Yes' : 'No'}</Text>
          </View>
        </View>
      </View>

      {/* STI Risk */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="warning-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>STI Risk</Text>
        </View>
        <View style={styles.sectionContent}>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Abnormal Discharge</Text>
            <Text style={styles.value}>{record.sti_risk?.abnormal_discharge ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Discharge From</Text>
            <Text style={styles.value}>{record.sti_risk?.discharge_from}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Genital Sores</Text>
            <Text style={styles.value}>{record.sti_risk?.genital_sores ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Genital Pain</Text>
            <Text style={styles.value}>{record.sti_risk?.genital_pain ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Past Treatment</Text>
            <Text style={styles.value}>{record.sti_risk?.past_treatment ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>HIV Positive</Text>
            <Text style={styles.value}>{record.sti_risk?.hiv_positive ? 'Yes' : 'No'}</Text>
          </View>
        </View>
      </View>

      {/* VAW Risk */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="shield-checkmark-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>VAW Risk</Text>
        </View>
        <View style={styles.sectionContent}>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Relationship Issues</Text>
            <Text style={styles.value}>{record.vaw_risk?.relationship_issues ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Family Disapproval</Text>
            <Text style={styles.value}>{record.vaw_risk?.family_disapproval ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Violence Experience</Text>
            <Text style={styles.value}>{record.vaw_risk?.violence_experience ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Referred To</Text>
            <Text style={styles.value}>{record.vaw_risk?.referred_to}</Text>
          </View>
        </View>
      </View>

      {/* Physical Exam */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="body-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Physical Exam</Text>
        </View>
        <View style={styles.sectionContent}>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Weight</Text>
            <Text style={styles.value}>{record.physical_exam?.weight}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Height</Text>
            <Text style={styles.value}>{record.physical_exam?.height}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Blood Pressure</Text>
            <Text style={styles.value}>{record.physical_exam?.blood_pressure}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Pulse Rate</Text>
            <Text style={styles.value}>{record.physical_exam?.pulse_rate}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Skin</Text>
            <Text style={styles.value}>{record.physical_exam?.skin}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Conjunctiva</Text>
            <Text style={styles.value}>{record.physical_exam?.conjunctiva}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Neck</Text>
            <Text style={styles.value}>{record.physical_exam?.neck}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Breast</Text>
            <Text style={styles.value}>{record.physical_exam?.breast}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Abdomen</Text>
            <Text style={styles.value}>{record.physical_exam?.abdomen}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Extremities</Text>
            <Text style={styles.value}>{record.physical_exam?.extremities || 'N/A'}</Text>
          </View>
          
          {/* Pelvic Examination - Only show for IUD users */}
          {record.reproductive_details?.current_method === 'IUD' && (
            <View style={{ marginTop: 16 }}>
              <View style={[styles.sectionHeader, { backgroundColor: '#008081', marginBottom: 8 }]}>
                <Ionicons name="female-outline" size={16} color="#fff" style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Pelvic Examination (for IUD acceptors)</Text>
              </View>
              <View style={{ paddingLeft: 16 }}>
                <View style={styles.detailItem}>
                  <Text style={styles.label}>Exam</Text>
                  <Text style={styles.value}>{record.physical_exam?.pelvic_exam || 'N/A'}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.label}>Cervical Abnormalities</Text>
                  <Text style={styles.value}>{record.physical_exam?.cervical_abnormalities || 'N/A'}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.label}>Cervical Consistency</Text>
                  <Text style={styles.value}>{record.physical_exam?.cervical_consistency || 'N/A'}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.label}>Cervical Tenderness</Text>
                  <Text style={styles.value}>{record.physical_exam?.cervical_tenderness || 'N/A'}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.label}>Adnexal</Text>
                  <Text style={styles.value}>{record.physical_exam?.adnexal || 'N/A'}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.label}>Uterine Position</Text>
                  <Text style={styles.value}>{record.physical_exam?.uterine_position || 'N/A'}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.label}>Uterine Depth (cm)</Text>
                  <Text style={styles.value}>{record.physical_exam?.uterine_depth || 'N/A'}</Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Acknowledgement */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="checkmark-done-outline" size={18} color="#fff" style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Acknowledgement</Text>
        </View>
        <View style={styles.sectionContent}>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Selected Method</Text>
            <Text style={styles.value}>{record.acknowledgement?.selected_method}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Consent Date</Text>
            <Text style={styles.value}>{formatDate(record.acknowledgement?.consent_date)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Patient Email</Text>
            <Text style={styles.value}>{record.acknowledgement?.patient_email || record.patient_email || 'N/A'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Is WRA</Text>
            <Text style={styles.value}>{record.acknowledgement?.is_wra ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Signature</Text>
            <Text style={styles.value}>{record.acknowledgement?.signature}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>WRA Consent Date</Text>
            <Text style={styles.value}>{formatDate(record.acknowledgement?.wra_consent_date)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Next Schedule Date</Text>
            <Text style={styles.value}>{formatDate(record.acknowledgement?.next_schedule_date)}</Text>
          </View>
        </View>
      </View>
      </ScrollView>

      {/* Fixed action button at bottom */}
      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.actionButton, styles.updateButton]}
          onPress={handleEdit}
        >
          <Ionicons name="pencil-outline" size={18} color="#fff" />
          <Text style={styles.actionButtonText}>Update</Text>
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
    marginBottom: 70, // Add margin to prevent content from being hidden behind buttons
  },
  scrollViewContent: {
    padding: 16,
    paddingTop: 16,
    paddingBottom: 30, // Extra padding at bottom
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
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
    borderRadius: 8,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  updateButton: {
    backgroundColor: '#008081',
    width: '100%',
  },
  actionButtonText: {
    color: '#fff',
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 16,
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
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  sectionIcon: {
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  sectionContent: {
    padding: 16,
  },
  detailItem: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailItemLast: {
    marginBottom: 0,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  label: {
    fontSize: 14,
    color: '#7f8c8d',
    marginBottom: 4,
    fontWeight: '500',
  },
  value: {
    fontSize: 16,
    color: '#2c3e50',
    fontWeight: '400',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 10,
    color: '#666',
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f8f9fa',
  },
  errorText: {
    color: '#2c3e50',
    marginTop: 16,
    marginBottom: 16,
    fontSize: 16,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#008081',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 6,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: '500',
  },
});

export default FamilyPlanningView;