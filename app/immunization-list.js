import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
// Import using direct path
const { getImmunizationRecords } = require('../services/immunizationService.js');

// Format date to 'MMM d, yyyy' format
const formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';
  
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  
  const month = months[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  
  return `${month} ${day}, ${year}`;
};

// Format date to YYYY-MM-DD for comparison
const formatDateForInput = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';
  
  return date.toISOString().split('T')[0];
};

// Helper function to find the next Wednesday on or after a given date
const findNextWednesday = (date) => {
  const result = new Date(date);
  const dayOfWeek = result.getDay();
  const daysToAdd = (3 + 7 - dayOfWeek) % 7;
  result.setDate(result.getDate() + daysToAdd);
  return result;
};

export default function ImmunizationList() {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [scheduleDate, setScheduleDate] = useState('');
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const router = useRouter();

  const fetchRecords = async () => {
    try {
      const data = await getImmunizationRecords();
      setRecords(Array.isArray(data) ? data : []);
      setFilteredRecords(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      console.error('Error fetching records:', err);
      setError('Failed to fetch records. Please try again.');
      setRecords([]);
      setFilteredRecords([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [searchQuery, filterStatus, scheduleDate, records]);

  const applyFilters = () => {
    let filtered = [...records];

    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(item => {
        const childName = `${item.child_first_name || ''} ${item.child_last_name || ''}`.toLowerCase();
        return childName.includes(query);
      });
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter(item => {
        const birthDate = item.date_of_birth;
        const nextSchedule = getNextVaccineSchedule(birthDate, item.vaccinations);
        
        switch (filterStatus) {
          case 'upcoming':
            return nextSchedule.vaccines.length > 0 && !nextSchedule.isOverdue;
          case 'overdue':
            return nextSchedule.vaccines.length > 0 && nextSchedule.isOverdue;
          case 'completed':
            return nextSchedule.vaccines.length === 0;
          default:
            return true;
        }
      });
    }

    if (scheduleDate.trim() !== '') {
      filtered = filtered.filter(item => {
        const birthDate = item.date_of_birth;
        const nextSchedule = getNextVaccineSchedule(birthDate, item.vaccinations);
        
        if (nextSchedule.date && formatDateForInput(nextSchedule.date) === scheduleDate) {
          return true;
        }
        
        const allPendingDates = getAllPendingVaccinationDates(birthDate, item.vaccinations);
        return allPendingDates.some(date => formatDateForInput(date) === scheduleDate);
      });
    }

    setFilteredRecords(filtered);
  };

  const getAllPendingVaccinationDates = (birthDate, vaccinations) => {
    if (!birthDate) return [];
    
    const birth = new Date(birthDate);
    if (isNaN(birth.getTime())) return [];
    
    let parsedVaccinations = {};
    try {
      parsedVaccinations = typeof vaccinations === 'string' ? JSON.parse(vaccinations) : vaccinations || {};
    } catch (e) {
      console.error('Error parsing vaccinations:', e);
      parsedVaccinations = {};
    }

    const fullSchedule = calculateVaccinationSchedule(birthDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const pendingDates = [];
    Object.entries(fullSchedule).forEach(([vaccineKey, scheduleInfo]) => {
      const date = scheduleInfo.date;
      const scheduledDate = new Date(date);
      scheduledDate.setHours(0, 0, 0, 0);
      
      const isGiven = parsedVaccinations[vaccineKey]?.given || false;
      if (!isGiven && scheduledDate >= today) {
        if (!pendingDates.includes(date)) {
          pendingDates.push(date);
        }
      }
    });
    
    return pendingDates.sort();
  };

  const getUpcomingScheduleDates = () => {
    const allDates = new Set();
    
    records.forEach(item => {
      const birthDate = item.date_of_birth;
      const pendingDates = getAllPendingVaccinationDates(birthDate, item.vaccinations);
      pendingDates.forEach(date => allDates.add(date));
    });
    
    return Array.from(allDates).sort().slice(0, 10);
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchRecords();
  };

  const calculateAge = (birthDate) => {
    if (!birthDate) return 'N/A';
    
    const birth = new Date(birthDate);
    if (isNaN(birth.getTime())) return 'Invalid Date';
    
    const today = new Date();
    let months = (today.getFullYear() - birth.getFullYear()) * 12;
    months -= birth.getMonth();
    months += today.getMonth();
    
    let days = today.getDate() - birth.getDate();
    
    if (days < 0) {
      const lastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      days += lastMonth.getDate();
      months--;
    }
    
    if (months === 0) {
      return `${days} ${days === 1 ? 'day' : 'days'}`;
    }
    
    return `${months} ${months === 1 ? 'month' : 'months'}${days > 0 ? `, ${days} ${days === 1 ? 'day' : 'days'}` : ''}`;
  };

  const calculateVaccinationSchedule = (birthDate) => {
    if (!birthDate) return {};
    
    const birth = new Date(birthDate);
    if (isNaN(birth.getTime())) return {};
    
    const schedule = {};
    
    const addDays = (date, days) => {
      const result = new Date(date);
      result.setDate(result.getDate() + days);
      return result;
    };
    
    const formatDate = (date) => date.toISOString().split('T')[0];
    
    schedule.bcg_dose_1 = { date: formatDate(birth), given: false };
    schedule.hepatitis_b_dose_1 = { date: formatDate(birth), given: false };
    
    const firstDoseTarget = addDays(birth, 45);
    const firstDoseDate = findNextWednesday(firstDoseTarget);
    
    const secondDoseTarget = addDays(firstDoseDate, 28);
    const secondDoseDate = findNextWednesday(secondDoseTarget);
    
    const thirdDoseTarget = addDays(secondDoseDate, 28);
    const thirdDoseDate = findNextWednesday(thirdDoseTarget);
    
    schedule.pentavalent_dose_1 = { date: formatDate(firstDoseDate), given: false };
    schedule.pentavalent_dose_2 = { date: formatDate(secondDoseDate), given: false };
    schedule.pentavalent_dose_3 = { date: formatDate(thirdDoseDate), given: false };
    
    schedule.opv_dose_1 = { date: formatDate(firstDoseDate), given: false };
    schedule.opv_dose_2 = { date: formatDate(secondDoseDate), given: false };
    schedule.opv_dose_3 = { date: formatDate(thirdDoseDate), given: false };
    
    schedule.pcv_dose_1 = { date: formatDate(firstDoseDate), given: false };
    schedule.pcv_dose_2 = { date: formatDate(secondDoseDate), given: false };
    schedule.pcv_dose_3 = { date: formatDate(thirdDoseDate), given: false };
    
    schedule.ipv_dose_1 = { date: formatDate(thirdDoseDate), given: false };
    
    const nineMonthsFromBirth = new Date(birth);
    nineMonthsFromBirth.setMonth(nineMonthsFromBirth.getMonth() + 9);
    const nineMonthWednesday = findNextWednesday(nineMonthsFromBirth);
    
    schedule.ipv_dose_2 = { date: formatDate(nineMonthWednesday), given: false };
    schedule.mmr_dose_1 = { date: formatDate(nineMonthWednesday), given: false };
    
    const twelveMonthsFromBirth = new Date(birth);
    twelveMonthsFromBirth.setMonth(twelveMonthsFromBirth.getMonth() + 12);
    schedule.mmr_dose_2 = { date: formatDate(findNextWednesday(twelveMonthsFromBirth)), given: false };
    
    return schedule;
  };

  const getVaccineDisplayName = (vaccineKey) => {
    const doseNumber = vaccineKey.match(/_(\d+)$/)?.[1] || '';
    const baseName = vaccineKey.replace(/_\d+$/, '')
      .replace('_dose', '')
      .replace('_', ' ')
      .replace(/\b\w/g, l => l.toUpperCase());
    
    return `${baseName} ${doseNumber ? `(Dose ${doseNumber})` : ''}`;
  };

  const getVaccineGroupName = (vaccineKey) => {
    if (vaccineKey.includes('bcg') || vaccineKey.includes('hepatitis')) return 'At Birth';
    if (vaccineKey.includes('pentavalent_1') || vaccineKey.includes('opv_1') || vaccineKey.includes('pcv_1')) return '6 Weeks';
    if (vaccineKey.includes('pentavalent_2') || vaccineKey.includes('opv_2') || vaccineKey.includes('pcv_2')) return '10 Weeks';
    if (vaccineKey.includes('pentavalent_3') || vaccineKey.includes('opv_3') || vaccineKey.includes('pcv_3') || vaccineKey.includes('ipv_1')) return '14 Weeks';
    if (vaccineKey.includes('mmr_1') || vaccineKey.includes('ipv_2')) return '9 Months';
    if (vaccineKey.includes('mmr_2')) return '12 Months';
    return 'Other';
  };

  const getNextVaccineSchedule = (birthDate, vaccinations) => {
    if (!birthDate) return { text: 'N/A', date: null, vaccines: [] };
    
    const birth = new Date(birthDate);
    if (isNaN(birth.getTime())) return { text: 'Invalid Date', date: null, vaccines: [] };
    
    let parsedVaccinations = {};
    try {
      parsedVaccinations = typeof vaccinations === 'string' ? JSON.parse(vaccinations) : vaccinations || {};
    } catch (e) {
      console.error('Error parsing vaccinations:', e);
      parsedVaccinations = {};
    }

    const fullSchedule = calculateVaccinationSchedule(birthDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const vaccinesByDate = {};
    Object.entries(fullSchedule).forEach(([vaccineKey, scheduleInfo]) => {
      const date = scheduleInfo.date;
      if (!vaccinesByDate[date]) {
        vaccinesByDate[date] = [];
      }
      vaccinesByDate[date].push({
        key: vaccineKey,
        name: getVaccineDisplayName(vaccineKey),
        group: getVaccineGroupName(vaccineKey),
        date: date,
        given: parsedVaccinations[vaccineKey]?.given || false
      });
    });
    
    const sortedDates = Object.keys(vaccinesByDate).sort();
    
    for (const date of sortedDates) {
      const scheduledDate = new Date(date);
      scheduledDate.setHours(0, 0, 0, 0);
      
      const pendingVaccines = vaccinesByDate[date].filter(v => !v.given);
      
      if (pendingVaccines.length > 0) {
        const isOverdue = scheduledDate < today;
        
        return {
          text: `${formatDate(date)}`,
          date: date,
          vaccines: pendingVaccines,
          isOverdue,
          group: pendingVaccines[0].group
        };
      }
    }
    
    return { 
      text: 'All primary vaccinations completed',
      date: null,
      vaccines: [],
      isOverdue: false
    };
  };

  const parseVaccinations = (vaccinations) => {
    try {
      if (!vaccinations) return {};
      if (typeof vaccinations === 'string') {
        return JSON.parse(vaccinations);
      }
      return vaccinations;
    } catch (error) {
      console.error('Error parsing vaccinations:', error);
      return {};
    }
  };

  const isVaccineAdministered = (item, vaccineKey) => {
    const vaccinations = parseVaccinations(item.vaccinations);
    const formattedKey1 = vaccineKey.replace(/(\d+)/, '_$1');
    const formattedKey2 = vaccineKey.replace(/_/g, '');
    
    if (vaccinations[formattedKey1]?.given || vaccinations[formattedKey2]?.given) {
      return true;
    }
    
    if (item[vaccineKey] !== undefined) {
      return item[vaccineKey] === true || 
             item[vaccineKey] === '1' || 
             item[vaccineKey] === 1 ||
             item[vaccineKey] === 'true';
    }
    
    return false;
  };

  const getAdministeredVaccines = (item) => {
    const vaccines = [];
    
    if (isVaccineAdministered(item, 'bcg_dose1')) vaccines.push('BCG (Dose 1)');
    if (isVaccineAdministered(item, 'hepatitis_b_dose1')) vaccines.push('Hepatitis B (Dose 1)');
    if (isVaccineAdministered(item, 'pentavalent_dose1')) vaccines.push('Pentavalent (Dose 1)');
    if (isVaccineAdministered(item, 'pentavalent_dose2')) vaccines.push('Pentavalent (Dose 2)');
    if (isVaccineAdministered(item, 'pentavalent_dose3')) vaccines.push('Pentavalent (Dose 3)');
    if (isVaccineAdministered(item, 'opv_dose1')) vaccines.push('OPV (Dose 1)');
    if (isVaccineAdministered(item, 'opv_dose2')) vaccines.push('OPV (Dose 2)');
    if (isVaccineAdministered(item, 'opv_dose3')) vaccines.push('OPV (Dose 3)');
    if (isVaccineAdministered(item, 'pcv_dose1')) vaccines.push('PCV (Dose 1)');
    if (isVaccineAdministered(item, 'pcv_dose2')) vaccines.push('PCV (Dose 2)');
    if (isVaccineAdministered(item, 'pcv_dose3')) vaccines.push('PCV (Dose 3)');
    if (isVaccineAdministered(item, 'ipv_dose1')) vaccines.push('IPV (Dose 1)');
    if (isVaccineAdministered(item, 'ipv_dose2')) vaccines.push('IPV (Dose 2)');
    if (isVaccineAdministered(item, 'mmr_dose1')) vaccines.push('MMR (Dose 1)');
    if (isVaccineAdministered(item, 'mmr_dose2')) vaccines.push('MMR (Dose 2)');
    
    return vaccines;
  };

  const renderRecordItem = ({ item }) => {
    const childName = `${item.child_first_name || ''} ${item.child_last_name || ''}`.trim() || 'Unnamed Child';
    const birthDate = item.date_of_birth;
    const age = calculateAge(birthDate);
    const nextSchedule = getNextVaccineSchedule(birthDate, item.vaccinations);
    const administeredVaccines = getAdministeredVaccines(item);
    const hasVaccines = administeredVaccines.length > 0;
    
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() => router.push(`/immunization-view?id=${item.id}`)}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.childName} numberOfLines={1}>
              {childName}
            </Text>
            <View style={styles.childMeta}>
              <Text style={styles.childMetaText}>
                {age} • {formatDate(birthDate)}
              </Text>
            </View>
          </View>
        </View>
        
        <View style={styles.divider} />
        
        <View style={styles.detailsContainer}>
          <View style={styles.detailItem}>
            <Ionicons name="medkit-outline" size={14} color="#666" />
            <Text style={styles.detailText} numberOfLines={2}>
              <Text style={styles.detailLabel}>Vaccines Given: </Text>
              {hasVaccines 
                ? administeredVaccines.join(', ')
                : 'No vaccines given yet'}
            </Text>
          </View>
          
          {nextSchedule.vaccines.length > 0 ? (
            <View style={styles.vaccineGroup}>
              <Text style={styles.vaccineGroupTitle}>
                {nextSchedule.isOverdue ? 'Overdue' : 'Next'} Vaccination: {nextSchedule.group}
              </Text>
              <View style={styles.vaccineDateContainer}>
                <Ionicons 
                  name="calendar-outline" 
                  size={14} 
                  color={nextSchedule.isOverdue ? '#ff3b30' : '#666'} 
                />
                <Text style={[
                  styles.vaccineDateText,
                  nextSchedule.isOverdue && styles.overdueText
                ]}>
                  {formatDate(nextSchedule.date)}
                </Text>
              </View>
              <View style={styles.vaccineList}>
                {nextSchedule.vaccines.map((vaccine, index) => (
                  <View key={`${vaccine.key}-${index}`} style={styles.vaccineItem}>
                    <Text style={styles.vaccineName}>{vaccine.name}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.completedGroup}>
              <Text style={styles.completedText}>All primary vaccinations completed</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2196F3" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="warning" size={48} color="#ff7043" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchRecords}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const upcomingDates = getUpcomingScheduleDates();

  return (
    <View style={styles.container}>
      <View style={styles.searchFilterContainer}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by child's name..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
          
          <TouchableOpacity 
            style={[
              styles.filterToggleButton,
              (filterStatus !== 'all' || scheduleDate || showFilters) && styles.filterToggleButtonActive
            ]}
            onPress={() => setShowFilters(!showFilters)}
          >
            <Ionicons 
              name="filter" 
              size={20} 
              color={(filterStatus !== 'all' || scheduleDate || showFilters) ? '#fff' : '#666'} 
            />
            {(filterStatus !== 'all' || scheduleDate) && (
              <View style={styles.filterIndicator} />
            )}
          </TouchableOpacity>
        </View>

        {showFilters && (
          <View style={styles.filtersSection}>
            <View style={styles.filterGroup}>
              <Text style={styles.filterLabel}>Status:</Text>
              <View style={styles.filterButtons}>
                {['all', 'upcoming', 'overdue', 'completed'].map((status) => (
                  <TouchableOpacity
                    key={status}
                    style={[
                      styles.filterButton,
                      filterStatus === status && styles.filterButtonActive
                    ]}
                    onPress={() => setFilterStatus(status)}
                  >
                    <Text style={[
                      styles.filterButtonText,
                      filterStatus === status && styles.filterButtonTextActive
                    ]}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.filterGroup}>
              <Text style={styles.filterLabel}>Schedule Date:</Text>
              <TouchableOpacity
                style={[
                  styles.scheduleDateButton,
                  scheduleDate && styles.filterButtonActive
                ]}
                onPress={() => setShowDateFilter(!showDateFilter)}
              >
                <Ionicons name="calendar" size={16} color={scheduleDate ? '#fff' : '#495057'} />
                <Text style={[
                  styles.filterButtonText,
                  scheduleDate && styles.filterButtonTextActive
                ]}>
                  {scheduleDate ? formatDate(scheduleDate) : 'Select Date'}
                </Text>
                {scheduleDate && (
                  <TouchableOpacity 
                    onPress={(e) => {
                      e.stopPropagation();
                      setScheduleDate('');
                    }} 
                    style={styles.clearDateButton}
                  >
                    <Ionicons name="close-circle" size={16} color="#fff" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>

              {showDateFilter && (
                <View style={styles.dateFilterContainer}>
                  <Text style={styles.dateFilterLabel}>Select schedule date:</Text>
                  
                  <View style={styles.dateInputContainer}>
                    <TextInput
                      style={styles.dateInput}
                      placeholder="YYYY-MM-DD"
                      value={scheduleDate}
                      onChangeText={setScheduleDate}
                    />
                    {scheduleDate && (
                      <TouchableOpacity onPress={() => setScheduleDate('')} style={styles.clearDateButton}>
                        <Ionicons name="close-circle" size={20} color="#999" />
                      </TouchableOpacity>
                    )}
                  </View>

                  <Text style={styles.quickDatesLabel}>Upcoming dates:</Text>
                  <View style={styles.quickDatesContainer}>
                    {upcomingDates.length > 0 ? (
                      upcomingDates.map((date) => (
                        <TouchableOpacity
                          key={date}
                          style={[
                            styles.quickDateButton,
                            scheduleDate === date && styles.quickDateButtonActive
                          ]}
                          onPress={() => {
                            setScheduleDate(date);
                            setShowDateFilter(false);
                          }}
                        >
                          <Text style={[
                            styles.quickDateText,
                            scheduleDate === date && styles.quickDateTextActive
                          ]}>
                            {formatDate(date)}
                          </Text>
                        </TouchableOpacity>
                      ))
                    ) : (
                      <Text style={styles.noDatesText}>No upcoming vaccination dates</Text>
                    )}
                  </View>
                </View>
              )}
            </View>

            {(filterStatus !== 'all' || scheduleDate) && (
              <TouchableOpacity 
                style={styles.clearFiltersButton}
                onPress={() => {
                  setFilterStatus('all');
                  setScheduleDate('');
                }}
              >
                <Text style={styles.clearFiltersText}>Clear All Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <Text style={styles.resultsCount}>
          {filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'} found
          {searchQuery && ` for "${searchQuery}"`}
          {filterStatus !== 'all' && ` (${filterStatus})`}
          {scheduleDate && ` on ${formatDate(scheduleDate)}`}
        </Text>
      </View>

      <FlatList
        data={filteredRecords}
        renderItem={renderRecordItem}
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
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="medical" size={64} color="#e0e0e0" />
            <Text style={styles.emptyText}>
              {records.length === 0 
                ? "No immunization records found" 
                : "No records match your search criteria"}
            </Text>
            <Text style={styles.emptySubtext}>
              {records.length === 0 
                ? "Add a new record to get started" 
                : "Try adjusting your search or filter"}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  
  // Search and Filter Styles
  searchFilterContainer: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  
  searchIcon: {
    marginRight: 8,
  },
  
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: '#212529',
  },
  
  clearButton: {
    padding: 4,
    marginLeft: 4,
  },
  
  filterToggleButton: {
    padding: 8,
    borderRadius: 6,
    marginLeft: 8,
    backgroundColor: 'transparent',
  },
  
  filterToggleButtonActive: {
    backgroundColor: '#2196F3',
  },
  
  filterIndicator: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ff3b30',
  },
  
  filtersSection: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  
  filterGroup: {
    marginBottom: 12,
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
    gap: 8,
  },
  
  filterButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dee2e6',
    flexDirection: 'row',
    alignItems: 'center',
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
  
  scheduleDateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dee2e6',
    gap: 6,
  },
  
  clearDateButton: {
    padding: 2,
  },
  
  // Date Filter Styles
  dateFilterContainer: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  
  dateFilterLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#495057',
    marginBottom: 8,
  },
  
  dateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 6,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  
  dateInput: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 14,
    color: '#212529',
  },
  
  quickDatesLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6c757d',
    marginBottom: 8,
  },
  
  quickDatesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  
  quickDateButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  
  quickDateButtonActive: {
    backgroundColor: '#2196F3',
    borderColor: '#2196F3',
  },
  
  quickDateText: {
    fontSize: 12,
    color: '#495057',
    fontWeight: '500',
  },
  
  quickDateTextActive: {
    color: '#fff',
  },
  
  noDatesText: {
    fontSize: 12,
    color: '#6c757d',
    fontStyle: 'italic',
  },
  
  clearFiltersButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#6c757d',
    alignSelf: 'flex-start',
  },
  
  clearFiltersText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
  
  resultsCount: {
    fontSize: 14,
    color: '#6c757d',
    textAlign: 'center',
  },
  
  listContent: {
    padding: 12,
  },
  
  // Loading and Error States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  
  errorText: {
    fontSize: 16,
    color: '#dc3545',
    textAlign: 'center',
    marginVertical: 16,
    paddingHorizontal: 20,
  },
  
  retryButton: {
    backgroundColor: '#0d6efd',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 6,
  },
  
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#fff',
  },
  
  emptyText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#495057',
    marginTop: 16,
    textAlign: 'center',
  },
  
  emptySubtext: {
    fontSize: 14,
    color: '#6c757d',
    marginTop: 8,
    textAlign: 'center',
  },
  
  // Card Styles - OPTIMIZED SPACING
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    borderColor: '#008081',
    borderLeftWidth: 4,
  },
  
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8, // Reduced from 12
  },
  
  childName: {
    fontSize: 16, // Slightly smaller
    fontWeight: '600',
    color: '#212529',
    marginBottom: 2, // Reduced from 4
  },
  
  childMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  
  childMetaText: {
    fontSize: 12, // Smaller
    color: '#6c757d',
  },
  
  divider: {
    height: 1,
    backgroundColor: '#e9ecef',
    marginVertical: 8, // Reduced from 12
  },
  
  detailsContainer: {
    marginBottom: 0, // Removed bottom margin
  },
  
  detailItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8, // Reduced from 12
  },
  
  detailLabel: {
    fontWeight: '500',
    color: '#495057',
  },
  
  detailText: {
    flex: 1,
    fontSize: 13, // Smaller
    color: '#495057',
    marginLeft: 6, // Reduced from 8
    lineHeight: 18, // Tighter line height
  },
  
  // Vaccine Schedule Styles - OPTIMIZED SPACING
  vaccineGroup: {
    marginBottom: 0, // Removed bottom margin
  },
  
  vaccineGroupTitle: {
    fontSize: 14, // Smaller
    fontWeight: '600',
    color: '#4a5568',
    marginBottom: 4, // Reduced from 8
  },
  
  vaccineDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4, // Reduced from 8
  },
  
  vaccineDateText: {
    fontSize: 13, // Smaller
    color: '#4a5568',
    marginLeft: 6, // Reduced from 8
  },
  
  overdueText: {
    color: '#ff3b30',
    fontWeight: '500',
  },
  
  vaccineList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4, // Reduced from 8
  },
  
  vaccineItem: {
    backgroundColor: '#f0f4f8',
    borderRadius: 3, // Smaller
    paddingVertical: 2, // Reduced from 4
    paddingHorizontal: 6, // Reduced from 8
  },
  
  vaccineName: {
    fontSize: 12, // Smaller
    color: '#1f2937',
  },
  
  completedGroup: {
    marginTop: 4, // Small top margin only
  },
  
  completedText: {
    fontSize: 13, // Smaller
    color: '#166534',
    fontStyle: 'italic',
  },
});