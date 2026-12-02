import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, SafeAreaView, Modal } from 'react-native';
import { useBudget } from '../context/BudgetContext';
import MonthSelector from '../components/MonthSelector';
import AppBackground from '../components/AppBackground';
import * as ImagePicker from 'expo-image-picker';

const EMERGENCY_ENVELOPE_ID = '6';
const MONTH_NUMBERS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
  nov: 11, november: 11, dec: 12, december: 12,
};

const formatInputDate = (year, month, day) => (
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
);

const getTransactionInputDate = (transaction, selectedMonth) => {
  const dateValue = String(transaction.date || '');
  const isoDate = dateValue.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDate) return `${isoDate[1]}-${isoDate[2]}-${isoDate[3]}`;

  const numericDate = dateValue.match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/);
  if (numericDate) {
    return formatInputDate(Number(numericDate[3]), Number(numericDate[1]), Number(numericDate[2]));
  }

  const namedDate = dateValue.match(
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\b[,\s]+(\d{1,2})(?:,?\s+(\d{4}))?/i,
  );
  if (namedDate) {
    const transactionMonth = transaction.month || selectedMonth;
    const year = namedDate[3] || transactionMonth.split('-')[0];
    return formatInputDate(Number(year), MONTH_NUMBERS[namedDate[1].toLowerCase()], Number(namedDate[2]));
  }

  return `${transaction.month || selectedMonth}-01`;
};

const getEditDateError = (dateValue, selectedMonth) => {
  const dateMatch = dateValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) return 'Enter the date as YYYY-MM-DD.';
  const [, yearValue, monthValue, dayValue] = dateMatch;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
    || `${yearValue}-${monthValue}` !== selectedMonth
  ) return 'Choose a valid date within the selected month.';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date > today) return 'A transaction date can’t be in the future.';
  return '';
};

