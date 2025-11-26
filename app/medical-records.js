import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function MedicalRecordsScreen() {
  const router = useRouter();

  // Mock data for records
  const records = [
    {
      id: '1',
      type: 'Family Planning',
      date: '2023-06-15',
      status: 'Active',
      details: 'Oral Contraceptives - Next checkup in 3 months',
      icon: 'people',
      color: '#4CAF50'
    },
    {
      id: '2',
      type: 'Immunization',
      date: '2023-06-10',
      status: 'Completed',
      details: 'BCG, Hepatitis B, Pentavalent',
      icon: 'medical',
      color: '#2196F3'
    },
    {
      id: '3',
      type: 'Health Assessment',
      date: '2023-06-05',
      status: 'Follow-up',
      details: 'Blood pressure monitoring required',
      icon: 'medkit',
      color: '#FF9800'
    },
  ];

  const renderRecordItem = ({ item }) => (
    <View style={styles.recordCard}>
      <View style={[styles.iconContainer, { backgroundColor: `${item.color}20` }]}>
        <Ionicons name={item.icon} size={24} color={item.color} />
      </View>
      <View style={styles.recordInfo}>
        <View style={styles.recordHeader}>
          <Text style={styles.recordType}>{item.type}</Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <Text style={styles.statusText}>{item.status}</Text>
          </View>
        </View>
        <Text style={styles.recordDate}>{formatDate(item.date)}</Text>
        <Text style={styles.recordDetails}>
          {item.details}
        </Text>
        {item.notes && (
          <View style={styles.notesContainer}>
            <Text style={styles.notesLabel}>Notes:</Text>
            <Text style={styles.notesText}>{item.notes}</Text>
          </View>
        )}
      </View>
    </View>
  );

  const getStatusColor = (status) => {
    switch (status.toLowerCase()) {
      case 'active':
        return '#4CAF50';
      case 'completed':
        return '#2196F3';
      case 'follow-up':
        return '#FF9800';
      default:
        return '#9E9E9E';
    }
  };

  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('en-US', options);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerSubtitle}>View and manage health records</Text>
      </View>

      <View style={styles.cardList}>
        <TouchableOpacity 
          style={[styles.card, { borderLeftColor: '#4CAF50' }]}
          onPress={() => router.push('/family-planning-list')}
        >
          <View style={[styles.cardIcon, { backgroundColor: '#4CAF5020' }]}>
            <Ionicons name="people" size={28} color="#4CAF50" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Family Planning Records</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#888" />
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.card, { borderLeftColor: '#2196F3' }]}
          onPress={() => router.push('/immunization-list')}
        >
          <View style={[styles.cardIcon, { backgroundColor: '#2196F320' }]}>
            <Ionicons name="medical" size={28} color="#2196F3" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Immunization Records</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#888" />
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.card, { borderLeftColor: '#FF9800' }]}
          onPress={() => router.push('/health-assessment-list')}
        >
          <View style={[styles.cardIcon, { backgroundColor: '#FF980020' }]}>
            <Ionicons name="medkit" size={28} color="#FF9800" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Health Assessment Records</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#888" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 16,
  },
  header: {
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#666',
  },
  cardList: {
    width: '100%',
    marginBottom: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  cardIcon: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  cardCount: {
    fontSize: 13,
    color: '#666',
  },
  recentSection: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  seeAllText: {
    color: '#2196F3',
    fontWeight: '500',
  },
  recordsList: {
    paddingBottom: 24,
  },
  recordCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  recordInfo: {
    flex: 1,
    marginRight: 12,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  recordType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'capitalize',
  },
  recordDate: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  recordDetails: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  notesContainer: {
    marginTop: 8,
    padding: 8,
    backgroundColor: '#f5f5f5',
    borderRadius: 6,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#555',
    marginBottom: 2,
  },
  notesText: {
    fontSize: 13,
    color: '#444',
    lineHeight: 18,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#9e9e9e',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#bdbdbd',
    textAlign: 'center',
  },
});
