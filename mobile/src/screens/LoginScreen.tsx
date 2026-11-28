import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { mobileApi } from '../services/api';

type Step = 'email' | 'password' | 'not-found' | 'register';

export const LoginScreen: React.FC = () => {
  const { login, register } = useAuth();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleContinue = async () => {
    if (!email.trim()) return;
    setError('');
    setLoading(true);
    try {
      const { exists } = await mobileApi.checkEmail(email.trim());
      setStep(exists ? 'password' : 'not-found');
    } catch (e: any) {
      setError(e.message || 'Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!password) return;
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (e: any) {
      setError(e.message || 'Invalid password.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!firstName.trim() || !lastName.trim() || password.length < 6) {
      setError('Enter first name, last name, and password (min 6 characters).');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await register({
        email: email.trim(),
        password,
        name: `${firstName.trim()} ${lastName.trim()}`,
        birthYear: birthYear ? parseInt(birthYear, 10) : undefined
      });
    } catch (e: any) {
      setError(e.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>R</Text>
          </View>
          <Text style={styles.title}>Rooting</Text>
          <Text style={styles.subtitle}>Connect with your roots</Text>
        </View>

        <View style={styles.card}>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {step === 'email' && (
            <View style={styles.section}>
              <Text style={styles.heading}>Sign in or join</Text>
              <Text style={styles.caption}>Enter your email to get started</Text>
              <TextInput
                style={styles.input}
                placeholder="Email address"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
              <TouchableOpacity
                style={[styles.btn, (!email.trim() || loading) && styles.btnDisabled]}
                disabled={!email.trim() || loading}
                onPress={handleContinue}
              >
                <Text style={styles.btnText}>{loading ? 'Checking...' : 'Continue'}</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 'password' && (
            <View style={styles.section}>
              <Text style={styles.heading}>Welcome back</Text>
              <Text style={styles.caption}>{email}</Text>
              <TextInput
                style={styles.input}
                placeholder="Password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                style={[styles.btn, (!password || loading) && styles.btnDisabled]}
                disabled={!password || loading}
                onPress={handleLogin}
              >
                <Text style={styles.btnText}>{loading ? 'Signing in...' : 'Log In'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setStep('email'); setPassword(''); setError(''); }}>
                <Text style={styles.link}>← Use a different email</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 'not-found' && (
            <View style={styles.section}>
              <Text style={styles.heading}>No account found</Text>
              <Text style={styles.caption}>We couldn't find an account for {email}</Text>
              <TouchableOpacity style={styles.btn} onPress={() => { setStep('register'); setError(''); }}>
                <Text style={styles.btnText}>Create your profile</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setStep('email'); setError(''); }}>
                <Text style={styles.link}>← Try a different email</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 'register' && (
            <View style={styles.section}>
              <Text style={styles.heading}>Create your profile</Text>
              <Text style={styles.caption}>Just the basics to get started</Text>
              <TextInput style={styles.input} placeholder="First name *" value={firstName} onChangeText={setFirstName} />
              <TextInput style={styles.input} placeholder="Last name *" value={lastName} onChangeText={setLastName} />
              <TextInput
                style={styles.input}
                placeholder="Create password (min 6 chars) *"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <TextInput
                style={styles.input}
                placeholder="Birth year (optional)"
                keyboardType="numeric"
                value={birthYear}
                onChangeText={setBirthYear}
              />
              <TouchableOpacity
                style={[styles.btn, loading && styles.btnDisabled]}
                disabled={loading}
                onPress={handleRegister}
              >
                <Text style={styles.btnText}>{loading ? 'Creating...' : 'Create Profile'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setStep('email'); setError(''); }}>
                <Text style={styles.link}>← Back</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  brand: { alignItems: 'center', marginBottom: 24 },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8
  },
  logoText: { color: '#fff', fontSize: 24, fontWeight: '700' },
  title: { fontSize: 26, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 14, color: '#64748b', marginTop: 2 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  section: { gap: 12 },
  heading: { fontSize: 19, fontWeight: '700', color: '#0f172a' },
  caption: { fontSize: 13, color: '#64748b', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    backgroundColor: '#f8fafc'
  },
  btn: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  link: { color: '#64748b', fontSize: 13, textAlign: 'center', marginTop: 6 },
  error: {
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    padding: 10,
    borderRadius: 10,
    fontSize: 13,
    marginBottom: 8
  }
});
