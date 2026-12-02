import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  SafeAreaView,
  TextInput,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { useBudget } from '../context/BudgetContext';
import MonthSelector from '../components/MonthSelector';
import AppBackground from '../components/AppBackground';

const EMERGENCY_ENVELOPE_ID = '6';

function renderProgressBar(completed, total, isOverLimit, goalReached) {
  const progressAmount = Math.max(completed, 0);
  const progress = total <= 0
    ? (progressAmount > 0 ? 100 : 0)
    : Math.min((progressAmount / total) * 100, 100);
  return (
    <View style={styles.progressTrack}>
      <View style={[
        styles.progressFill,
        isOverLimit && styles.overLimitProgressFill,
        goalReached && styles.reserveGoalProgressFill,
        { width: `${progress}%` },
      ]} />
    </View>
  );
}

export default function EnvelopesScreen() {
  const {
    envelopes,
    emergencyMode,
    selectedMonth,
    monthOptions,
    selectMonth,
    updateEnvelope,
    addEnvelope,
    deleteEnvelope,
    fundEnvelope,
    setRolloverMode,
    rolloverMode,
  } = useBudget();
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editGoal, setEditGoal] = useState('');
  const [validationMessage, setValidationMessage] = useState('');
  const [editStartingBalance, setEditStartingBalance] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGoal, setNewGoal] = useState('');
  const [newStartingBalance, setNewStartingBalance] = useState('');
  const [fundingEnvelope, setFundingEnvelope] = useState(null);
  const [fundingAmount, setFundingAmount] = useState('');
  const [pendingDeleteEnvelope, setPendingDeleteEnvelope] = useState(null);

  const startEditing = (envelope) => {
    setEditingId(envelope.id);
    setEditName(envelope.name);
    setEditGoal(String(envelope.goal));
    setEditStartingBalance(String(envelope.startingBalance ?? envelope.goal ?? 0));
    setValidationMessage('');
  };

  const saveEnvelope = (envelope) => {
    const goal = Number(editGoal);
    const startingBalance = Number(editStartingBalance);
    if (
      !editName.trim()
      || !editGoal.trim()
      || !editStartingBalance.trim()
      || !Number.isFinite(goal)
      || goal < 0
      || !Number.isFinite(startingBalance)
      || startingBalance < 0
    ) {
      setValidationMessage('Enter a name, goal, and starting balance of $0 or more.');
      return;
    }
    if (envelopes.some(
      (item) => item.id !== envelope.id && item.name.toLowerCase() === editName.trim().toLowerCase(),
    )) {
      setValidationMessage('Envelope names must be unique.');
      return;
    }

    updateEnvelope(envelope.id, editName, goal, startingBalance);
    setEditingId(null);
    setValidationMessage('');
  };

  const handleAddEnvelope = () => {
    const goal = Number(newGoal);
    const startingBalance = Number(newStartingBalance);
    if (
      !newName.trim()
      || !newGoal.trim()
      || !newStartingBalance.trim()
      || !Number.isFinite(goal)
      || goal < 0
      || !Number.isFinite(startingBalance)
      || startingBalance < 0
    ) {
      setValidationMessage('Enter a name, goal, and starting balance of $0 or more.');
      return;
    }
    if (envelopes.some(
      (item) => item.name.toLowerCase() === newName.trim().toLowerCase(),
    )) {
      setValidationMessage('Envelope names must be unique.');
      return;
    }
    addEnvelope(newName, goal, startingBalance);
    setNewName('');
    setNewGoal('');
    setNewStartingBalance('');
    setShowAddForm(false);
    setValidationMessage('');
  };

  const handleFundEnvelope = () => {
    if (!fundingEnvelope) return;
    if (!fundEnvelope(fundingEnvelope.id, fundingAmount)) {
      setValidationMessage('Enter a funding amount greater than $0.');
      return;
    }
    setFundingEnvelope(null);
    setFundingAmount('');
    setValidationMessage('');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Envelopes</Text>
        <Text style={styles.subtitle}>
          Track spending limits and your carried Emergency reserve. Edit names and goals for the selected month.
        </Text>
        <MonthSelector
          months={monthOptions}
          selectedMonth={selectedMonth}
          onSelectMonth={selectMonth}
        />

        <View style={styles.rolloverCard}>
          <View style={styles.rolloverTextBlock}>
            <Text style={styles.rolloverTitle}>Next month rollover</Text>
            <Text style={styles.rolloverSubtitle}>
              {rolloverMode === 'carry'
                ? 'Carry leftover funding into the next month.'
                : 'Reset envelope balances each month.'}
            </Text>
          </View>
          <View style={styles.rolloverActions}>
            <TouchableOpacity
              style={[styles.rolloverButton, rolloverMode === 'reset' && styles.rolloverButtonActive]}
              onPress={() => setRolloverMode('reset')}
            >
              <Text style={rolloverMode === 'reset' ? styles.rolloverButtonTextActive : styles.rolloverButtonText}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.rolloverButton, rolloverMode === 'carry' && styles.rolloverButtonActive]}
              onPress={() => setRolloverMode('carry')}
            >
              <Text style={rolloverMode === 'carry' ? styles.rolloverButtonTextActive : styles.rolloverButtonText}>Carry</Text>
            </TouchableOpacity>
          </View>
        </View>

        {showAddForm ? (
          <View style={styles.addEnvelopeCard}>
            <Text style={styles.addEnvelopeTitle}>New envelope</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Envelope name"
              style={styles.editInput}
            />
            <TextInput
              value={newGoal}
              onChangeText={setNewGoal}
              placeholder="Monthly goal"
              keyboardType="numeric"
              style={styles.editInput}
            />
            <TextInput
              value={newStartingBalance}
              onChangeText={setNewStartingBalance}
              placeholder="Starting funding"
              keyboardType="numeric"
              style={styles.editInput}
            />
            {!!validationMessage && (
              <Text style={styles.validationMessage}>{validationMessage}</Text>
            )}
            <View style={styles.editActions}>
              <TouchableOpacity style={styles.saveButton} onPress={handleAddEnvelope}>
                <Text style={styles.saveButtonText}>Add envelope</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowAddForm(false);
                  setValidationMessage('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.addEnvelopeButton}
            onPress={() => {
              setShowAddForm(true);
              setValidationMessage('');
            }}
          >
            <Text style={styles.addEnvelopeButtonText}>+ Add envelope</Text>
          </TouchableOpacity>
        )}

        <FlatList
          data={envelopes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => {
            const isReserve = item.id === EMERGENCY_ENVELOPE_ID && emergencyMode === 'reserve';
            const isOverLimit = isReserve
              ? item.balance < 0
              : item.balance > item.goal;
            const goalReached = isReserve && item.goal > 0 && item.balance >= item.goal;
            const progress = item.goal <= 0
              ? (Math.max(item.balance, 0) > 0 ? 100 : 0)
              : (Math.max(item.balance, 0) / item.goal) * 100;
            const balanceLabel = `${item.balance < 0 ? '-$' : '$'}${Math.abs(item.balance).toLocaleString()} / $${item.goal.toLocaleString()}`;
            const status = isReserve
              ? (item.balance < 0
                  ? `Reserve shortfall: $${Math.abs(item.balance).toLocaleString()}`
                  : `${Math.round(progress)}% of reserve goal saved`)
              : (isOverLimit
                  ? `${Math.round(progress)}% used · $${(item.balance - item.goal).toLocaleString()} over budget`
                  : `${Math.round(progress)}% used`);
            return (
                <View style={[
                  styles.envelopeCard,
                  isOverLimit && styles.overLimitCard,
                  goalReached && styles.reserveGoalCard,
                ]}>
                <View style={styles.envelopeHeader}>
                  {editingId === item.id ? (
                    <View style={styles.editor}>
                      <TextInput
                        value={editName}
                        onChangeText={setEditName}
                        placeholder="Envelope name"
                        style={styles.editInput}
                      />
                      <TextInput
                        value={editGoal}
                        onChangeText={setEditGoal}
                        placeholder="Monthly goal"
                        keyboardType="numeric"
                        style={styles.editInput}
                      />
                      <TextInput
                        value={editStartingBalance}
                        onChangeText={setEditStartingBalance}
                        placeholder="Starting funding"
                        keyboardType="numeric"
                        style={styles.editInput}
                      />
                      {!!validationMessage && (
                        <Text style={styles.validationMessage}>{validationMessage}</Text>
                      )}
                      <View style={styles.editActions}>
                        <TouchableOpacity
                          style={styles.saveButton}
                          onPress={() => saveEnvelope(item)}
                        >
                          <Text style={styles.saveButtonText}>Save</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.cancelButton}
                          onPress={() => setEditingId(null)}
                        >
                          <Text style={styles.cancelButtonText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <>
                      <View>
                        <Text style={styles.envelopeName}>{item.name}</Text>
                        <Text style={[
                          styles.envelopeBalance,
                          isOverLimit && styles.overLimitText,
                          goalReached && styles.reserveGoalText,
                        ]}>
                          {balanceLabel}
                        </Text>
                      </View>
                      <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => startEditing(item)}
                        style={styles.editButton}
                      >
                        <Text style={styles.editButtonText}>Edit</Text>
                      </TouchableOpacity>
                      <View style={styles.cardActions}>
                        {!isReserve && (
                          <TouchableOpacity
                            style={styles.fundButton}
                            onPress={() => {
                              setFundingEnvelope(item);
                              setFundingAmount('');
                              setValidationMessage('');
                            }}
                          >
                            <Text style={styles.fundButtonText}>Fund</Text>
                          </TouchableOpacity>
                        )}
                        {!isReserve && (
                          <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => setPendingDeleteEnvelope(item)}
                          >
                            <Text style={styles.deleteButtonText}>Delete</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </>
                  )}
                </View>
                  {renderProgressBar(item.balance, item.goal, isOverLimit, goalReached)}
                  {!isReserve && (
                    <Text style={styles.fundingStatus}>
                      Funded ${Math.max(item.funded ?? item.startingBalance ?? item.goal ?? 0, 0).toLocaleString()}
                      {' · '}
                      Available ${Math.max((item.funded ?? item.startingBalance ?? item.goal ?? 0) - item.balance, 0).toLocaleString()}
                    </Text>
                  )}
                  <Text style={[
                    styles.envelopeStatus,
                    isOverLimit && styles.overLimitText,
                    goalReached && styles.reserveGoalText,
                  ]}>
                    {status}
                  </Text>
              </View>
            );
          }}
          ListEmptyComponent={(
            <Text style={styles.emptyState}>No envelopes are available for this month.</Text>
          )}
        />

        <Modal
          visible={!!fundingEnvelope}
          transparent
          animationType="fade"
          onRequestClose={() => setFundingEnvelope(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Fund envelope</Text>
              <Text style={styles.modalSubtitle}>
                {fundingEnvelope?.name || ''}
              </Text>
              <TextInput
                value={fundingAmount}
                onChangeText={setFundingAmount}
                placeholder="Amount"
                keyboardType="numeric"
                style={styles.modalInput}
              />
              {!!validationMessage && (
                <Text style={styles.validationMessage}>{validationMessage}</Text>
              )}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setFundingEnvelope(null)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveButton} onPress={handleFundEnvelope}>
                  <Text style={styles.saveButtonText}>Add funding</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={!!pendingDeleteEnvelope}
          transparent
          animationType="fade"
          onRequestClose={() => setPendingDeleteEnvelope(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Delete envelope?</Text>
              <Text style={styles.modalSubtitle}>
                {pendingDeleteEnvelope
                  ? `${pendingDeleteEnvelope.name} and its transaction assignments will be removed.`
                  : ''}
              </Text>
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setPendingDeleteEnvelope(null)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmDeleteButton}
                  onPress={() => {
                    deleteEnvelope(pendingDeleteEnvelope.id);
                    setPendingDeleteEnvelope(null);
                  }}
                >
                  <Text style={styles.confirmDeleteButtonText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    marginTop: 20,
    marginLeft: 20,
    color: '#f8fafc',
  },
  subtitle: {
    marginHorizontal: 20,
    marginTop: 6,
    color: '#cbd5e1',
    fontSize: 15,
  },
  emptyState: {
    color: '#64748b',
    padding: 18,
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },
  envelopeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#dbeafe',
    shadowColor: '#4f46e5',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  overLimitCard: {
    backgroundColor: '#fff7f7',
    borderColor: '#fca5a5',
  },
  reserveGoalCard: {
    backgroundColor: '#f0fdf4',
    borderColor: '#86efac',
  },
  envelopeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  editor: {
    flex: 1,
  },
  editInput: {
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
    borderRadius: 10,
    borderWidth: 1,
    color: '#111827',
    fontSize: 14,
    marginBottom: 8,
    padding: 10,
  },
  editActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  editButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editButtonText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 6,
  },
  fundButton: {
    backgroundColor: '#dcfce7',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  fundButtonText: {
    color: '#166534',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteButton: {
    backgroundColor: '#fee2e2',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  deleteButtonText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '700',
  },
  rolloverCard: {
    marginHorizontal: 20,
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rolloverTextBlock: {
    flex: 1,
    paddingRight: 10,
  },
  rolloverTitle: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '800',
  },
  rolloverSubtitle: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 3,
  },
  rolloverActions: {
    flexDirection: 'row',
    gap: 6,
  },
  rolloverButton: {
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  rolloverButtonActive: {
    backgroundColor: '#1e293b',
  },
  rolloverButtonText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  rolloverButtonTextActive: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  addEnvelopeButton: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: '#2563eb',
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 12,
  },
  addEnvelopeButtonText: {
    color: '#ffffff',
    fontWeight: '800',
  },
  addEnvelopeCard: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
  },
  addEnvelopeTitle: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },
  saveButton: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  saveButtonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  cancelButton: {
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelButtonText: {
    color: '#334155',
    fontWeight: '700',
  },
  validationMessage: {
    color: '#b91c1c',
    fontSize: 12,
    marginBottom: 8,
  },
  envelopeName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  envelopeBalance: {
    fontSize: 15,
    color: '#334155',
    fontWeight: '600',
  },
  overLimitText: {
    color: '#b91c1c',
  },
  reserveGoalText: {
    color: '#15803d',
  },
  progressTrack: {
    height: 10,
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: 10,
    backgroundColor: '#8b5cf6',
    borderRadius: 999,
  },
  overLimitProgressFill: {
    backgroundColor: '#ef4444',
  },
  reserveGoalProgressFill: {
    backgroundColor: '#22c55e',
  },
  envelopeStatus: {
    marginTop: 10,
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },
  fundingStatus: {
    marginTop: 8,
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    color: '#0f172a',
    fontSize: 20,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: '#475569',
    fontSize: 14,
    marginTop: 8,
    marginBottom: 12,
  },
  modalInput: {
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
    borderRadius: 10,
    borderWidth: 1,
    color: '#111827',
    fontSize: 15,
    marginBottom: 10,
    padding: 12,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  confirmDeleteButton: {
    backgroundColor: '#dc2626',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  confirmDeleteButtonText: {
    color: '#ffffff',
    fontWeight: '800',
  },
});
