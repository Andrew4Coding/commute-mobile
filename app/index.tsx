import * as Location from "expo-location";
import { MapPin, Search, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import MapViewDirections from 'react-native-maps-directions';
import { showError } from '../helper/helperFunction';

const GOOGLE_MAPS_APIKEY = 'AIzaSyATnzAzFuHbRGR0OKye9SaW40q8v5gJQjg';

const { width, height } = Dimensions.get('window');
const ASPECT_RATIO = width / height;
const LATITUDE_DELTA = 0.04;
const LONGITUDE_DELTA = LATITUDE_DELTA * ASPECT_RATIO;

interface LocationCoords {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
}

interface RouteData {
    distance: number;
    duration: number;
}

export default function MapsPage() {
    const [location, setLocation] = useState<LocationCoords | null>(null);
    const [destination, setDestination] = useState<LocationCoords | null>(null);
    const [destinationInput, setDestinationInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [routeData, setRouteData] = useState<RouteData | null>(null);
    const [heading, setHeading] = useState(0);
    const [isSheetVisible, setIsSheetVisible] = useState(true);
    
    const mapRef = useRef<MapView>(null);
    const markerRef = useRef<any>(null);
    const sheetAnimation = useRef(new Animated.Value(0)).current;
    const { width, height } = Dimensions.get('window');
    const SHEET_HEIGHT = height * 0.4;

    useEffect(() => {
        getLiveLocation();
        // Initialize sheet animation
        if (isSheetVisible) {
            showSheet();
        }
    }, []);

    // Animation functions for bottom sheet
    const showSheet = () => {
        setIsSheetVisible(true);
        Animated.spring(sheetAnimation, {
            toValue: 1,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
        }).start();
    };

    const hideSheet = () => {
        Animated.spring(sheetAnimation, {
            toValue: 0,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
        }).start(() => {
            setIsSheetVisible(false);
        });
    };

    const toggleSheet = () => {
        if (isSheetVisible) {
            hideSheet();
        } else {
            showSheet();
        }
    };

    // Live location tracking interval similar to reference code
    useEffect(() => {
        const interval = setInterval(() => {
            getLiveLocation();
        }, 6000);
        return () => clearInterval(interval);
    }, []);

    const getLiveLocation = async () => {
        try {
            // Request location permissions
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                setErrorMsg('Permission to access location was denied');
                showError('Location permission is required to show your current location on the map.');
                return;
            }

            // Get current location with heading
            let currentLocation = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.High,
            });

            const { latitude, longitude } = currentLocation.coords;
            const currentHeading = currentLocation.coords.heading || 0;

            const locationData: LocationCoords = {
                latitude,
                longitude,
                latitudeDelta: LATITUDE_DELTA,
                longitudeDelta: LONGITUDE_DELTA,
            };

            setLocation(locationData);
            setHeading(currentHeading);

            // Animate to new position if supported (similar to reference code)
            animate(latitude, longitude);

            // Animate map to current location on first load
            if (mapRef.current && !location) {
                mapRef.current.animateToRegion({
                    latitude,
                    longitude,
                    latitudeDelta: LATITUDE_DELTA,
                    longitudeDelta: LONGITUDE_DELTA,
                });
            }
        } catch (error) {
            setErrorMsg('Error getting location');
            showError('Unable to get your current location. Please try again.');
            console.error(error);
        }
    };

    const animate = (latitude: number, longitude: number) => {
        if (Platform.OS === 'android') {
            if (markerRef.current) {
                markerRef.current.animateMarkerToCoordinate({ latitude, longitude }, 7000);
            }
        }
    };

    const onCenter = () => {
        if (mapRef.current && location) {
            mapRef.current.animateToRegion({
                latitude: location.latitude,
                longitude: location.longitude,
                latitudeDelta: LATITUDE_DELTA,
                longitudeDelta: LONGITUDE_DELTA
            });
        }
    };

    // Enhanced search function with validation like reference code
    const handleSearch = async () => {
        if (!destinationInput.trim()) {
            showError('Please enter a destination.');
            return;
        }

        setIsLoading(true);

        try {
            // Using Google Geocoding API to find coordinates
            const response = await fetch(
                `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(destinationInput)}&key=${GOOGLE_MAPS_APIKEY}`
            );
            const result = await response.json();

            console.log('Geocoding response:', result);

            if (result.status === 'OK' && result.results.length > 0) {
                const { lat, lng } = result.results[0].geometry.location;
                const newDestination: LocationCoords = {
                    latitude: lat,
                    longitude: lng,
                    latitudeDelta: LATITUDE_DELTA,
                    longitudeDelta: LONGITUDE_DELTA,
                };
                setDestination(newDestination);

                // Fit map to show both current location and destination
                if (mapRef.current && location) {
                    mapRef.current.fitToCoordinates([
                        { latitude: location.latitude, longitude: location.longitude },
                        { latitude: lat, longitude: lng }
                    ], {
                        edgePadding: { top: 100, right: 100, bottom: 100, left: 100 },
                        animated: true,
                    });
                }
            } else {
                showError('Could not find the entered destination. Please try a different address.');
            }
        } catch (error) {
            showError('An error occurred while searching for the location.');
            console.error('Search error:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const clearRoute = () => {
        setDestination(null);
        setDestinationInput('');
        setRouteData(null);
    };

    const checkValid = () => {
        if (!destination) {
            showError('Please enter your destination location');
            return false;
        }
        return true;
    };

    const onDone = () => {
        const isValid = checkValid();
        if (isValid && destination) {
            console.log('Route set successfully:', {
                destinationCords: {
                    latitude: destination.latitude,
                    longitude: destination.longitude,
                }
            });
            Alert.alert('Route Set', 'Your route has been calculated successfully!');
        }
    };

    // Function to get route time and distance (like reference code)
    const fetchTime = (distance: number, duration: number) => {
        setRouteData({
            distance,
            duration
        });
    };

    return (
        <KeyboardAvoidingView 
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
            {/* Distance and time display like reference code */}
            {routeData && routeData.distance !== 0 && routeData.duration !== 0 && (
                <View style={styles.routeInfoBar}>
                    <Text style={styles.routeInfoText}>Time left: {routeData.duration.toFixed(0)} min</Text>
                    <Text style={styles.routeInfoText}>Distance left: {routeData.distance.toFixed(0)} km</Text>
                </View>
            )}

            {/* Loading Indicator */}
            {isLoading && (
                <View style={styles.loadingOverlay}>
                    <ActivityIndicator size="large" color="#1e40af" />
                    <Text style={styles.loadingText}>Searching for location...</Text>
                </View>
            )}

            <View style={{ flex: 1 }}>
                <MapView
                    ref={mapRef}
                    provider={PROVIDER_GOOGLE}
                    style={StyleSheet.absoluteFill}
                    initialRegion={location ? {
                        ...location,
                        latitudeDelta: LATITUDE_DELTA,
                        longitudeDelta: LONGITUDE_DELTA,
                    } : undefined}
                    showsUserLocation={false}
                    showsMyLocationButton={false}
                    followsUserLocation={false}
                >
                    {/* Current Location Marker with custom styling like reference */}
                    {location && (
                        <Marker
                            ref={markerRef}
                            coordinate={{
                                latitude: location.latitude,
                                longitude: location.longitude,
                            }}
                            title="Your Location"
                            description="You are here"
                        >
                            <View style={styles.currentLocationMarker}>
                                <View style={[styles.markerDirection, { transform: [{ rotate: `${heading}deg` }] }]}>
                                    <View style={styles.markerArrow} />
                                </View>
                            </View>
                        </Marker>
                    )}

                    {/* Destination Marker like reference code */}
                    {destination && Object.keys(destination).length > 0 && (
                        <Marker
                            coordinate={destination}
                            title={destinationInput}
                            description="Destination"
                            pinColor="red"
                        />
                    )}

                    {/* Route Directions like reference code */}
                    {location && destination && Object.keys(destination).length > 0 && (
                        <MapViewDirections
                            origin={location}
                            destination={destination}
                            apikey={GOOGLE_MAPS_APIKEY}
                            strokeWidth={6}
                            strokeColor="red"
                            optimizeWaypoints={true}
                            onStart={(params) => {
                                console.log(`Started routing between "${params.origin}" and "${params.destination}"`);
                            }}
                            onReady={result => {
                                console.log(`Distance: ${result.distance} km`)
                                console.log(`Duration: ${result.duration} min.`)
                                fetchTime(result.distance, result.duration);
                                if (mapRef.current) {
                                    mapRef.current.fitToCoordinates(result.coordinates, {
                                        edgePadding: {
                                            top: 120,
                                            bottom: 300,
                                            left: 30,
                                            right: 30,
                                        },
                                    });
                                }
                            }}
                            onError={(errorMessage) => {
                                console.log('Route Error:', errorMessage);
                                showError('Could not find a route to the destination.');
                            }}
                        />
                    )}
                </MapView>

                {/* Center Location Button */}
                <TouchableOpacity
                    onPress={onCenter}
                    className="absolute right-4 bottom-32 bg-blue-700 text-white rounded-full w-20 aspect-square flex items-center justify-center shadow-xl"
                >
                    <MapPin color={'white'}/>
                </TouchableOpacity>

                {/* Toggle Sheet Button */}
                {!isSheetVisible && (
                    <TouchableOpacity
                        onPress={toggleSheet}
                        className="absolute bottom-4 right-4 bg-blue-700 text-white rounded-full w-20 aspect-square flex items-center justify-center shadow-xl"
                    >
                        <Search color={'white'} size={24} />
                    </TouchableOpacity>
                )}
            </View>

            {/* Bottom Sheet with Animation */}
            {isSheetVisible && (
                <Animated.View 
                    style={[
                        styles.bottomSheet,
                        {
                            height: SHEET_HEIGHT,
                            transform: [
                                {
                                    translateY: sheetAnimation.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [SHEET_HEIGHT, 0],
                                    }),
                                },
                            ],
                        },
                    ]}
                >
                    {/* Sheet Header with drag indicator and close button */}
                    <View style={styles.sheetHeader}>
                        <TouchableOpacity 
                            style={styles.dragIndicatorContainer}
                            onPress={toggleSheet}
                        >
                            <View style={styles.dragIndicator} />
                        </TouchableOpacity>
                        <TouchableOpacity 
                            style={styles.closeButton}
                            onPress={hideSheet}
                        >
                            <X color={'#666'} size={20} />
                        </TouchableOpacity>
                    </View>

                    {/* Sheet Content */}
                    <KeyboardAvoidingView 
                        style={styles.sheetContent}
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
                    >
                        <ScrollView 
                            style={styles.scrollContent}
                            contentContainerStyle={styles.scrollContentContainer}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                        >
                            <Text style={styles.cardTitle}>Where are you going..?</Text>
                            <View style={styles.searchInputContainer}>
                                <TextInput
                                    style={styles.inputStyle}
                                    placeholder="Enter destination location"
                                    value={destinationInput}
                                    onChangeText={setDestinationInput}
                                    onSubmitEditing={handleSearch}
                                    returnKeyType="search"
                                    blurOnSubmit={false}
                                />
                            </View>
                            
                            <View style={styles.routeActions}>
                                <TouchableOpacity onPress={handleSearch} className="flex flex-row w-full items-center justify-center bg-blue-700 p-4 rounded-lg gap-2">
                                    <Search color={'white'} />
                                    <Text className="text-white">Search Location</Text>
                                </TouchableOpacity>
                                
                                {destination && (
                                    <>
                                        <TouchableOpacity style={styles.doneButton} onPress={onDone}>
                                            <Text style={styles.doneButtonText}>Done</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.clearButton} onPress={clearRoute}>
                                            <Text style={styles.clearButtonText}>Clear Route</Text>
                                        </TouchableOpacity>
                                    </>
                                )}
                            </View>
                        </ScrollView>
                    </KeyboardAvoidingView>
                </Animated.View>
            )}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
    },
    loadingText: {
        marginTop: 10,
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },
    routeInfoBar: {
        position: 'absolute',
        top: 60,
        left: 20,
        right: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        zIndex: 100,
    },
    routeInfoText: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
        marginVertical: 2,
    },
    currentLocationMarker: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#1e40af',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: 'white',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 5,
    },
    markerDirection: {
        width: 30,
        height: 30,
        justifyContent: 'center',
        alignItems: 'center',
    },
    markerArrow: {
        width: 0,
        height: 0,
        backgroundColor: 'transparent',
        borderStyle: 'solid',
        borderLeftWidth: 8,
        borderRightWidth: 8,
        borderBottomWidth: 15,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderBottomColor: 'white',
    },
    centerButton: {
        position: 'absolute',
        bottom: 140, // Moved higher to avoid keyboard area
        right: 20,
        backgroundColor: 'white',
        borderRadius: 25,
        width: 50,
        height: 50,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 5,
    },
    centerButtonText: {
        fontSize: 20,
    },
    // Bottom Sheet Styles
    toggleSheetButton: {
        position: 'absolute',
        bottom: 120,
        left: 20,
        backgroundColor: '#1e40af',
        borderRadius: 25,
        width: 50,
        height: 50,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 5,
    },
    bottomSheet: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: 'white',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 10,
    },
    sheetHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 8,
    },
    dragIndicatorContainer: {
        flex: 1,
        alignItems: 'center',
    },
    dragIndicator: {
        width: 40,
        height: 4,
        backgroundColor: '#ccc',
        borderRadius: 2,
    },
    closeButton: {
        padding: 8,
        borderRadius: 20,
        backgroundColor: '#f5f5f5',
    },
    sheetContent: {
        flex: 1,
    },
    scrollContent: {
        flex: 1,
    },
    scrollContentContainer: {
        padding: 20,
        paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    },
    bottomCard: {
        backgroundColor: 'white',
        width: '100%',
        maxHeight: '40%',
        borderTopEndRadius: 24,
        borderTopStartRadius: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 10,
    },
    bottomCardContent: {
        padding: 30,
        paddingBottom: Platform.OS === 'ios' ? 50 : 30,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#333',
        marginBottom: 16,
    },
    searchInputContainer: {
        marginBottom: 16,
    },
    inputStyle: {
        backgroundColor: 'white',
        borderRadius: 4,
        borderWidth: 1,
        borderColor: '#ddd',
        alignItems: 'center',
        height: 48,
        paddingHorizontal: 16,
        fontSize: 16,
    },
    routeActions: {
        gap: 12,
    },
    searchButton: {
        backgroundColor: '#1e40af',
        paddingVertical: 14,
        borderRadius: 8,
        alignItems: 'center',
    },
    searchButtonText: {
        color: 'white',
        fontWeight: '700',
        fontSize: 16,
    },
    doneButton: {
        backgroundColor: '#10b981',
        paddingVertical: 14,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 8,
    },
    doneButtonText: {
        color: 'white',
        fontWeight: '700',
        fontSize: 16,
    },
    clearButton: {
        backgroundColor: '#ef4444',
        paddingVertical: 14,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 8,
    },
    clearButtonText: {
        color: 'white',
        fontWeight: '700',
        fontSize: 16,
    },
});
