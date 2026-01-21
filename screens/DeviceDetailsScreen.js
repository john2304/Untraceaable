import React, { useEffect, useState, useLayoutEffect } from 'react';
import { View, Text, StyleSheet, Alert, TouchableOpacity, ScrollView } from 'react-native';
import * as SMS from 'expo-sms';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../hooks/ThemeContext';
import { decryptPayload } from '../utils/encryption';
import { doc, deleteDoc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import axios from 'axios';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
dayjs.extend(relativeTime);

export default function DeviceDetailsScreen({ route }) {
  const { device } = route.params;
  const navigation = useNavigation();
  const { theme } = useTheme();
  const [address, setAddress] = useState(null);

  useEffect(() => {
    const fetchAddress = async () => {
      try {
        const { lat, lng } = device.lastKnownLocation || {};
        if (!lat || !lng) return;

        const res = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        setAddress(res.data.display_name);
      } catch (err) {
        console.error("Address lookup failed:", err);
      }
    };

    fetchAddress();
  }, []);

  const getStatus = (lastSeen) => {
    if (!lastSeen?.seconds) return "Disconnected";
    const diff = Date.now() - lastSeen.seconds * 1000;
    return diff < 5 * 60 * 1000 ? "Connected" : "Disconnected";
  };

  const deleteDevice = () => {
    Alert.alert('Delete Device', 'Are you sure you want to delete this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'devices', device.id));
            Alert.alert('Success', 'Device deleted.');
            navigation.goBack();
          } catch (err) {
            console.error('Failed to delete device:', err);
            Alert.alert('Error', 'Failed to delete device.');
          }
        },
      },
    ]);
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerStyle: { backgroundColor: theme.border },
      headerTitle: '',
    });
  }, [navigation, theme]);

  const renderDecrypted = () => {
    try {
      const decrypted = decryptPayload(device.encryptedData, device.aesKey || device.aeskey);
      if (typeof decrypted !== 'string' || decrypted.trim().length < 5 || !decrypted.includes('{')) {
        throw new Error("Invalid decrypted data");
      }

      const parsed = JSON.parse(decrypted);

      return (
        <View style={{ marginBottom: 15 }}>
          <Text style={[styles.value, { color: theme.text }]}>
            🗺️ Coordinates: {parsed.lat}, {parsed.lng}
          </Text>
          <Text style={[styles.value, { color: theme.text }]}>
            🔋 Battery: {parsed.battery}
          </Text>
          <Text style={[styles.value, { color: theme.text }]}>
            🕒 Timestamp: {parsed.ts ? dayjs(parsed.ts).fromNow() : "Unknown"}
          </Text>
        </View>
      );
    } catch (err) {
      console.error("Decryption error:", err);
      return <Text style={[styles.value, { color: theme.text }]}>❌ Decryption failed</Text>;
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      <Text style={[styles.heading, { color: theme.text }]}>Device Info</Text>

      <Text style={[styles.label, { color: theme.text }]}>Decrypted Data:</Text>
      {renderDecrypted()}

      <View style={[styles.infoBox, { borderLeftColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Name:</Text>
        <Text style={[styles.value, { color: theme.text }]}>{device.name}</Text>
      </View>

      <View style={[styles.infoBox, { borderLeftColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Status:</Text>
        <Text style={[styles.value, { color: theme.text }]}>{getStatus(device.lastSeen)}</Text>
      </View>

      <View style={[styles.infoBox, { borderLeftColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Battery:</Text>
        <Text style={[styles.value, { color: theme.text }]}>{device.battery}</Text>
      </View>

      <View style={[styles.infoBox, { borderLeftColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Last Known Location:</Text>
        <Text style={[styles.value, { color: theme.text }]}>
          {address
            ? address
            : device.lastKnownLocation
              ? `(${device.lastKnownLocation.lat}, ${device.lastKnownLocation.lng})`
              : "Location unknown"}
        </Text>
      </View>

      <View style={[styles.infoBox, { borderLeftColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Last Seen:</Text>
        <Text style={[styles.value, { color: theme.text }]}>
          {device.lastSeen?.seconds ? dayjs(device.lastSeen.seconds * 1000).fromNow() : "Never"}
        </Text>
      </View>

      
      <TouchableOpacity
        onPress={async () => {
          try {
            const user = auth.currentUser;
            const userId = user?.uid;
        
            if (!userId) {
              Alert.alert("Error", "Not logged in.");
              return;
            }
        
            const userRef = doc(db, "users", userId);
            const userSnap = await getDoc(userRef);
            const panicContact = userSnap.data()?.panicContact;
            const email = user.email;
        
            if (!panicContact) {
              Alert.alert("Missing Contact", "Set a panic contact in Settings.");
              return;
            }
        
            const { lat, lng } = device.lastKnownLocation || {};
            let locationString = `(${lat}, ${lng})`;
        
            try {
              const res = await axios.get(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
              );
              if (res.data?.display_name) {
                locationString = res.data.display_name;
              }
            } catch (geoErr) {
              console.warn("Reverse geocoding failed:", geoErr);
            }
        
            const status = device.lastSeen?.seconds ? "Connected" : "Disconnected";
        
            const message = `
        🚨 UNTRACEABLE PANIC ALERT 🚨
        
        🔹 Device: ${device.name}
        🔋 Battery: ${device.battery}
        📶 Status: ${status}
        📍 Location: ${locationString}
        🕒 Time: ${new Date().toLocaleString()}
        📧 User: ${email}
        `.trim();
        
            const isAvailable = await SMS.isAvailableAsync();
            if (isAvailable) {
              await SMS.sendSMSAsync([panicContact], message);
            } else {
              Alert.alert("Error", "SMS is not available on this device.");
            }
          } catch (err) {
            console.error("SMS Error:", err);
            Alert.alert("Error", "Failed to send panic message.");
          }
        }}
        style={{ backgroundColor: '#ff3b30', padding: 15, borderRadius: 10, marginTop: 15 }}
      >
        <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>🚨 PANIC BUTTON</Text>
      </TouchableOpacity>


      <TouchableOpacity
        onPress={deleteDevice}
        style={{ backgroundColor: 'red', padding: 15, borderRadius: 10, marginTop: 30 }}
      >
        <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>Delete Device</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 30 },
  infoBox: { borderRadius: 10, padding: 15, marginBottom: 15, borderLeftWidth: 6 },
  label: { fontSize: 16, fontWeight: '600' },
  value: { fontSize: 18, marginTop: 5 },
});
