import { Stack, useRouter, useSegments, useFocusEffect } from 'expo-router';
import { useCallback, useState, useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [isReady, setIsReady] = useState(false);
  const [initialRoute, setInitialRoute] = useState(null);

  // Check authentication status once on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        console.log('Initial auth check - token:', token ? 'found' : 'not found');
        // Set initial route based on token existence
        setInitialRoute(token ? '/(tabs)' : '/login');
      } catch (error) {
        console.error('Initial auth check error:', error);
        setInitialRoute('/login');
      } finally {
        setIsReady(true);
      }
    };

    checkAuth();
  }, []);

  // Handle auth state changes after initial load
  useFocusEffect(
    useCallback(() => {
      const handleAuthChange = async () => {
        try {
          const token = await AsyncStorage.getItem('token');
          const currentRoute = segments[0];
          console.log('Auth state changed - token:', token ? 'found' : 'not found', 'route:', currentRoute);
          
          // Don't redirect if we're on auth screens (login/register)
          if (currentRoute === 'login' || currentRoute === 'register') {
            return;
          }
          
          // Only redirect to login if there's no token and not on an auth screen
          if (!token) {
            console.log('No token found, redirecting to login');
            router.replace('/login');
          } else if (token && (currentRoute === 'login' || currentRoute === 'register')) {
            // If user is authenticated but on auth screens, redirect to home
            console.log('Token found, redirecting to home');
            router.replace('/(tabs)');
          }
        } catch (error) {
          console.error('Auth state change error:', error);
        }
      };

      handleAuthChange();
    }, [segments, router])
  );

  // Don't render anything until we know the initial route
  if (!isReady || !initialRoute) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: '#008081',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen 
        name="index" 
        redirect={initialRoute !== '/(tabs)'} 
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="login" 
        options={{ 
          title: 'Login',
          headerShown: true,
          headerBackVisible: false
        }} 
      />
      <Stack.Screen 
        name="register" 
        options={{ 
          title: 'Register',
          headerShown: true
        }} 
      />
      <Stack.Screen 
        name="(tabs)" 
        options={{ 
          headerShown: false,
          headerBackVisible: false
        }} 
      />
      <Stack.Screen 
        name="family-planning"
        options={{
          title: 'Family Planning Form',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="immunization"
        options={{
          title: 'Immunization Form',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="health-assessment"
        options={{
          title: 'Health Assessment Form',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="medical-records"
        options={{
          title: 'Medical Records',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="family-planning-list"
        options={{
          title: 'Family Planning List',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="immunization-list"
        options={{
          title: 'Immunization List',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="health-assessment-list"
        options={{
          title: 'Health Assessment List',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="family-planning/view"
        options={{
          title: 'Family Planning Details',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="health-assessment-view"
        options={{
          title: 'Health Assessment Details',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="immunization-view"
        options={{
          title: 'Immunization Details',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="family-planning/edit-fp"
        options={{
          title: 'Family Planning Update',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="immunization-update"
        options={{
          title: 'Immunization Update',
          headerShown: true
        }}
      />
      <Stack.Screen 
        name="health-assessment-update"
        options={{
          title: 'Health Assessment Update',
          headerShown: true
        }}
      />
    </Stack>
  );
}
