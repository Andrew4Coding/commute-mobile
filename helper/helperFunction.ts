import { Alert } from 'react-native';

export const showError = (message: string) => {
    Alert.alert('Error', message);
};

export const showSuccess = (message: string) => {
    Alert.alert('Success', message);
};

export const locationPermission = async () => {
    // This function is handled by expo-location
    // Returns true if permission is granted
    return true;
};

export const getCurrentLocation = async () => {
    // This function is handled in the main component
    // Returns location data
    return {
        latitude: 0,
        longitude: 0,
        heading: 0
    };
};
