import React, { useState, useEffect, useLayoutEffect } from 'react';
import { View, Switch, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { app, auth } from '../firebase';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../hooks/ThemeContext';

const db = getFirestore(app);

export default function SettingsScreen() {
  const [shareLocation, setShareLocation] = useState(true);
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const navigation = useNavigation();
  const { theme, isDark, setIsDark } = useTheme();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerStyle: { backgroundColor: theme.border },
      headerTitle: '',
    });
  }, [navigation, theme]);

  
  const [panicContact, setPanicContact] = useState('');

  useEffect(() => {
    const fetchSettings = async () => {
      const userId = auth.currentUser?.uid;
      if (!userId) return;

      try {
        const docRef = doc(db, 'users', userId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          const privacy = data.privacy || {};
          setShareLocation(privacy.shareLocation ?? true);
          setTrackingEnabled(data.trackingEnabled ?? true);
          setPanicContact(data.panicContact ?? '');
        }
      } catch (err) {
        console.error('Error fetching settings:', err);
      }
    };

    fetchSettings();
  }, []);

      const userId = auth.currentUser?.uid;
      if (!userId) return;

      try {
        const docRef = doc(db, 'users', userId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          const privacy = data.privacy || {};
          setShareLocation(privacy.shareLocation ?? true);
          setTrackingEnabled(data.trackingEnabled ?? true);
        }
      } catch (err) {
        console.error('Error fetching settings:', err);
      }
    };

    fetchSettings();
  }, []);

  const persistSetting = async (updates) => {
    const userId = auth.currentUser?.uid;
    if (!userId) return;

    try {
      const userRef = doc(db, 'users', userId);
      await setDoc(userRef, updates, { merge: true });
      console.log('Saved:', updates);
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: theme.background }]}>
      <Text style={[styles.title, { color: theme.text }]}>Privacy Settings</Text>

      <View style={[styles.settingRow, { borderColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Share Location</Text>
        <Switch
          value={shareLocation}
          onValueChange={(val) => {
            setShareLocation(val);
            persistSetting({ privacy: { shareLocation: val } });
          }}
          trackColor={{ false: '#ccc', true: theme.switchTrack }}
          thumbColor={shareLocation ? theme.switchThumb : '#f4f3f4'}
        />
      </View>

      <View style={[styles.settingRow, { borderColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Tracking Enabled</Text>
        <Switch
          value={trackingEnabled}
          onValueChange={(val) => {
            setTrackingEnabled(val);
            persistSetting({ trackingEnabled: val });
          }}
          trackColor={{ false: '#ccc', true: theme.switchTrack }}
          thumbColor={trackingEnabled ? theme.switchThumb : '#f4f3f4'}
        />
      </View>

      <View style={[styles.settingRow, { borderColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Dark Mode</Text>
        <Switch
          value={isDark}
          onValueChange={setIsDark}
          trackColor={{ false: '#ccc', true: theme.switchTrack }}
          thumbColor={isDark ? theme.switchThumb : '#f4f3f4'}
        />
      </View>
    
      <View style={[styles.settingRow, { flexDirection: 'column', alignItems: 'flex-start', borderColor: theme.border, backgroundColor: theme.card }]}>
        <Text style={[styles.label, { color: theme.text }]}>Panic Contact Number</Text>
        <TextInput
          value={panicContact}
          onChangeText={setPanicContact}
          placeholder="e.g. +447123456789"
          placeholderTextColor="#888"
          keyboardType="phone-pad"
          style={{
            width: '100%',
            borderColor: theme.border,
            borderWidth: 1,
            padding: 10,
            borderRadius: 8,
            color: theme.text,
            marginTop: 10,
          }}
        />
        <TouchableOpacity
          style={{ marginTop: 10, padding: 10, backgroundColor: theme.accent, borderRadius: 8 }}
          onPress={() => persistSetting({ panicContact })}
        >
          <Text style={{ color: '#fff', fontWeight: 'bold' }}>Save Panic Contact</Text>
        </TouchableOpacity>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
    textAlign: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginBottom: 15,
    borderWidth: 1,
  },
  label: {
    fontSize: 18,
  },
});
