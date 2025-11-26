import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  ActivityIndicator, 
  RefreshControl,
  Alert,
  TextInput
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { 
  getHealthAssessmentRecords,
  deleteHealthAssessmentRecord 
} from '../services/healthAssessmentService';

// Format date to 'MMM d, yyyy' format
const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid Date';
  
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  
  const month = months[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  
  return `${month} ${day}, ${year}`;
};

export default function HealthAssessmentList() {
  const [assessments, setAssessments] = useState([]);
  const [filteredAssessments, setFilteredAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [authError, setAuthError] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const router = useRouter();

  const fetchAssessments = async () => {
    if (refreshing) {
      setError(null);
      setAuthError(false);
    }
    
    try {
      console.log('Fetching health assessments...');
      const data = await getHealthAssessmentRecords();
      console.log('Fetched assessments:', data);
      
      if (data && data.error === 'Unauthenticated.') {
        setAuthError(true);
        setError('Your session has expired. Please log in again.');
        setTimeout(() => {
          router.replace('/login');
        }, 2000);
        return;
      }
      
      const assessmentsArray = Array.isArray(data) ? data : [];
      setAssessments(assessmentsArray);
      setFilteredAssessments(assessmentsArray);
    } catch (err) {
      console.error('Error fetching health assessments:', {
        message: err.message,
        response: err.response?.data,
        status: err.response?.status
      });
      
      if (err.response?.status === 401) {
        setAuthError(true);
        setError('Your session has expired. Redirecting to login...');
        setTimeout(() => {
          router.replace('/login');
        }, 2000);
      } else {
        setError('Failed to load health assessments. Please check your connection and try again.');
      }
      
      setAssessments([]);
      setFilteredAssessments([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAssessments();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [searchQuery, filterStatus, assessments]);

  const applyFilters = () => {
    let filtered = [...assessments];

    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(item => {
        const fullName = [
          item.last_name,
          item.first_name,
          item.middle_name
        ].filter(Boolean).join(' ').toLowerCase();
        
        const purok = (item.purok || '').toLowerCase();
        const contactNo = (item.contact_no || '').toLowerCase();
        
        return fullName.includes(query) || 
               purok.includes(query) ||
               contactNo.includes(query);
      });
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter(item => {
        const status = (item.status || 'completed').toLowerCase();
        return status === filterStatus;
      });
    }

    setFilteredAssessments(filtered);
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchAssessments();
  };

  const handleDelete = async (id) => {
    try {
      Alert.alert(
        'Delete Assessment',
        'Are you sure you want to delete this health assessment?',
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              await deleteHealthAssessmentRecord(id);
              fetchAssessments();
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error deleting assessment:', error);
      Alert.alert('Error', 'Failed to delete the health assessment.');
    }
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

  const getStatusColor = (status) => {
    const statusLower = (status || 'completed').toLowerCase();
    return statusLower === 'completed' ? '#4CAF50' : 
           statusLower === 'pending' ? '#FF9800' : 
           statusLower === 'in-progress' ? '#2196F3' : '#9E9E9E';
  };

  const getStatusText = (status) => {
    const statusLower = (status || 'completed').toLowerCase();
    return statusLower.charAt(0).toUpperCase() + statusLower.slice(1);
  };

  const renderAssessmentItem = ({ item }) => {
    try {
      const fullName = [
        item.last_name,
        item.first_name,
        item.middle_name
      ].filter(Boolean).join(', ') || 'Unknown Patient';
      
      const formattedBirthdate = item.birth_date ? formatDate(item.birth_date) : 'N/A';
      const age = item.birth_date ? `${calculateAge(item.birth_date)} years old` : 'N/A';
      
      const sex = item.sex || 'N/A';
      const purok = item.purok || 'N/A';
      const civilStatus = item.civil_status || 'N/A';
      const contactNo = item.contact_no || 'N/A';
      const assessmentDate = item.assessment_date ? formatDate(item.assessment_date) : 'N/A';
      
      const redFlagsRaw = item.red_flags;
      let redFlagsObj = {};
      if (typeof redFlagsRaw === 'string') {
        try {
          redFlagsObj = JSON.parse(redFlagsRaw) || {};
        } catch (e) {
          redFlagsObj = {};
        }
      } else if (redFlagsRaw && typeof redFlagsRaw === 'object') {
        redFlagsObj = redFlagsRaw;
      }

      const formatRedFlagLabel = (key) => {
        const redFlagLabels = {
          'chestPain': 'Chest Pain',
          'difficultyBreathing': 'Difficulty Breathing',
          'lossOfConsciousness': 'Loss of Consciousness',
          'slurredSpeech': 'Slurred Speech',
          'facialAsymmetry': 'Facial Asymmetry',
          'weaknessNumbness': 'Weakness/Numbness',
          'disoriented': 'Disoriented/Confused',
          'chestRetraction': 'Chest Retraction',
          'seizure': 'Seizure',
          'selfHarm': 'Self-Harm Ideation',
          'aggressiveBehavior': 'Aggressive Behavior',
          'eyeInjury': 'Eye Injury',
          'severeInjuries': 'Severe Injuries'
        };

        // Return formatted label if it exists in our mapping, otherwise format generically
        return redFlagLabels[key] || key
          .replace(/([A-Z])/g, ' $1')
          .replace(/_/g, ' ')
          .replace(/(^|\s)\S/g, l => l.toUpperCase())
          .replace(/\s+/g, ' ')
          .trim();
      };

      const activeRedFlags = Object.entries(redFlagsObj)
        .filter(([_, v]) => v === true)
        .map(([k]) => formatRedFlagLabel(k));
      const hasRedFlags = activeRedFlags.length > 0;

      return (
        <TouchableOpacity 
          style={styles.recordCard}
          activeOpacity={0.7}
          onPress={() => router.push({
            pathname: '/health-assessment-view',
            params: { id: item.id }
          })}
        >
          <View style={styles.recordHeader}>
            <Text style={styles.patientName}>{fullName}</Text>
          </View>
          
          <View style={styles.recordDetails}>
            {hasRedFlags && (
              <View style={styles.redFlagBanner}>
                <Ionicons name="warning" size={14} color="#d32f2f" />
                <Text style={styles.redFlagText}>
                  <Text style={styles.label}>Red Flags: </Text>
                  {activeRedFlags.join(', ')}
                </Text>
              </View>
            )}
            <View style={styles.detailRow}>
              <Ionicons name="calendar-outline" size={14} color="#666" />
              <Text style={styles.detailText}>
                <Text style={styles.label}>Assessment Date: </Text>
                {assessmentDate}
              </Text>
            </View>
            
            <View style={styles.detailRow}>
              <Ionicons name="calendar-outline" size={14} color="#666" />
              <Text style={styles.detailText}>
                <Text style={styles.label}>Birthdate: </Text>
                {formattedBirthdate} ({age})
              </Text>
            </View>
            
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color="#666" />
              <Text style={styles.detailText}>
                <Text style={styles.label}>Sex: </Text>
                {sex}
              </Text>
            </View>
            
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={14} color="#666" />
              <Text style={styles.detailText}>
                <Text style={styles.label}>Purok: </Text>
                {purok}
              </Text>
            </View>
            
            <View style={styles.detailRow}>
              <Ionicons name="people-outline" size={14} color="#666" />
              <Text style={styles.detailText}>
                <Text style={styles.label}>Civil Status: </Text>
                {civilStatus}
              </Text>
            </View>
            
            <View style={styles.detailRow}>
              <Ionicons name="call-outline" size={14} color="#666" />
              <Text style={styles.detailText}>
                <Text style={styles.label}>Contact: </Text>
                {contactNo}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      );
    } catch (error) {
      console.error('Error rendering health assessment item:', error);
      return (
        <View style={[styles.recordCard, { borderLeftColor: '#F44336' }]}>
          <Text style={styles.errorText}>Error loading assessment data</Text>
        </View>
      );
    }
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.loadingText}>Loading health assessments...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, styles.centerContent, { padding: 16 }]}>
        <Ionicons 
          name={authError ? 'alert-circle-outline' : 'wifi-off-outline'} 
          size={48} 
          color="#F44336" 
        />
        <Text style={styles.errorText}>{error}</Text>
        {!authError && (
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={fetchAssessments}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchFilterContainer}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, purok, or contact..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.resultsCount}>
          {filteredAssessments.length} {filteredAssessments.length === 1 ? 'assessment' : 'assessments'} found
          {searchQuery && ` for "${searchQuery}"`}
          {filterStatus !== 'all' && ` (${filterStatus})`}
        </Text>
      </View>

      {filteredAssessments.length === 0 ? (
        <View style={[styles.container, styles.centerContent, { padding: 16 }]}>
          <Ionicons name="document-text-outline" size={64} color="#9E9E9E" />
          <Text style={styles.emptyTitle}>
            {assessments.length === 0 
              ? "No Health Assessments" 
              : "No Matching Assessments"}
          </Text>
          <Text style={styles.emptySubtitle}>
            {assessments.length === 0 
              ? "You haven't created any health assessments yet."
              : "No assessments match your search criteria."}
          </Text>
          {assessments.length === 0 && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.push('/health-assessment')}
            >
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.primaryButtonText}>Create New Assessment</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredAssessments}
          renderItem={renderAssessmentItem}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#2196F3']}
              tintColor="#2196F3"
            />
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    textAlign: 'center',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  errorText: {
    fontSize: 14,
    color: '#d32f2f',
    marginTop: 12,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#2196F3',
    borderRadius: 6,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  addButton: {
    padding: 8,
  },
  // Search and Filter Styles
  searchFilterContainer: {
    backgroundColor: '#fff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 16,
    color: '#212529',
  },
  clearButton: {
    padding: 4,
  },
  filterContainer: {
    marginBottom: 8,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#495057',
    marginBottom: 8,
  },
  filterButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  filterButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  filterButtonActive: {
    backgroundColor: '#2196F3',
    borderColor: '#2196F3',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#495057',
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  resultsCount: {
    fontSize: 13,
    color: '#6c757d',
    textAlign: 'center',
    marginTop: 4,
  },
  listContent: {
    padding: 12,
    paddingBottom: 16,
  },
  // Card Styles - OPTIMIZED SPACING
  recordCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    borderLeftWidth: 4,
    borderLeftColor: '#008081',
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    marginRight: 8,
  },
  redFlagBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fdecea',
    borderLeftWidth: 3,
    borderLeftColor: '#d32f2f',
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  redFlagText: {
    marginLeft: 6,
    color: '#d32f2f',
    fontSize: 12,
    flex: 1,
    lineHeight: 16,
  },
  recordDetails: {
    marginBottom: 0, // Removed bottom margin since there's no actions section
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  detailText: {
    marginLeft: 6,
    color: '#666',
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  // Removed recordActions, viewButton, and viewButtonText styles
  label: {
    fontWeight: '600',
    color: '#444',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#999',
    marginTop: 6,
    textAlign: 'center',
    marginBottom: 16,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#2196F3',
    borderRadius: 6,
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
    fontSize: 14,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  separator: {
    height: 8,
  },
});