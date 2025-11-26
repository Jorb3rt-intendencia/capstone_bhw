import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Get an item from storage
 * @param {string} key - The key to get
 * @returns {Promise<any>} The stored value or null
 */
export const getItem = async (key) => {
  try {
    const value = await AsyncStorage.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.error(`Error getting item ${key} from storage:`, error);
    return null;
  }
};

/**
 * Set an item in storage
 * @param {string} key - The key to set
 * @param {any} value - The value to store
 * @returns {Promise<boolean>} True if successful, false otherwise
 */
export const setItem = async (key, value) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Error setting item ${key} in storage:`, error);
    return false;
  }
};

/**
 * Remove an item from storage
 * @param {string} key - The key to remove
 * @returns {Promise<boolean>} True if successful, false otherwise
 */
export const removeItem = async (key) => {
  try {
    await AsyncStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error(`Error removing item ${key} from storage:`, error);
    return false;
  }
};

/**
 * Clear all items from storage
 * @returns {Promise<boolean>} True if successful, false otherwise
 */
export const clear = async () => {
  try {
    await AsyncStorage.clear();
    return true;
  } catch (error) {
    console.error('Error clearing storage:', error);
    return false;
  }
};