export default function TransactionsScreen() {
  const {
    envelopes,
    transactions,
    emergencyMode,
    selectedMonth,
    monthOptions,
    selectMonth,
    addTransaction,
    assignTransactionEnvelope,
    updateTransaction,
    deleteTransaction,
  } = useBudget();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('Expense');
  const [selectedEnvelopeId, setSelectedEnvelopeId] = useState(null);
  const [validationMessage, setValidationMessage] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editType, setEditType] = useState('Expense');
  const [editEnvelopeId, setEditEnvelopeId] = useState(null);
  const [editValidationMessage, setEditValidationMessage] = useState('');
  const [pendingEmergencyAction, setPendingEmergencyAction] = useState(null);
  const [pendingDeleteTransaction, setPendingDeleteTransaction] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterEnvelopeId, setFilterEnvelopeId] = useState('All');
  const [receiptUri, setReceiptUri] = useState(null);
  const currentMonth = monthOptions[monthOptions.length - 1].key;
  const emergencyEnvelope = envelopes.find((envelope) => envelope.id === EMERGENCY_ENVELOPE_ID);
  const filteredTransactions = transactions.filter((transaction) => {
    const matchesSearch = transaction.title.toLowerCase().includes(searchQuery.trim().toLowerCase());
    const matchesType = filterType === 'All'
      || (filterType === 'Income' ? transaction.amount >= 0 : transaction.amount < 0);
    const matchesEnvelope = filterEnvelopeId === 'All'
      || transaction.envelopeId === filterEnvelopeId;
    return matchesSearch && matchesType && matchesEnvelope;
  });

  const saveNewTransaction = (transaction) => {
    addTransaction(
      transaction.title,
      transaction.amount,
      transaction.type,
      transaction.envelopeId,
      receiptUri,
    );
    setTitle('');
    setAmount('');
    setReceiptUri(null);
    if (transaction.type === 'Income') setSelectedEnvelopeId(null);
    setValidationMessage('');
  };

  const handleAddTransaction = () => {
    const parsed = Number(amount);
    if (!title.trim() || !Number.isFinite(parsed) || parsed === 0) {
      setValidationMessage('Enter a description and a non-zero amount.');
      return;
    }
    if (type === 'Expense' && !selectedEnvelopeId) {
      setValidationMessage('Choose an envelope for this expense.');
      return;
    }

    const newTransaction = {
      action: 'add',
      title,
      amount,
      type,
      envelopeId: selectedEnvelopeId,
    };
    const selectedEnvelope = envelopes.find((envelope) => envelope.id === selectedEnvelopeId);
    if (type === 'Expense' && selectedEnvelope && selectedEnvelope.id === EMERGENCY_ENVELOPE_ID) {
      setPendingEmergencyAction(newTransaction);
      return;
    }

    saveNewTransaction(newTransaction);
  };

  const pickReceipt = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setValidationMessage('Photo library permission is required to attach a receipt.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled) setReceiptUri(result.assets[0].uri);
  };

  const handleAssignTransaction = (transaction, envelope) => {
    if (transaction.amount < 0 && envelope.id === EMERGENCY_ENVELOPE_ID) {
      setPendingEmergencyAction({
        action: 'assign',
        transactionId: transaction.id,
        title: transaction.title,
        amount: Math.abs(transaction.amount),
        envelopeId: envelope.id,
      });
      return;
    }
    assignTransactionEnvelope(transaction.id, envelope.id);
  };

  const confirmEmergencyAction = () => {
    if (!pendingEmergencyAction) return;
    if (pendingEmergencyAction.action === 'add') {
      saveNewTransaction(pendingEmergencyAction);
    } else if (pendingEmergencyAction.action === 'assign') {
      assignTransactionEnvelope(
        pendingEmergencyAction.transactionId,
        pendingEmergencyAction.envelopeId,
      );
    } else if (pendingEmergencyAction.action === 'edit') {
      updateTransaction(pendingEmergencyAction.transactionId, pendingEmergencyAction.changes);
      setEditingId(null);
      setEditValidationMessage('');
    }
    setPendingEmergencyAction(null);
  };

  const startEditing = (transaction) => {
    setEditingId(transaction.id);
    setEditTitle(transaction.title);
    setEditAmount(String(Math.abs(transaction.amount)));
    setEditDate(getTransactionInputDate(transaction, selectedMonth));
    setEditType(transaction.amount < 0 ? 'Expense' : 'Income');
    setEditEnvelopeId(transaction.envelopeId || null);
    setEditValidationMessage('');
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditValidationMessage('');
  };

  const handleSaveEdit = (transaction) => {
    const parsedAmount = Number(editAmount);
    if (!editTitle.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setEditValidationMessage('Enter a description and a positive amount.');
      return;
    }
    if (editType === 'Expense' && !editEnvelopeId) {
      setEditValidationMessage('Choose an envelope for this expense.');
      return;
    }
    const dateError = getEditDateError(editDate, selectedMonth);
    if (dateError) {
      setEditValidationMessage(dateError);
      return;
    }

    const changes = {
      title: editTitle,
      amount: parsedAmount,
      date: editDate,
      type: editType,
      envelopeId: editEnvelopeId,
      receiptUri: transaction.receiptUri || null,
    };
    const isNewEmergencyExpense = emergencyMode === 'reserve'
      && editType === 'Expense'
      && editEnvelopeId === EMERGENCY_ENVELOPE_ID
      && (
        transaction.amount >= 0
        || transaction.envelopeId !== EMERGENCY_ENVELOPE_ID
        || parsedAmount > Math.abs(transaction.amount)
      );
    if (isNewEmergencyExpense) {
      setPendingEmergencyAction({
        action: 'edit',
        transactionId: transaction.id,
        title: editTitle,
        amount: parsedAmount,
        changes,
      });
      return;
    }

    updateTransaction(transaction.id, changes);
    setEditingId(null);
    setEditValidationMessage('');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Transactions</Text>

        <MonthSelector
          months={monthOptions}
          selectedMonth={selectedMonth}
          onSelectMonth={selectMonth}
        />

        <View style={styles.searchRow}>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search transactions"
            style={styles.searchInput}
          />
        </View>
        <View style={styles.filterRow}>
          {['All', 'Income', 'Expense'].map((option) => (
            <TouchableOpacity
              key={option}
              style={[styles.filterButton, filterType === option && styles.filterButtonActive]}
              onPress={() => setFilterType(option)}
            >
              <Text style={[styles.filterText, filterType === option && styles.filterTextActive]}>{option}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.filterButton, filterEnvelopeId === 'All' && styles.filterButtonActive]}
            onPress={() => setFilterEnvelopeId('All')}
          >
            <Text style={[styles.filterText, filterEnvelopeId === 'All' && styles.filterTextActive]}>
              All envelopes
            </Text>
          </TouchableOpacity>
          {envelopes.map((envelope) => (
            <TouchableOpacity
              key={envelope.id}
              style={[styles.filterButton, filterEnvelopeId === envelope.id && styles.filterButtonActive]}
              onPress={() => setFilterEnvelopeId(envelope.id)}
            >
              <Text style={[
                styles.filterText,
                filterEnvelopeId === envelope.id && styles.filterTextActive,
              ]}>
                {envelope.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {selectedMonth === currentMonth ? (
          <>
            <View style={styles.formRow}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Description"
                style={styles.input}
              />
              <TextInput
                value={amount}
                onChangeText={setAmount}
                placeholder="Amount"
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
            <TouchableOpacity style={styles.receiptButton} onPress={pickReceipt}>
              <Text style={styles.receiptButtonText}>
                {receiptUri ? 'Receipt attached - tap to replace' : 'Attach receipt photo'}
              </Text>
            </TouchableOpacity>

            {type === 'Expense' && (
              <View style={styles.envelopePicker}>
                <Text style={styles.envelopePickerTitle}>Charge to envelope</Text>
                <View style={styles.envelopeChoices}>
                  {envelopes.map((envelope) => {
                    const selected = envelope.id === selectedEnvelopeId;
                    return (
                      <TouchableOpacity
                        key={envelope.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        style={[styles.envelopeChoice, selected && styles.selectedEnvelopeChoice]}
                        onPress={() => {
                          setSelectedEnvelopeId(envelope.id);
                          setValidationMessage('');
                        }}
                      >
                        <Text style={[styles.envelopeChoiceText, selected && styles.selectedEnvelopeChoiceText]}>
                          {envelope.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {type === 'Income' && emergencyMode === 'reserve' && emergencyEnvelope && (
              <View style={styles.envelopePicker}>
                <Text style={styles.envelopePickerTitle}>Optional savings allocation</Text>
                <View style={styles.envelopeChoices}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedEnvelopeId === emergencyEnvelope.id }}
                    style={[
                      styles.envelopeChoice,
                      selectedEnvelopeId === emergencyEnvelope.id && styles.selectedEnvelopeChoice,
                    ]}
                    onPress={() => setSelectedEnvelopeId(
                      selectedEnvelopeId === emergencyEnvelope.id ? null : emergencyEnvelope.id,
                    )}
                  >
                    <Text style={[
                      styles.envelopeChoiceText,
                      selectedEnvelopeId === emergencyEnvelope.id && styles.selectedEnvelopeChoiceText,
                    ]}>
                      Emergency reserve
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.reserveHint}>
                  Select this to allocate the full deposit to your Emergency reserve.
                </Text>
              </View>
            )}

            <View style={styles.buttonsRow}>
              <TouchableOpacity
                style={[styles.typeButton, type === 'Income' && styles.typeButtonActive]}
                onPress={() => {
                  setType('Income');
                  setSelectedEnvelopeId(null);
                  setValidationMessage('');
                }}
              >
                <Text style={type === 'Income' ? styles.typeButtonTextActive : styles.typeButtonText}>Income</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.typeButton, type === 'Expense' && styles.typeButtonActive]}
                onPress={() => {
                  setType('Expense');
                  setSelectedEnvelopeId(null);
                  setValidationMessage('');
                }}
              >
                <Text style={type === 'Expense' ? styles.typeButtonTextActive : styles.typeButtonText}>Expense</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.addButton} onPress={handleAddTransaction}>
                <Text style={styles.addButtonText}>Add</Text>
              </TouchableOpacity>
            </View>
            {!!validationMessage && (
              <Text style={styles.validationMessage}>{validationMessage}</Text>
            )}
          </>
        ) : (
          <Text style={styles.historyNote}>Viewing history. Switch to the current month to add a transaction.</Text>
        )}

        <FlatList
          data={filteredTransactions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => (
            <View style={styles.transactionCard}>
              {editingId === item.id ? (
                <View style={styles.editContainer}>
                  <Text style={styles.editType}>Edit transaction</Text>
                  <View style={styles.editFormRow}>
                    <TextInput
                      value={editTitle}
                      onChangeText={setEditTitle}
                      placeholder="Description"
                      style={styles.editInput}
                    />
                    <TextInput
                      value={editAmount}
                      onChangeText={setEditAmount}
                      placeholder="Amount"
                      keyboardType="numeric"
                      style={styles.editInput}
                    />
                  </View>
                  <TextInput
                    value={editDate}
                    onChangeText={setEditDate}
                    placeholder="YYYY-MM-DD"
                    style={styles.editDateInput}
                  />
                  <Text style={styles.editDateHint}>
                    Use a date in the selected month; future dates aren’t allowed.
                  </Text>
                  <Text style={styles.editFieldLabel}>Type</Text>
                  <View style={styles.envelopeChoices}>
                    {['Income', 'Expense'].map((option) => (
                      <TouchableOpacity
                        key={option}
                        accessibilityRole="button"
                        accessibilityState={{ selected: editType === option }}
                        style={[
                          styles.envelopeChoice,
                          editType === option && styles.selectedEnvelopeChoice,
                        ]}
                        onPress={() => {
                          setEditType(option);
                          if (option === 'Income' && editEnvelopeId !== EMERGENCY_ENVELOPE_ID) {
                            setEditEnvelopeId(null);
                          }
                          setEditValidationMessage('');
                        }}
                      >
                        <Text style={[
                          styles.envelopeChoiceText,
                          editType === option && styles.selectedEnvelopeChoiceText,
                        ]}>
                          {option}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {editType === 'Expense' && (
                    <View style={styles.assignPicker}>
                      <Text style={styles.assignPickerTitle}>Charge to envelope:</Text>
                      <View style={styles.envelopeChoices}>
                        {envelopes.map((envelope) => {
                          const selected = editEnvelopeId === envelope.id;
                          return (
                            <TouchableOpacity
                              key={envelope.id}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              style={[
                                styles.envelopeChoice,
                                selected && styles.selectedEnvelopeChoice,
                              ]}
                              onPress={() => {
                                setEditEnvelopeId(envelope.id);
                                setEditValidationMessage('');
                              }}
                            >
                              <Text style={[
                                styles.envelopeChoiceText,
                                selected && styles.selectedEnvelopeChoiceText,
                              ]}>
                                {envelope.name}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}
                  {editType === 'Income' && emergencyMode === 'reserve' && emergencyEnvelope && (
                    <View style={styles.assignPicker}>
                      <Text style={styles.assignPickerTitle}>Optional savings allocation:</Text>
                      <View style={styles.envelopeChoices}>
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityState={{
                            selected: editEnvelopeId === emergencyEnvelope.id,
                          }}
                          style={[
                            styles.envelopeChoice,
                            editEnvelopeId === emergencyEnvelope.id
                              && styles.selectedEnvelopeChoice,
                          ]}
                          onPress={() => setEditEnvelopeId(
                            editEnvelopeId === emergencyEnvelope.id ? null : emergencyEnvelope.id,
                          )}
                        >
                          <Text style={[
                            styles.envelopeChoiceText,
                            editEnvelopeId === emergencyEnvelope.id
                              && styles.selectedEnvelopeChoiceText,
                          ]}>
                            Emergency reserve
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                  {!!editValidationMessage && (
                    <Text style={styles.validationMessage}>{editValidationMessage}</Text>
                  )}
                  <View style={styles.editActions}>
                    <TouchableOpacity
                      style={styles.saveEditButton}
                      onPress={() => handleSaveEdit(item)}
                    >
                      <Text style={styles.saveEditButtonText}>Save changes</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.cancelEditButton} onPress={cancelEditing}>
                      <Text style={styles.cancelEditButtonText}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <>
                  <View style={styles.transactionDetails}>
                    <Text style={styles.transactionTitle}>{item.title}</Text>
                    <Text style={styles.transactionDate}>
                      {item.envelopeName ? `${item.date} · ${item.envelopeName}` : item.date}
                    </Text>
                    {item.receiptUri && (
                      <Text style={styles.receiptAttached}>Receipt attached</Text>
                    )}
                    {selectedMonth === currentMonth && item.amount < 0 && !item.envelopeId && (
                      <View style={styles.assignPicker}>
                        <Text style={styles.assignPickerTitle}>Assign this expense:</Text>
                        <View style={styles.envelopeChoices}>
                          {envelopes.map((envelope) => (
                            <TouchableOpacity
                              key={envelope.id}
                              style={styles.assignChoice}
                              onPress={() => handleAssignTransaction(item, envelope)}
                            >
                              <Text style={styles.envelopeChoiceText}>{envelope.name}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    )}
                    {selectedMonth === currentMonth
                      && emergencyMode === 'reserve'
                      && item.amount > 0
                      && !item.envelopeId
                      && emergencyEnvelope && (
                        <View style={styles.assignPicker}>
                          <Text style={styles.assignPickerTitle}>Allocate this deposit:</Text>
                          <View style={styles.envelopeChoices}>
                            <TouchableOpacity
                              style={styles.assignChoice}
                              onPress={() => assignTransactionEnvelope(item.id, emergencyEnvelope.id)}
                            >
                              <Text style={styles.envelopeChoiceText}>Emergency reserve</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                  </View>
                  <View style={styles.transactionActions}>
                    <Text style={[styles.transactionAmount, item.amount < 0 ? styles.negative : styles.positive]}>
                      {item.amount < 0 ? `-$${Math.abs(item.amount)}` : `+$${item.amount}`}
                    </Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => startEditing(item)}
                      style={styles.editButton}
                    >
                      <Text style={styles.editButtonText}>Edit</Text>
                    </TouchableOpacity>
                    {selectedMonth === currentMonth && (
                      <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => setPendingDeleteTransaction(item)}
                        style={styles.deleteButton}
                      >
                        <Text style={styles.deleteButtonText}>Delete</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </>
              )}
            </View>
          )}
          ListEmptyComponent={(
            <Text style={styles.emptyState}>No transactions for this month yet.</Text>
          )}
        />
        <Modal
          visible={!!pendingDeleteTransaction}
          transparent
          animationType="fade"
          onRequestClose={() => setPendingDeleteTransaction(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Delete transaction?</Text>
              <Text style={styles.modalExpense}>
                {pendingDeleteTransaction
                  ? `${pendingDeleteTransaction.title} · $${Math.abs(pendingDeleteTransaction.amount).toLocaleString()}`
                  : ''}
              </Text>
              <Text style={styles.modalMessage}>
                This removes the transaction and reverses its effect on the linked envelope.
              </Text>
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelEditButton}
                  onPress={() => setPendingDeleteTransaction(null)}
                >
                  <Text style={styles.cancelEditButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteConfirmButton}
                  onPress={() => {
                    deleteTransaction(pendingDeleteTransaction.id);
                    setPendingDeleteTransaction(null);
                  }}
                >
                  <Text style={styles.deleteConfirmButtonText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
        <Modal
          visible={!!pendingEmergencyAction}
          transparent
          animationType="fade"
          onRequestClose={() => setPendingEmergencyAction(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Emergency expense</Text>
              <Text style={styles.modalExpense}>
                {pendingEmergencyAction
                  ? `${pendingEmergencyAction.title} · $${Number(pendingEmergencyAction.amount).toLocaleString()}`
                  : ''}
              </Text>
              <Text style={styles.modalMessage}>
                Use Emergency for an unexpected, necessary cost that can’t reasonably wait, such as urgent medical care or an essential car or home repair. Confirm that this expense qualifies.
              </Text>
              <Text style={styles.modalNote}>
                This subtracts from your carried reserve. If it drops below $0, the reserve will show red; reaching the savings goal is good.
              </Text>
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelEditButton}
                  onPress={() => setPendingEmergencyAction(null)}
                >
                  <Text style={styles.cancelEditButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveEditButton}
                  onPress={confirmEmergencyAction}
                >
                  <Text style={styles.saveEditButtonText}>Confirm emergency</Text>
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
    fontSize: 28,
    fontWeight: '700',
    marginTop: 20,
    marginHorizontal: 20,
    color: '#f8fafc',
  },
  historyNote: {
    color: '#cbd5e1',
    marginHorizontal: 20,
    marginTop: 4,
  },
  formRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 18,
  },
  searchRow: {
    marginHorizontal: 20,
    marginTop: 12,
  },
  searchInput: {
    backgroundColor: '#ffffff',
    borderColor: '#cbd5e1',
    borderRadius: 10,
    borderWidth: 1,
    color: '#111827',
    padding: 10,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 8,
  },
  filterButton: {
    backgroundColor: '#1e293b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#475569',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  filterButtonActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
  },
  filterText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#1e293b',
  },
  receiptButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#dbeafe',
    borderRadius: 10,
    marginHorizontal: 20,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  receiptButtonText: {
    color: '#1d4ed8',
    fontSize: 13,
    fontWeight: '700',
  },
  receiptAttached: {
    color: '#1d4ed8',
    fontSize: 12,
    marginTop: 4,
  },
  envelopePicker: {
    marginHorizontal: 20,
    marginTop: 12,
  },
  envelopePickerTitle: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  reserveHint: {
    color: '#cbd5e1',
    fontSize: 12,
    marginTop: 6,
  },
  envelopeChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  envelopeChoice: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  selectedEnvelopeChoice: {
    backgroundColor: '#7c3aed',
    borderColor: '#a78bfa',
  },
  envelopeChoiceText: {
    color: '#e2e8f0',
    fontWeight: '600',
  },
  selectedEnvelopeChoiceText: {
    color: '#ffffff',
  },
  validationMessage: {
    color: '#fca5a5',
    marginHorizontal: 20,
    marginTop: 8,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
  },
  modalTitle: {
    color: '#0f172a',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  modalExpense: {
    color: '#334155',
    fontWeight: '700',
    marginBottom: 12,
  },
  modalMessage: {
    color: '#334155',
    lineHeight: 21,
  },
  modalNote: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 10,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 20,
  },
  input: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginRight: 10,
    fontSize: 15,
    color: '#111827',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  buttonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 12,
  },
  typeButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    marginRight: 10,
  },
  typeButtonActive: {
    backgroundColor: '#1f2937',
    borderColor: '#1f2937',
  },
  typeButtonText: {
    color: '#111827',
    fontWeight: '600',
  },
  typeButtonTextActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
  addButton: {
    flex: 1,
    backgroundColor: '#2563eb',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },
  emptyState: {
    color: '#64748b',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
  },
  transactionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  transactionDetails: {
    flex: 1,
  },
  transactionActions: {
    alignItems: 'flex-end',
    marginLeft: 12,
  },
  editButton: {
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editButtonText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  deleteButton: {
    backgroundColor: '#fee2e2',
    borderRadius: 10,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  deleteButtonText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '700',
  },
  deleteConfirmButton: {
    backgroundColor: '#dc2626',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  deleteConfirmButtonText: {
    color: '#ffffff',
    fontWeight: '800',
  },
  editContainer: {
    flex: 1,
  },
  editType: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  editFormRow: {
    flexDirection: 'row',
  },
  editDateInput: {
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
    borderRadius: 10,
    borderWidth: 1,
    color: '#111827',
    fontSize: 14,
    marginTop: 8,
    padding: 10,
  },
  editDateHint: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 4,
  },
  editFieldLabel: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 10,
  },
  editInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
    borderRadius: 10,
    borderWidth: 1,
    color: '#111827',
    fontSize: 14,
    marginRight: 8,
    minWidth: 0,
    padding: 10,
  },
  editActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  saveEditButton: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  saveEditButtonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  cancelEditButton: {
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelEditButtonText: {
    color: '#334155',
    fontWeight: '700',
  },
  validationMessage: {
    color: '#b91c1c',
    fontSize: 12,
    marginTop: 6,
  },
  assignPicker: {
    marginTop: 10,
  },
  assignPickerTitle: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  assignChoice: {
    backgroundColor: '#1e293b',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  transactionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  transactionDate: {
    color: '#6b7280',
    marginTop: 6,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  positive: {
    color: '#16a34a',
  },
  negative: {
    color: '#dc2626',
  },
});