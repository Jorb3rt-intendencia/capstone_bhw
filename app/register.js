import React, { useState } from 'react';
import { View, Text, TextInput, Button, Alert, StyleSheet, ActivityIndicator, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { router } from 'expo-router';
import { api } from '../api';
import { setItem } from '../utils/storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons'; // Added for icons

export default function RegisterScreen() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    sex: 'Male',
    phoneNumber: '',
    birthdate: new Date(),
    type: 'BHW',
    purok: '',
    street: '',
    city: '',
    province: ''
  });
  const [loading, setLoading] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false); // Added for password toggle

  const handleInputChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleDateChange = (event, selectedDate) => {
    const currentDate = selectedDate || formData.birthdate;
    setShowDatePicker(Platform.OS === 'ios');
    handleInputChange('birthdate', currentDate);
  };

  const register = async () => {
    const requiredFields = [
      'name', 'email', 'password', 'phoneNumber', 
      'purok', 'street', 'city', 'province'
    ];
    
    const emptyFields = requiredFields.filter(field => !formData[field].trim());
    
    if (emptyFields.length > 0) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setLoading(true);
    console.log('Starting registration process...');
    
    try {
      console.log('Attempting to register user:', { 
        name: formData.name.substring(0, 1) + '***', // Log partial name for privacy
        email: formData.email.substring(0, 3) + '***' + formData.email.split('@')[1] // Log partial email
      });
      
      // Create a timeout promise to handle network timeouts
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Network request timed out')), 25000)
      );

      // Prepare the data with correct field names for the backend
      const registrationData = {
        ...formData,
        phone_number: formData.phoneNumber, // Convert to snake_case for backend
        birthdate: formData.birthdate.toISOString().split('T')[0], // Format as YYYY-MM-DD
      };
      
      // Remove the camelCase phoneNumber field to avoid duplication
      delete registrationData.phoneNumber;

      // Create the registration request
      const registrationPromise = api.post('/register', registrationData, {
        _skipAuth: true, // Skip auth for registration
        timeout: 20000, // 20 second timeout
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });

      // Race the registration against the timeout
      const response = await Promise.race([registrationPromise, timeoutPromise]);
      console.log('Registration response received');
      
      if (!response) {
        throw new Error('No response received from server');
      }
      
      if (response.data && response.data.user && response.data.token) {
        console.log('Registration successful, redirecting to login...');
        
        // Show success message and redirect to login
        Alert.alert(
          'Registration Successful', 
          'Your account has been created successfully. Please log in to continue.',
          [{
            text: 'OK',
            onPress: () => {
              // Clear the form
              setFormData({
                name: '',
                email: '',
                password: '',
                sex: 'Male',
                phoneNumber: '',
                birthdate: new Date(),
                type: 'BHW',
                purok: '',
                street: '',
                city: '',
                province: ''
              });
              // Navigate to login screen
              router.replace('/login');
            }
          }],
          { cancelable: false }
        );
      } else {
        console.error('Invalid response format:', response);
        throw new Error('Invalid response from server');
      }
    } catch (error) {
      console.error('Registration error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      
      let errorMessage = 'Failed to register. Please try again.';
      
      if (error.response) {
        // Server responded with an error status code
        errorMessage = error.response.data?.message || 
                     error.response.data?.error || 
                     `Server error: ${error.response.status}`;
      } else if (error.request) {
        // Request was made but no response was received
        errorMessage = 'No response from server. Please check your internet connection.';
      } else if (error.message === 'Network Error') {
        errorMessage = 'Unable to connect to the server. Please check your internet connection.';
      }
      
      Alert.alert('Registration Failed', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <View style={styles.container}>
        <Text style={styles.title}>Create Account</Text>
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="person" size={20} color="#6b7280" style={styles.icon} />
            <TextInput 
              style={styles.input} 
              placeholder="Full Name (e.g., Juan Dela Cruz)" 
              value={formData.name} 
              onChangeText={(text) => handleInputChange('name', text)}
            />
          </View>
          
          <View style={styles.pickerContainer}>
            <Text style={styles.label}>Sex</Text>
            <View style={styles.picker}>
              <Picker
                selectedValue={formData.sex}
                onValueChange={(value) => handleInputChange('sex', value)}>
                <Picker.Item label="Male" value="Male" />
                <Picker.Item label="Female" value="Female" />
                <Picker.Item label="Other" value="Other" />
              </Picker>
            </View>
          </View>
          
          <View style={styles.inputContainer}>
            <Ionicons name="call" size={20} color="#6b7280" style={styles.icon} />
            <TextInput 
              style={styles.input} 
              placeholder="Phone Number (e.g., +63 912 345 6789)" 
              value={formData.phoneNumber} 
              onChangeText={(text) => handleInputChange('phoneNumber', text)}
              keyboardType="phone-pad"
            />
          </View>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Birthdate</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => setShowDatePicker(true)}>
              <Ionicons name="calendar" size={20} color="#6b7280" style={styles.icon} />
              <Text style={styles.dateText}>{formData.birthdate.toLocaleDateString()}</Text>
            </TouchableOpacity>
            {showDatePicker && (
              <DateTimePicker
                value={formData.birthdate}
                mode="date"
                display="default"
                onChange={handleDateChange}
                maximumDate={new Date()}
              />
            )}
          </View>
          
          <View style={styles.pickerContainer}>
            <Text style={styles.label}>Type</Text>
            <View style={styles.picker}>
              <Picker
                selectedValue={formData.type}
                onValueChange={(value) => handleInputChange('type', value)}>
                <Picker.Item label="Barangay Health Worker" value="BHW" />
                <Picker.Item label="Nurse" value="NURSE" />
              </Picker>
            </View>
          </View>
        </View>
        
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Address</Text>
          
          <View style={styles.row}>
            <View style={[styles.inputContainer, { flex: 1, marginRight: 5 }]}>
              <Ionicons name="home" size={20} color="#6b7280" style={styles.icon} />
              <TextInput 
                style={styles.input} 
                placeholder="Purok (e.g., Purok 1)" 
                value={formData.purok} 
                onChangeText={(text) => handleInputChange('purok', text)}
              />
            </View>
            <View style={[styles.inputContainer, { flex: 2, marginLeft: 5 }]}>
              <Ionicons name="location" size={20} color="#6b7280" style={styles.icon} />
              <TextInput 
                style={styles.input} 
                placeholder="Street (e.g., Rizal St.)" 
                value={formData.street} 
                onChangeText={(text) => handleInputChange('street', text)}
              />
            </View>
          </View>
          
          <View style={styles.row}>
            <View style={[styles.inputContainer, { flex: 1, marginRight: 5 }]}>
              <Ionicons name="business" size={20} color="#6b7280" style={styles.icon} />
              <TextInput 
                style={styles.input} 
                placeholder="City (e.g., Manila)" 
                value={formData.city} 
                onChangeText={(text) => handleInputChange('city', text)}
              />
            </View>
            <View style={[styles.inputContainer, { flex: 1, marginLeft: 5 }]}>
              <Ionicons name="map" size={20} color="#6b7280" style={styles.icon} />
              <TextInput 
                style={styles.input} 
                placeholder="Province (e.g., Metro Manila)" 
                value={formData.province} 
                onChangeText={(text) => handleInputChange('province', text)}
              />
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Account Information</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="mail" size={20} color="#6b7280" style={styles.icon} />
            <TextInput 
              style={styles.input} 
              placeholder="Email (e.g., user@example.com)" 
              value={formData.email} 
              onChangeText={(text) => handleInputChange('email', text)}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
          </View>
          
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed" size={20} color="#6b7280" style={styles.icon} />
            <TextInput 
              style={styles.input} 
              placeholder="Password (min. 8 characters)" 
              value={formData.password} 
              onChangeText={(text) => handleInputChange('password', text)}
              secureTextEntry={!passwordVisible}
              autoComplete="new-password"
            />
            <TouchableOpacity onPress={() => setPasswordVisible(!passwordVisible)} style={styles.eyeIcon}>
              <Ionicons name={passwordVisible ? "eye-off" : "eye"} size={20} color="#6b7280" />
            </TouchableOpacity>
          </View>
        </View>
        
        {loading ? (
          <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 20 }} />
        ) : (
          <>
            <TouchableOpacity 
              style={styles.registerButton}
              onPress={register}
            >
              <Text style={styles.registerButtonText}>Register</Text>
            </TouchableOpacity>
            
            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>Already have an account? </Text>
              <TouchableOpacity onPress={() => router.push('/login')}>
                <Text style={styles.loginLink}>Login</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 20,
  },
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 30,
  },
  backButton: {
    position: 'absolute',
    top: 10,
    left: 20,
    zIndex: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 30,
    textAlign: 'center',
    color: '#1e40af',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 15,
    color: '#374151',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 15,
    backgroundColor: '#f9fafb',
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#374151',
  },
  pickerContainer: {
    marginBottom: 15,
  },
  label: {
    marginBottom: 5,
    fontSize: 14,
    color: '#4b5563',
    fontWeight: '500',
  },
  picker: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    backgroundColor: '#f9fafb',
    overflow: 'hidden',
  },
  dateInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#f9fafb',
  },
  dateText: {
    flex: 1,
    fontSize: 16,
    color: '#374151',
  },
  inputGroup: {
    marginBottom: 15,
  },
  row: {
    flexDirection: 'row',
    marginHorizontal: -5,
    marginBottom: 15,
  },
  eyeIcon: {
    marginLeft: 10,
  },
  registerButton: {
    backgroundColor: '#2563eb',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 20,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  registerButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
  },
  loginText: {
    color: '#6b7280',
  },
  loginLink: {
    color: '#2563eb',
    fontWeight: '600',
  },
});
