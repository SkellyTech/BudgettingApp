import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TextInput,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { useBudget } from '../context/BudgetContext';
import AppBackground from '../components/AppBackground';

export default function SettingsScreen() {
  const {
    envelopes,
    recurringTransactions,
    addRecurringTransaction,
    updateRecurringTransaction,
    deleteRecurringTransaction,
    postRecurringTransactions,
    cloudSettings,
    updateCloudSettings,
    createJsonBackup,
    restoreJsonBackup,
    createCsvBackup,
  } = useBudget();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [type, setType] = useState('Expense');
  const [envelopeId, setEnvelopeId] = useState(null);
  const [message, setMessage] = useState('');
  const [restoreText, setRestoreText] = useState('');
  const [account, setAccount] = useState(cloudSettings.account || '');
  const [endpoint, setEndpoint] = useState(cloudSettings.endpoint || '');

  useEffect(() => {
    postRecurringTransactions();
  }, []);

  const downloadText = (fileName, contents, mimeType) => {
    if (Platform.OS !== 'web') {
      setMessage('File export is available in the web build. JSON restore can be pasted below.');
      return;
    }
    const blob = new Blob([contents], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    setMessage(`${fileName} downloaded.`);
  };

  const handleAddRecurring = () => {
    const success = addRecurringTransaction(title, amount, type, envelopeId, dayOfMonth);
    if (!success) {
      setMessage('Enter valid recurring details and choose an envelope for expenses.');
      return;
    }
    setTitle('');
    setAmount('');
    setEnvelopeId(null);
    setMessage('Recurring transaction added.');
  };

  const saveCloudSettings = () => {
    updateCloudSettings({
      provider: 'manual',
      account,
      endpoint,
    });
    setMessage('Cloud settings saved locally. Connect the endpoint from your selected provider before enabling live sync.');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Tools</Text>
          {!!message && <Text style={styles.message}>{message}</Text>}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Recurring transactions</Text>
            <TextInput value={title} onChangeText={setTitle} placeholder="Description" style={styles.input} />
            <TextInput value={amount} onChangeText={setAmount} placeholder="Amount" keyboardType="numeric" style={styles.input} />
            <TextInput value={dayOfMonth} onChangeText={setDayOfMonth} placeholder="Day of month 1-28" keyboardType="numeric" style={styles.input} />
            <View style={styles.choiceRow}>
              {['Income', 'Expense'].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[styles.choice, type === option && styles.choiceActive]}
                  onPress={() => {
                    setType(option);
                    setEnvelopeId(null);
                  }}
                >
                  <Text style={[styles.choiceText, type === option && styles.choiceTextActive]}>{option}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {type === 'Expense' && (
              <View style={styles.choiceRow}>
                {envelopes.map((envelope) => (
                  <TouchableOpacity
                    key={envelope.id}
                    style={[styles.choice, envelopeId === envelope.id && styles.choiceActive]}
                    onPress={() => setEnvelopeId(envelope.id)}
                  >
                    <Text style={[styles.choiceText, envelopeId === envelope.id && styles.choiceTextActive]}>
                      {envelope.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <TouchableOpacity style={styles.primaryButton} onPress={handleAddRecurring}>
              <Text style={styles.primaryButtonText}>Add recurring transaction</Text>
            </TouchableOpacity>
            {recurringTransactions.map((item) => (
              <View key={item.id} style={styles.recurringRow}>
                <View style={styles.recurringDetails}>
                  <Text style={styles.recurringName}>{item.title}</Text>
                  <Text style={styles.recurringMeta}>
                    {item.type} · ${item.amount.toLocaleString()} · day {item.dayOfMonth}
                  </Text>
                </View>
                <View style={styles.recurringActions}>
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() => updateRecurringTransaction(item.id, { active: !item.active })}
                  >
                    <Text style={styles.smallButtonText}>{item.active ? 'Pause' : 'Resume'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.dangerSmallButton}
                    onPress={() => deleteRecurringTransaction(item.id)}
                  >
                    <Text style={styles.dangerSmallButtonText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Backup and restore</Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => downloadText(
                'budget-backup.json',
                createJsonBackup(),
                'application/json',
              )}
            >
              <Text style={styles.primaryButtonText}>Download JSON backup</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => downloadText(
                'budget-transactions.csv',
                createCsvBackup(),
                'text/csv',
              )}
            >
              <Text style={styles.secondaryButtonText}>Download CSV transactions</Text>
            </TouchableOpacity>
            <TextInput
              value={restoreText}
              onChangeText={setRestoreText}
              placeholder="Paste a JSON backup here"
              multiline
              style={styles.backupInput}
            />
            <TouchableOpacity
              style={styles.dangerButton}
              onPress={() => setMessage(
                restoreJsonBackup(restoreText)
                  ? 'Backup restored.'
                  : 'The backup JSON could not be restored.',
              )}
            >
              <Text style={styles.dangerButtonText}>Restore JSON backup</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Cloud sync setup</Text>
            <Text style={styles.helper}>
              Live cloud sync requires a provider project and credentials. This app stores the provider details locally and is ready for a secure adapter.
            </Text>
            <TextInput
              value={account}
              onChangeText={setAccount}
              placeholder="Account or workspace name"
              style={styles.input}
            />
            <TextInput
              value={endpoint}
              onChangeText={setEndpoint}
              placeholder="Provider sync endpoint"
              autoCapitalize="none"
              style={styles.input}
            />
            <TouchableOpacity style={styles.primaryButton} onPress={saveCloudSettings}>
              <Text style={styles.primaryButtonText}>Save cloud configuration</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingBottom: 30 },
  title: {
    color: '#f8fafc',
    fontSize: 30,
    fontWeight: '800',
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 16,
  },
  message: {
    color: '#dcfce7',
    marginHorizontal: 20,
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 16,
  },
  sectionTitle: { color: '#0f172a', fontSize: 18, fontWeight: '800', marginBottom: 12 },
  helper: { color: '#64748b', fontSize: 13, marginBottom: 10 },
  input: {
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
    borderRadius: 10,
    borderWidth: 1,
    color: '#111827',
    marginBottom: 8,
    padding: 11,
  },
  backupInput: {
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
    borderRadius: 10,
    borderWidth: 1,
    height: 110,
    marginBottom: 8,
    padding: 10,
    textAlignVertical: 'top',
  },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  choice: { backgroundColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  choiceActive: { backgroundColor: '#1e293b' },
  choiceText: { color: '#334155', fontWeight: '700' },
  choiceTextActive: { color: '#ffffff' },
  primaryButton: { backgroundColor: '#2563eb', borderRadius: 10, alignItems: 'center', paddingVertical: 11, marginTop: 4 },
  primaryButtonText: { color: '#ffffff', fontWeight: '800' },
  secondaryButton: { backgroundColor: '#e2e8f0', borderRadius: 10, alignItems: 'center', paddingVertical: 11, marginTop: 8 },
  secondaryButtonText: { color: '#334155', fontWeight: '800' },
  dangerButton: { backgroundColor: '#dc2626', borderRadius: 10, alignItems: 'center', paddingVertical: 11 },
  dangerButtonText: { color: '#ffffff', fontWeight: '800' },
  recurringRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 10, marginTop: 10 },
  recurringDetails: { flex: 1 },
  recurringName: { color: '#0f172a', fontWeight: '800' },
  recurringMeta: { color: '#64748b', fontSize: 12, marginTop: 3 },
  recurringActions: { alignItems: 'flex-end', gap: 5 },
  smallButton: { backgroundColor: '#dbeafe', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  smallButtonText: { color: '#1d4ed8', fontWeight: '700', fontSize: 12 },
  dangerSmallButton: { backgroundColor: '#fee2e2', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  dangerSmallButtonText: { color: '#b91c1c', fontWeight: '700', fontSize: 12 },
});
