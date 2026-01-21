import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  FlatList,
  TouchableOpacity,
  Text,
  Image,
  Modal,
  TextInput,
  TouchableWithoutFeedback,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../hooks/ThemeContext';
import { getFirestore, collection, query, where, onSnapshot, doc, setDoc } from 'firebase/firestore';
import app from '../firebase';
import uuid from 'react-native-uuid';
import { encryptPayload } from '../utils/encryption';

const db = getFirestore(app);

export default function HomeScreen({ navigation }) {
  const [devices, setDevices] = useState([]);
  const [region, setRegion] = useState(null);
  const { theme } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEphemeralId, setNewEphemeralId] = useState('');

  const generateAESKey = () => {
    const chars = '0123456789ABCDEF';
    return Array.from({ length: 32 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  };

  const getStatus = (lastSeen) => {
    if (!lastSeen?.seconds) return "Disconnected";
    const diff = Date.now() - lastSeen.seconds * 1000;
    return diff < 5 * 60 * 1000 ? "Connected" : "Disconnected";
  };

  const formatRelativeTime = (timestamp) => {
    if (!timestamp?.seconds) return "Never";
    const diff = Date.now() - timestamp.seconds * 1000;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "Just now";
    if (minutes === 1) return "1 minute ago";
    return `${minutes} minutes ago`;
  };

  const getBatteryIcon = (batteryStr) => {
    const pct = parseInt(batteryStr);
    if (isNaN(pct)) return "🔋";
    if (pct >= 80) return "🟢";
    if (pct >= 40) return "🟡";
    return "🔴";
  };

  const addDevice = async () => {
    const aesKey = generateAESKey();
    const uid = auth.currentUser?.uid;

    if (!uid || !newName || !newEphemeralId) {
      Alert.alert("Missing info", "Please fill in all fields");
      return;
    }

    const lat = region?.latitude + 0.0005 || 0;
    const lng = region?.longitude + 0.0005 || 0;

    const encryptedData = encryptPayload(
      JSON.stringify({ lat, lng, battery: '100%', ts: new Date().toISOString() }),
      aesKey
    );

    const newDevice = {
      name: newName,
      ownerUid: uid,
      battery: '100%',
      ephemeralId: newEphemeralId,
      aesKey,
      encryptedData,
      lastSeen: new Date(),
      lastKnownLocation: { lat, lng }
    };

    try {
      await setDoc(doc(collection(db, 'devices'), uuid.v4()), newDevice);
      setModalVisible(false);
      setNewName('');
      setNewEphemeralId('');
      Alert.alert("Success", "Device added!");
    } catch (err) {
      console.error("Error adding device:", err);
      Alert.alert("Error", "Failed to add device.");
    }
  };

  useEffect(() => {
    const waitForUser = () =>
      new Promise((resolve) => {
        const unsubscribe = auth.onAuthStateChanged((user) => {
          if (user) {
            unsubscribe();
            resolve(user);
          }
        });
      });

    const listenToDevices = async () => {
      try {
        const user = auth.currentUser || (await waitForUser());
        if (!user?.uid) return;

        const q = query(collection(db, 'devices'), where('ownerUid', '==', user.uid));
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
          const userDevices = [];
          querySnapshot.forEach((doc) => userDevices.push({ id: doc.id, ...doc.data() }));
          console.log(" Firestore update received:", userDevices);
          setDevices(userDevices);
        });

        return () => unsubscribe();
      } catch (error) {
        console.error("Real-time Firestore listener failed:", error);
      }
    };

    listenToDevices();
  }, []);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location access is required for tracking.');
        return;
      }

      let loc = await Location.getCurrentPositionAsync({});
      setRegion({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    })();
  }, []);

  const handleLogout = () => {
    signOut(auth)
      .then(() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] }))
      .catch((error) => console.error("Logout error:", error));
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerStyle: { backgroundColor: theme.border },
      headerRight: () => (
        <TouchableOpacity style={{ marginRight: 15 }} onPress={() => navigation.navigate('Settings')}>
          <Ionicons name="settings-outline" size={24} color={theme.text} />
        </TouchableOpacity>
      ),
      headerLeft: () => (
        <TouchableOpacity
          style={{
            marginLeft: 15,
            borderWidth: 1.5,
            borderColor: '#007AFF',
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 5,
          }}
          onPress={handleLogout}
        >
          <Text style={{ color: '#007AFF', fontWeight: 'bold' }}>Logout</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, theme]);

  const renderDevice = ({ item }) => (
  <TouchableOpacity
    style={[styles.deviceItem, { backgroundColor: theme.card }]}
    onPress={() => navigation.navigate('DeviceDetails', { device: item })}
  >
    <Text style={[styles.deviceText, { color: theme.text }]}>
      {`${item.name} - ${getStatus(item.lastSeen)}`}
    </Text>
  </TouchableOpacity>
);


  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {region && (
        <MapView style={styles.map} initialRegion={region} showsUserLocation={true}>
          {devices.map(device => {
            if (!device.lastKnownLocation) return null;
            return (
              <Marker
                key={device.id}
                coordinate={{
                  latitude: device.lastKnownLocation.lat,
                  longitude: device.lastKnownLocation.lng
                }}
                title={`${getBatteryIcon(device.battery)} ${device.battery} - ${device.name}`}
                description={`Status: ${getStatus(device.lastSeen)}\nLast seen: ${formatRelativeTime(device.lastSeen)}`}
                pinColor="red"
              />
            );
          })}
        </MapView>
      )}
      <FlatList
        style={styles.deviceList}
        data={devices}
        keyExtractor={(item) => item.id}
        renderItem={renderDevice}
      />
      <TouchableOpacity
        onPress={() => setModalVisible(true)}
        style={{ backgroundColor: theme.accent, padding: 15, margin: 15, borderRadius: 10 }}
      >
        <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>+ Add New Device</Text>
      </TouchableOpacity>
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <TouchableWithoutFeedback>
              <View style={{ backgroundColor: theme.card, padding: 20, borderRadius: 10, width: '80%' }}>
                <Text style={{ fontSize: 18, marginBottom: 10, color: theme.text }}>Add New Device</Text>
                <TextInput
                  placeholder="Device Name"
                  placeholderTextColor="#999"
                  value={newName}
                  onChangeText={setNewName}
                  style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 8, padding: 10, marginBottom: 10, color: theme.text }}
                />
                <TextInput
                  placeholder="Ephemeral ID"
                  placeholderTextColor="#999"
                  value={newEphemeralId}
                  onChangeText={setNewEphemeralId}
                  style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 8, padding: 10, marginBottom: 20, color: theme.text }}
                />
                <TouchableOpacity style={{ backgroundColor: theme.accent, padding: 12, borderRadius: 8 }} onPress={addDevice}>
                  <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>Add Device</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 3 },
  deviceList: { flex: 2, padding: 10 },
  deviceItem: { padding: 15, marginVertical: 5, borderRadius: 10 },
  deviceText: { fontSize: 16 },
});
