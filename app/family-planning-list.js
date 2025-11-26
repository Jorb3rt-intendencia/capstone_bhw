import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  Alert, 
  ActivityIndicator, 
  RefreshControl,
  SafeAreaView,
  StatusBar,
  TextInput
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getFamilyPlanningRecords, deleteFamilyPlanningRecord } from '../services/familyPlanningService';
import AsyncStorage from '@react-native-async-storage/async-storage';

const FamilyPlanningList = () => {
  const router = useRouter();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchRecords = async () => {
    try {
      setError(null);
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        router.replace('/login');
        return;
      }
      
      console.log('Fetching family planning records...');
      const data = await getFamilyPlanningRecords();
      console.log('Fetched records:', data);
      
      if (data && Array.isArray(data)) {
        setRecords(data);
      } else {
        console.warn('Unexpected data format:', data);
        setRecords([]);
      }
    } catch (error) {
      console.error('Error in fetchRecords:', error);
      setError(error.message || 'Failed to fetch records. Please try again.');
      if (error.response?.status === 401) {
        await AsyncStorage.multiRemove(['token', 'user']);
        router.replace('/login');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchRecords();
    }, [])
  );

  useEffect(() => {
    fetchRecords();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchRecords();
  };

  const filteredRecords = records.filter(item => {
    const clientName = item.client_info?.first_name && item.client_info?.last_name 
      ? `${item.client_info.last_name}, ${item.client_info.first_name}${item.client_info.middle_initial ? ` ${item.client_info.middle_initial}.` : ''}`.toLowerCase()
      : '';
    const method = (item.acknowledgement?.selected_method || item.reproductive_details?.current_method || '').toLowerCase();
    const query = searchQuery.toLowerCase();
    return clientName.includes(query) || method.includes(query);
  });

  const renderItem = ({ item }) => {
    console.log('Rendering item:', item);
    
    const clientName = item.client_info?.first_name && item.client_info?.last_name 
      ? `${item.client_info.last_name}, ${item.client_info.first_name}${item.client_info.middle_initial ? ` ${item.client_info.middle_initial}.` : ''}`
      : 'No Name Provided';
    
    const formatDate = (dateString) => {
      if (!dateString) return 'Not scheduled';
      try {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      } catch (e) {
        return 'Invalid date';
      }
    };
    
    const consentDate = item.acknowledgement?.consent_date || item.created_at;
    const nextVisitDate = item.acknowledgement?.next_schedule_date;
    const method = item.acknowledgement?.selected_method || item.reproductive_details?.current_method || 'Not specified';
    const clientType = item.reproductive_details?.client_type || 'Unknown';
    const age = item.client_info?.age || 'N/A';
    const civilStatus = item.client_info?.civil_status ? 
      item.client_info.civil_status.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') : 
      'N/A';
    
    const getStatus = () => {
      if (!nextVisitDate) return 'Active';
      const today = new Date();
      const visitDate = new Date(nextVisitDate);
      return visitDate >= today ? 'Active' : 'Due for Follow-up';
    };
    
    const status = getStatus();
    const statusBgColor = status === 'Active' ? '#008081' : '#FF9800';

    return (
      <TouchableOpacity 
        style={styles.card}
        onPress={() => router.push({
          pathname: '/family-planning/view',
          params: { id: item.id }
        })}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.clientName} numberOfLines={1} ellipsizeMode="tail">
              {clientName}
            </Text>
            <View style={styles.clientMeta}>
              <Text style={styles.clientMetaText}>
                {age} years • {civilStatus}
              </Text>
              <View 
                style={[
                  styles.statusBadge, 
                  { backgroundColor: statusBgColor }
                ]}
              >
                <Text style={styles.statusText}>{status}</Text>
              </View>
            </View>
          </View>
          <Text style={styles.clientType}>
            {clientType.replace(/_/g, ' ')}
          </Text>
        </View>
        
        <View style={styles.divider} />
        
        <View style={styles.detailsContainer}>
          <View style={styles.detailItem}>
            <Ionicons name="medkit-outline" size={14} color="#666" />
            <Text style={styles.detailText}>
              <Text style={styles.detailLabel}>Method: </Text>
              {method}
            </Text>
          </View>
          
          <View style={styles.detailItem}>
            <Ionicons name="calendar-outline" size={14} color="#666" />
            <Text style={styles.detailText}>
              <Text style={styles.detailLabel}>Consent Date: </Text>
              {formatDate(consentDate)}
            </Text>
          </View>
          
          <View style={styles.detailItem}>
            <Ionicons name="calendar" size={14} color="#666" />
            <Text style={styles.detailText}>
              <Text style={styles.detailLabel}>Next Visit: </Text>
              {formatDate(nextVisitDate)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#008081" />
          <Text style={styles.loadingText}>Loading records...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={48} color="#f44336" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={fetchRecords}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f7fa" />
      <View style={styles.container}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#7f8c8d" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or method..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
              <Ionicons name="close-circle" size={20} color="#7f8c8d" />
            </TouchableOpacity>
          ) : null}
        </View>
        
        <FlatList
          data={filteredRecords}
          renderItem={renderItem}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#4CAF50']}
              tintColor="#4CAF50"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="document-text" size={48} color="#e0e0e0" />
              <Text style={styles.emptyStateText}>
                {searchQuery ? 'No records match your search' : 'No records found'}
              </Text>
              <Text style={styles.emptyStateSubtext}>
                {searchQuery ? 'Try adjusting your search terms' : 'Tap the + button to add a new record'}
              </Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  container: {
    flex: 1,
    padding: 12, // Reduced from 16
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16, // Reduced from 20
    marginTop: 8, // Reduced from 10
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2c3e50',
  },
  addButton: {
    backgroundColor: '#4CAF50',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8, // Reduced from 10
    marginBottom: 12, // Reduced from 16
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  searchIcon: {
    marginRight: 8, // Reduced from 10
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#2c3e50',
  },
  clearButton: {
    marginLeft: 8, // Reduced from 10
  },
  listContent: {
    paddingBottom: 16, // Reduced from 20
  },
  // Card Styles - OPTIMIZED SPACING
  card: {
    backgroundColor: '#fff',
    borderRadius: 10, // Slightly smaller
    padding: 12, // Reduced from 16
    marginBottom: 8, // Reduced from 16
    elevation: 2, // Reduced from 3
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 }, // Reduced from 2
    shadowOpacity: 0.08, // Reduced from 0.1
    shadowRadius: 3, // Reduced from 4
    borderLeftWidth: 4,
    borderLeftColor: '#008081',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8, // Reduced from 12
    alignItems: 'flex-start',
  },
  clientName: {
    fontSize: 16, // Reduced from 18
    fontWeight: '700',
    color: '#2c3e50',
    marginBottom: 2, // Reduced from 4
  },
  clientMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  clientMetaText: {
    fontSize: 12, // Reduced from 13
    color: '#7f8c8d',
    marginRight: 6, // Reduced from 8
  },
  statusBadge: {
    paddingHorizontal: 6, // Reduced from 8
    paddingVertical: 2,
    borderRadius: 8, // Reduced from 10
    marginTop: 2, // Reduced from 4
  },
  statusText: {
    color: '#fff',
    fontSize: 10, // Reduced from 11
    fontWeight: '600',
  },
  clientType: {
    fontSize: 11, // Reduced from 12
    color: '#7f8c8d',
    backgroundColor: '#f1f2f6',
    paddingHorizontal: 6, // Reduced from 8
    paddingVertical: 3, // Reduced from 4
    borderRadius: 8, // Reduced from 10
    overflow: 'hidden',
    textTransform: 'capitalize',
  },
  divider: {
    height: 1,
    backgroundColor: '#ecf0f1',
    marginVertical: 8, // Reduced from 12
  },
  detailsContainer: {
    marginBottom: 0, // Removed bottom margin
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'flex-start', // Changed from center for better text alignment
    marginBottom: 6, // Reduced from 10
  },
  detailText: {
    marginLeft: 8, // Reduced from 10
    color: '#2c3e50',
    fontSize: 13, // Reduced from 14
    flex: 1,
    lineHeight: 18, // Added tighter line height
  },
  detailLabel: {
    color: '#7f8c8d',
    fontWeight: '500',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32, // Reduced from 40
  },
  emptyStateText: {
    fontSize: 16, // Reduced from 18
    color: '#7f8c8d',
    marginTop: 12, // Reduced from 16
    textAlign: 'center',
    fontWeight: '600',
  },
  emptyStateSubtext: {
    fontSize: 13, // Reduced from 14
    color: '#bdc3c7',
    marginTop: 6, // Reduced from 8
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 8, // Reduced from 10
    fontSize: 14, // Reduced from 16
    color: '#7f8c8d',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16, // Reduced from 20
  },
  errorText: {
    fontSize: 14, // Reduced from 16
    color: '#f44336',
    textAlign: 'center',
    marginTop: 8, // Reduced from 10
    marginBottom: 16, // Reduced from 20
  },
  retryButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16, // Reduced from 20
    paddingVertical: 8, // Reduced from 10
    borderRadius: 6,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 14, // Reduced from 16
    fontWeight: '600',
  },
});

export default FamilyPlanningList;