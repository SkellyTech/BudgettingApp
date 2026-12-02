import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const MONTH_DATA_STORAGE_KEY = 'budgetMonths';
const RECURRING_STORAGE_KEY = 'budgetRecurringTransactions';
const CLOUD_SETTINGS_STORAGE_KEY = 'budgetCloudSettings';
const EMERGENCY_ENVELOPE_ID = '6';

const isEmergencyEnvelope = (envelope) => envelope && envelope.id === EMERGENCY_ENVELOPE_ID;

const DEFAULT_ENVELOPES = [
  { id: '1', name: 'Housing', balance: 1500, funded: 1800, startingBalance: 1800, goal: 1800 },
  { id: '2', name: 'Groceries', balance: 320, funded: 500, startingBalance: 500, goal: 500 },
  { id: '3', name: 'Transportation', balance: 180, funded: 350, startingBalance: 350, goal: 350 },
  { id: '4', name: 'Fun', balance: 150, funded: 300, startingBalance: 300, goal: 300 },
  { id: '5', name: 'Savings', balance: 460, funded: 900, startingBalance: 900, goal: 900 },
  { id: '6', name: 'Emergency', balance: 260, funded: 600, startingBalance: 600, goal: 600 },
];

const DEFAULT_TRANSACTIONS = [
  { id: '1', title: 'Paycheck', amount: 3450, date: 'Sep 1' },
  { id: '2', title: 'Rent', amount: -1500, date: 'Sep 2' },
  { id: '3', title: 'Groceries', amount: -320, date: 'Sep 4' },
  { id: '4', title: 'Gas + transit', amount: -120, date: 'Sep 6' },
  { id: '5', title: 'Freelance project', amount: 850, date: 'Sep 9' },
  { id: '6', title: 'Dining out', amount: -140, date: 'Sep 12' },
  { id: '7', title: 'Utilities', amount: -180, date: 'Sep 14' },
  { id: '8', title: 'Savings transfer', amount: -250, date: 'Sep 16' },
];

const MONTH_NAMES = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
  nov: 11, november: 11, dec: 12, december: 12,
};

const getMonthKey = (date) => (
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
);

const getMonthKeyFromDate = (dateValue, referenceDate) => {
  if (typeof dateValue !== 'string') return null;

  const isoMatch = dateValue.match(/^(\d{4})-(\d{2})-\d{2}/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;

  const namedMonthMatch = dateValue.match(/\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\b(?:\s+\d{1,2})?(?:,?\s+(\d{4}))?/i);
  if (namedMonthMatch) {
    const month = MONTH_NAMES[namedMonthMatch[1].toLowerCase()];
    const year = namedMonthMatch[2]
      ? Number(namedMonthMatch[2])
      : referenceDate.getFullYear() - (month > referenceDate.getMonth() + 1 ? 1 : 0);
    return `${year}-${String(month).padStart(2, '0')}`;
  }

  const numericDateMatch = dateValue.match(/^\s*(\d{1,2})\/\d{1,2}\/(\d{4})\s*$/);
  if (numericDateMatch) {
    const month = Number(numericDateMatch[1]);
    if (month >= 1 && month <= 12) {
      return `${numericDateMatch[2]}-${String(month).padStart(2, '0')}`;
    }
  }

  return null;
};

const cloneEnvelopes = (envelopes, resetBalances = false) => (
  envelopes.map((envelope) => ({
    ...envelope,
    balance: resetBalances ? 0 : envelope.balance,
    funded: Number.isFinite(envelope.funded) ? envelope.funded : (envelope.startingBalance || envelope.goal || 0),
    startingBalance: Number.isFinite(envelope.startingBalance)
      ? envelope.startingBalance
      : (envelope.goal || 0),
  }))
);

const createMonthData = (monthData, monthKey) => {
  const previousMonth = Object.keys(monthData)
    .filter((key) => key < monthKey)
    .sort()
    .pop();
  const previousData = previousMonth ? monthData[previousMonth] : null;
  const previousEnvelopes = previousData ? previousData.envelopes : DEFAULT_ENVELOPES;
  const previousEmergency = previousData && previousData.emergencyMode === 'reserve'
    ? previousEnvelopes.find(isEmergencyEnvelope)
    : null;
  const rolloverMode = previousData?.rolloverMode || 'reset';

  return {
    ...monthData,
    [monthKey]: {
      envelopes: previousEnvelopes.map((envelope) => ({
        ...envelope,
        balance: isEmergencyEnvelope(envelope)
          ? (previousEmergency ? previousEmergency.balance : 0)
          : 0,
        funded: isEmergencyEnvelope(envelope)
          ? (previousEmergency ? (previousEmergency.funded ?? previousEmergency.balance) : (envelope.startingBalance || envelope.goal || 0))
          : (rolloverMode === 'carry'
              ? Math.max((envelope.funded ?? envelope.startingBalance ?? envelope.goal ?? 0) - (envelope.balance || 0), 0)
                + (envelope.startingBalance || 0)
              : (envelope.startingBalance || envelope.goal || 0)),
      })),
      transactions: [],
      emergencyMode: 'reserve',
      rolloverMode,
    },
  };
};

const validateMonthData = (monthData) => {
  if (!monthData || typeof monthData !== 'object' || Array.isArray(monthData)) {
    throw new Error('Saved monthly budget data has an invalid format.');
  }

  Object.entries(monthData).forEach(([monthKey, data]) => {
    const validMonthKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey);
    const validEnvelopes = data && Array.isArray(data.envelopes)
      && data.envelopes.every((envelope) => (
        envelope
        && typeof envelope.id === 'string'
        && typeof envelope.name === 'string'
        && Number.isFinite(envelope.balance)
        && Number.isFinite(envelope.goal)
      ));
    const validTransactions = data && Array.isArray(data.transactions)
      && data.transactions.every((transaction) => (
        transaction
        && typeof transaction.id === 'string'
        && typeof transaction.title === 'string'
        && typeof transaction.date === 'string'
        && Number.isFinite(transaction.amount)
      ));
    const validEmergencyMode = data && (
      data.emergencyMode === undefined
      || data.emergencyMode === 'spending'
      || data.emergencyMode === 'reserve'
    );
    const validRolloverMode = data && (
      data.rolloverMode === undefined
      || data.rolloverMode === 'reset'
      || data.rolloverMode === 'carry'
    );
    if (!validMonthKey || !validEnvelopes || !validTransactions || !validEmergencyMode || !validRolloverMode) {
      throw new Error(`Saved budget data for ${monthKey} has an invalid format.`);
    }
  });

  return monthData;
};

const createMonthOptions = (monthData, currentMonth) => {
  const earlierMonths = Object.keys(monthData).filter((key) => key <= currentMonth).sort();
  const firstMonth = earlierMonths[0] || currentMonth;
  const [firstYear, firstNumber] = firstMonth.split('-').map(Number);
  const [lastYear, lastNumber] = currentMonth.split('-').map(Number);
  const firstIndex = firstYear * 12 + firstNumber - 1;
  const lastIndex = lastYear * 12 + lastNumber - 1;

  return Array.from({ length: Math.max(lastIndex - firstIndex + 1, 1) }, (_, index) => {
    const monthIndex = firstIndex + index;
    const year = Math.floor(monthIndex / 12);
    const month = (monthIndex % 12) + 1;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    return {
      key,
      label: new Date(year, month - 1, 1).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      }),
    };
  });
};

const migrateLegacyData = (envelopes, transactions, currentMonth, currentDate) => {
  const groupedTransactions = {};
  transactions.forEach((transaction) => {
    const month = transaction.month
      || getMonthKeyFromDate(transaction.date, currentDate)
      || currentMonth;
    if (!groupedTransactions[month]) groupedTransactions[month] = [];
    groupedTransactions[month].push(transaction);
  });

  if (Object.keys(groupedTransactions).length === 0) {
    groupedTransactions[currentMonth] = [];
  }

  const latestMonth = Object.keys(groupedTransactions).sort().pop();
  const migrated = {};
  Object.keys(groupedTransactions).forEach((month) => {
    migrated[month] = {
      envelopes: cloneEnvelopes(envelopes, month !== latestMonth),
      transactions: groupedTransactions[month],
      emergencyMode: 'spending',
    };
  });
  return migrated;
};

const BudgetContext = createContext();

export const BudgetProvider = ({ children }) => {
  const initialDate = new Date();
  const initialMonth = getMonthKey(initialDate);
  const [monthData, setMonthData] = useState({
    [initialMonth]: {
      envelopes: cloneEnvelopes(DEFAULT_ENVELOPES),
      transactions: DEFAULT_TRANSACTIONS,
      emergencyMode: 'spending',
      rolloverMode: 'reset',
    },
  });
  const [currentMonth, setCurrentMonth] = useState(initialMonth);
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [isLoaded, setIsLoaded] = useState(false);
  const [recurringTransactions, setRecurringTransactions] = useState([]);
  const [cloudSettings, setCloudSettings] = useState({
    provider: 'manual',
    endpoint: '',
    account: '',
  });
  const currentMonthRef = useRef(initialMonth);
  const pendingSave = useRef(Promise.resolve());

  useEffect(() => {
    const loadData = async () => {
      const currentDate = new Date();
      const currentMonthKey = getMonthKey(currentDate);
      try {
        const savedMonthData = await AsyncStorage.getItem(MONTH_DATA_STORAGE_KEY);
        let loadedMonthData;
        if (savedMonthData) {
          loadedMonthData = validateMonthData(JSON.parse(savedMonthData));
        } else {
          const [savedEnvelopes, savedTransactions] = await Promise.all([
            AsyncStorage.getItem('envelopes'),
            AsyncStorage.getItem('transactions'),
          ]);
          loadedMonthData = migrateLegacyData(
            savedEnvelopes ? JSON.parse(savedEnvelopes) : DEFAULT_ENVELOPES,
            savedTransactions ? JSON.parse(savedTransactions) : DEFAULT_TRANSACTIONS,
            currentMonthKey,
            currentDate,
          );
        }

        if (!loadedMonthData[currentMonthKey]) {
          loadedMonthData = createMonthData(loadedMonthData, currentMonthKey);
        } else if (loadedMonthData[currentMonthKey].emergencyMode !== 'reserve') {
          const currentData = loadedMonthData[currentMonthKey];
          loadedMonthData = {
            ...loadedMonthData,
            [currentMonthKey]: {
              ...currentData,
              envelopes: currentData.envelopes.map((envelope) => (
                isEmergencyEnvelope(envelope)
                  ? { ...envelope, balance: 0 }
                  : envelope
              )),
              emergencyMode: 'reserve',
            },
          };
        }
        setMonthData(loadedMonthData);
        setCurrentMonth(currentMonthKey);
        setSelectedMonth(currentMonthKey);
        currentMonthRef.current = currentMonthKey;

        const [savedRecurring, savedCloud] = await Promise.all([
          AsyncStorage.getItem(RECURRING_STORAGE_KEY),
          AsyncStorage.getItem(CLOUD_SETTINGS_STORAGE_KEY),
        ]);
        if (savedRecurring) setRecurringTransactions(JSON.parse(savedRecurring));
        if (savedCloud) setCloudSettings(JSON.parse(savedCloud));
        setIsLoaded(true);
      } catch (error) {
        console.error('Error loading monthly budget data:', error);
      }
    };

    loadData();
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const serializedData = JSON.stringify(monthData);
    pendingSave.current = pendingSave.current
      .then(() => AsyncStorage.setItem(MONTH_DATA_STORAGE_KEY, serializedData))
      .catch((error) => {
        console.error('Error saving monthly budget data:', error);
      });
  }, [monthData, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(RECURRING_STORAGE_KEY, JSON.stringify(recurringTransactions))
      .catch((error) => console.error('Error saving recurring transactions:', error));
  }, [recurringTransactions, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(CLOUD_SETTINGS_STORAGE_KEY, JSON.stringify(cloudSettings))
      .catch((error) => console.error('Error saving cloud settings:', error));
  }, [cloudSettings, isLoaded]);

  useEffect(() => {
    const interval = setInterval(() => {
      const nextMonth = getMonthKey(new Date());
      const previousMonth = currentMonthRef.current;
      if (nextMonth === previousMonth) return;

      currentMonthRef.current = nextMonth;
      setCurrentMonth(nextMonth);
      setMonthData((currentData) => createMonthData(currentData, nextMonth));
      setSelectedMonth((selected) => selected === previousMonth ? nextMonth : selected);
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  const selectMonth = (monthKey) => {
    if (monthKey > currentMonth) return;
    setMonthData((currentData) => (
      currentData[monthKey] ? currentData : createMonthData(currentData, monthKey)
    ));
    setSelectedMonth(monthKey);
  };

  const selectedData = monthData[selectedMonth] || {
    envelopes: [],
    transactions: [],
    emergencyMode: 'spending',
  };
  const { envelopes, transactions } = selectedData;
  const emergencyMode = selectedData.emergencyMode || 'spending';
  const rolloverMode = selectedData.rolloverMode || 'reset';
  const monthOptions = createMonthOptions(monthData, currentMonth);

  const addTransaction = (title, amount, type, envelopeId, receiptUri = null) => {
    if (selectedMonth !== currentMonth) return;
    const parsedAmount = type === 'Income' ? Math.abs(Number(amount)) : -Math.abs(Number(amount));
    const isExpense = type === 'Expense';
    const selectedEnvelope = isExpense
      ? envelopes.find((envelope) => envelope.id === envelopeId)
      : null;
    const incomeEnvelope = type === 'Income' && emergencyMode === 'reserve'
      ? envelopes.find((envelope) => (
          envelope.id === envelopeId && isEmergencyEnvelope(envelope)
        ))
      : null;
    const linkedEnvelope = isExpense ? selectedEnvelope : incomeEnvelope;
    if (isExpense && !selectedEnvelope) return;

    const now = new Date();
    const newTransaction = {
      id: String(Date.now()),
      title: title.trim(),
      amount: parsedAmount,
      date: now.toLocaleDateString(),
      month: currentMonth,
      envelopeId: linkedEnvelope ? linkedEnvelope.id : null,
      envelopeName: linkedEnvelope ? linkedEnvelope.name : null,
      receiptUri,
    };
    setMonthData((currentData) => {
      const month = currentData[currentMonth];
      return {
        ...currentData,
        [currentMonth]: {
          ...month,
          envelopes: linkedEnvelope
            ? month.envelopes.map((envelope) => {
                if (envelope.id !== linkedEnvelope.id) return envelope;
                const isEmergencyReserve = month.emergencyMode === 'reserve'
                  && isEmergencyEnvelope(envelope);
                const balanceChange = isExpense
                  ? (isEmergencyReserve ? -Math.abs(parsedAmount) : Math.abs(parsedAmount))
                  : Math.abs(parsedAmount);
                return { ...envelope, balance: envelope.balance + balanceChange };
              })
            : month.envelopes,
          transactions: [newTransaction, ...month.transactions],
        },
      };
    });
  };

  const assignTransactionEnvelope = (transactionId, envelopeId) => {
    const transaction = transactions.find((item) => item.id === transactionId);
    const envelope = envelopes.find((item) => item.id === envelopeId);
    const isEmergencyReserve = emergencyMode === 'reserve'
      && isEmergencyEnvelope(envelope);
    const canAssignIncome = transaction && transaction.amount > 0 && isEmergencyReserve;
    if (
      !transaction
      || (transaction.amount >= 0 && !canAssignIncome)
      || transaction.envelopeId
      || !envelope
    ) return;

    setMonthData((currentData) => {
      const month = currentData[selectedMonth];
      const currentTransaction = month.transactions.find((item) => item.id === transactionId);
      const currentCanAssignIncome = currentTransaction
        && currentTransaction.amount > 0
        && month.emergencyMode === 'reserve'
        && isEmergencyEnvelope(envelope);
      if (
        !currentTransaction
        || (currentTransaction.amount >= 0 && !currentCanAssignIncome)
        || currentTransaction.envelopeId
      ) {
        return currentData;
      }

      const balanceChange = currentTransaction.amount < 0 && month.emergencyMode === 'reserve'
        && isEmergencyEnvelope(envelope)
        ? -Math.abs(currentTransaction.amount)
        : Math.abs(currentTransaction.amount);
      return {
        ...currentData,
        [selectedMonth]: {
          ...month,
          envelopes: month.envelopes.map((item) => (
            item.id === envelopeId
              ? { ...item, balance: item.balance + balanceChange }
              : item
          )),
          transactions: month.transactions.map((item) => (
            item.id === transactionId
              ? { ...item, envelopeId: envelope.id, envelopeName: envelope.name }
              : item
          )),
        },
      };
    });
  };

  const updateTransaction = (transactionId, changes) => {
    if (
      !changes
      || typeof changes.title !== 'string'
      || typeof changes.date !== 'string'
      || !['Income', 'Expense'].includes(changes.type)
    ) return;
    const parsedAmount = Number(changes.amount);
    if (
      !changes.title.trim()
      || !Number.isFinite(parsedAmount)
      || parsedAmount <= 0
      || !/^\d{4}-\d{2}-\d{2}$/.test(changes.date)
    ) return;
    const [year, monthNumber, day] = changes.date.split('-').map(Number);
    const updatedDate = new Date(year, monthNumber - 1, day);
    if (
      updatedDate.getFullYear() !== year
      || updatedDate.getMonth() !== monthNumber - 1
      || updatedDate.getDate() !== day
      || getMonthKey(updatedDate) !== selectedMonth
    ) return;

    setMonthData((currentData) => {
      const month = currentData[selectedMonth];
      const transaction = month.transactions.find((item) => item.id === transactionId);
      if (!transaction) return currentData;

      const selectedEnvelope = month.envelopes.find((envelope) => (
        envelope.id === changes.envelopeId
      ));
      if (changes.type === 'Expense' && !selectedEnvelope) return currentData;
      const linkedEnvelope = changes.type === 'Expense'
        ? selectedEnvelope
        : (month.emergencyMode === 'reserve' && isEmergencyEnvelope(selectedEnvelope)
            ? selectedEnvelope
            : null);
      const previousEnvelope = month.envelopes.find((envelope) => (
        envelope.id === transaction.envelopeId
      ));
      const signedAmount = changes.type === 'Expense' ? -parsedAmount : parsedAmount;
      const nextTransaction = {
        ...transaction,
        title: changes.title.trim(),
        amount: signedAmount,
        date: updatedDate.toLocaleDateString(),
        month: selectedMonth,
        envelopeId: linkedEnvelope ? linkedEnvelope.id : null,
        envelopeName: linkedEnvelope ? linkedEnvelope.name : null,
        receiptUri: typeof changes.receiptUri === 'string' ? changes.receiptUri : (transaction.receiptUri || null),
      };
      const getBalanceChange = (item, envelope) => {
        if (!envelope) return 0;
        if (month.emergencyMode === 'reserve' && isEmergencyEnvelope(envelope)) {
          return item.amount < 0 ? -Math.abs(item.amount) : Math.abs(item.amount);
        }
        return item.amount < 0 ? Math.abs(item.amount) : 0;
      };
      const previousBalanceChange = getBalanceChange(transaction, previousEnvelope);
      const nextBalanceChange = getBalanceChange(nextTransaction, linkedEnvelope);
      return {
        ...currentData,
        [selectedMonth]: {
          ...month,
          envelopes: month.envelopes.map((envelope) => {
            const previousChange = envelope.id === transaction.envelopeId
              ? previousBalanceChange
              : 0;
            const nextChange = linkedEnvelope && envelope.id === linkedEnvelope.id
              ? nextBalanceChange
              : 0;
            return previousChange || nextChange
              ? { ...envelope, balance: envelope.balance - previousChange + nextChange }
              : envelope;
          }),
          transactions: month.transactions.map((item) => (
            item.id === transactionId
              ? nextTransaction
              : item
          )),
        },
      };
    });
  };

  const deleteTransaction = (transactionId) => {
    setMonthData((currentData) => {
      const month = currentData[selectedMonth];
      if (!month) return currentData;
      const transaction = month.transactions.find((item) => item.id === transactionId);
      if (!transaction) return currentData;

      const envelope = month.envelopes.find((item) => item.id === transaction.envelopeId);
      let envelopes = month.envelopes;
      if (envelope) {
        const isEmergencyReserve = month.emergencyMode === 'reserve'
          && isEmergencyEnvelope(envelope);
        const balanceChange = isEmergencyReserve
          ? (transaction.amount < 0 ? Math.abs(transaction.amount) : -transaction.amount)
          : (transaction.amount < 0 ? -Math.abs(transaction.amount) : 0);
        envelopes = month.envelopes.map((item) => (
          item.id === envelope.id
            ? { ...item, balance: item.balance + balanceChange }
            : item
        ));
      }

      return {
        ...currentData,
        [selectedMonth]: {
          ...month,
          envelopes,
          transactions: month.transactions.filter((item) => item.id !== transactionId),
        },
      };
    });
  };

  const updateEnvelope = (id, name, goal, startingBalance = goal) => {
    if (typeof name !== 'string' || String(goal).trim() === '') return;
    const trimmedName = name.trim();
    const parsedGoal = Number(goal);
    const parsedStartingBalance = Number(startingBalance);
    if (
      !trimmedName
      || !Number.isFinite(parsedGoal)
      || parsedGoal < 0
      || !Number.isFinite(parsedStartingBalance)
      || parsedStartingBalance < 0
    ) return;

    setMonthData((currentData) => {
      const month = currentData[selectedMonth];
      if (!month || month.envelopes.some(
        (envelope) => envelope.id !== id && envelope.name.toLowerCase() === trimmedName.toLowerCase(),
      )) return currentData;

      return {
        ...currentData,
        [selectedMonth]: {
          ...month,
          envelopes: month.envelopes.map((envelope) => (
            envelope.id === id
              ? {
                  ...envelope,
                  name: trimmedName,
                  goal: parsedGoal,
                  startingBalance: parsedStartingBalance,
                  funded: isEmergencyEnvelope(envelope)
                    ? envelope.funded
                    : parsedStartingBalance,
                }
              : envelope
          )),
          transactions: month.transactions.map((transaction) => (
            transaction.envelopeId === id
              ? { ...transaction, envelopeName: trimmedName }
              : transaction
          )),
        },
      };
    });
  };

  const addEnvelope = (name, goal, startingBalance = goal) => {
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    const parsedGoal = Number(goal);
    const parsedStartingBalance = Number(startingBalance);
    if (
      !trimmedName
      || !Number.isFinite(parsedGoal)
      || parsedGoal < 0
      || !Number.isFinite(parsedStartingBalance)
      || parsedStartingBalance < 0
    ) return false;

    let wasAdded = false;
    setMonthData((currentData) => {
      const month = currentData[selectedMonth];
      if (!month) return currentData;
      if (month.envelopes.some(
        (envelope) => envelope.name.toLowerCase() === trimmedName.toLowerCase(),
      )) return currentData;

      const id = `envelope-${Date.now()}`;
      wasAdded = true;
      return {
        ...currentData,
        [selectedMonth]: {
          ...month,
          envelopes: [
            ...month.envelopes,
            {
              id,
              name: trimmedName,
              goal: parsedGoal,
              startingBalance: parsedStartingBalance,
              funded: parsedStartingBalance,
              balance: 0,
            },
          ],
        },
      };
    });
    return true;
  };

  const deleteEnvelope = (id) => {
    if (id === EMERGENCY_ENVELOPE_ID) return false;
    let wasDeleted = false;
    setMonthData((currentData) => {
      const month = currentData[selectedMonth];
      if (!month || !month.envelopes.some((envelope) => envelope.id === id)) return currentData;

      wasDeleted = true;
      return {
        ...currentData,
        [selectedMonth]: {
          ...month,
          envelopes: month.envelopes.filter((envelope) => envelope.id !== id),
          transactions: month.transactions.map((transaction) => (
            transaction.envelopeId === id
              ? { ...transaction, envelopeId: null, envelopeName: null }
              : transaction
          )),
        },
      };
    });
    return true;
  };

  const fundEnvelope = (id, amount) => {
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return false;

    setMonthData((currentData) => {
      const month = currentData[selectedMonth];
      if (!month || !month.envelopes.some((envelope) => envelope.id === id)) return currentData;
      return {
        ...currentData,
        [selectedMonth]: {
          ...month,
          envelopes: month.envelopes.map((envelope) => (
            envelope.id === id
              ? {
                  ...envelope,
                  funded: (envelope.funded ?? envelope.startingBalance ?? envelope.goal ?? 0)
                    + parsedAmount,
                }
              : envelope
          )),
        },
      };
    });
    return true;
  };

  const setRolloverMode = (rolloverMode) => {
    if (!['reset', 'carry'].includes(rolloverMode)) return;
    setMonthData((currentData) => (
      currentData[selectedMonth]
        ? {
            ...currentData,
            [selectedMonth]: {
              ...currentData[selectedMonth],
              rolloverMode,
            },
          }
        : currentData
    ));
  };

  const addRecurringTransaction = (title, amount, type, envelopeId, dayOfMonth) => {
    const parsedAmount = Number(amount);
    const parsedDay = Number(dayOfMonth);
    if (
      !title.trim()
      || !Number.isFinite(parsedAmount)
      || parsedAmount <= 0
      || !['Income', 'Expense'].includes(type)
      || !Number.isInteger(parsedDay)
      || parsedDay < 1
      || parsedDay > 28
    ) return false;
    const envelope = envelopes.find((item) => item.id === envelopeId);
    if (type === 'Expense' && !envelope) return false;

    setRecurringTransactions((current) => [
      ...current,
      {
        id: `recurring-${Date.now()}`,
        title: title.trim(),
        amount: parsedAmount,
        type,
        envelopeId: type === 'Expense' || (type === 'Income' && isEmergencyEnvelope(envelope))
          ? envelopeId
          : null,
        dayOfMonth: parsedDay,
        active: true,
        lastPostedMonth: null,
      },
    ]);
    return true;
  };

  const updateRecurringTransaction = (id, changes) => {
    setRecurringTransactions((current) => current.map((item) => (
      item.id === id
        ? { ...item, ...changes, title: typeof changes.title === 'string' ? changes.title.trim() : item.title }
        : item
    )));
  };

  const deleteRecurringTransaction = (id) => {
    setRecurringTransactions((current) => current.filter((item) => item.id !== id));
  };

  const postRecurringTransactions = () => {
    const today = new Date();
    const day = today.getDate();
    setMonthData((currentData) => {
      const monthKey = getMonthKey(today);
      let month = currentData[monthKey];
      if (!month) return currentData;
      let nextTransactions = [...month.transactions];
      let nextEnvelopes = [...month.envelopes];

      recurringTransactions.forEach((item) => {
        if (!item.active || item.lastPostedMonth === monthKey || day < item.dayOfMonth) return;
        const signedAmount = item.type === 'Expense' ? -item.amount : item.amount;
        const envelope = nextEnvelopes.find((candidate) => candidate.id === item.envelopeId);
        const transaction = {
          id: `recurring-post-${item.id}-${monthKey}`,
          title: item.title,
          amount: signedAmount,
          date: today.toLocaleDateString(),
          month: monthKey,
          envelopeId: envelope ? envelope.id : null,
          envelopeName: envelope ? envelope.name : null,
          recurringId: item.id,
        };
        nextTransactions = [transaction, ...nextTransactions];
        if (envelope) {
          nextEnvelopes = nextEnvelopes.map((candidate) => (
            candidate.id === envelope.id
              ? {
                  ...candidate,
                  balance: candidate.balance + (
                    item.type === 'Expense'
                      ? (month.emergencyMode === 'reserve' && isEmergencyEnvelope(candidate)
                        ? -item.amount
                        : item.amount)
                      : item.amount
                  ),
                }
              : candidate
          ));
        }
      });

      setRecurringTransactions((current) => current.map((item) => (
        item.active
        && item.lastPostedMonth !== monthKey
        && day >= item.dayOfMonth
          ? { ...item, lastPostedMonth: monthKey }
          : item
      )));

      return {
        ...currentData,
        [monthKey]: {
          ...month,
          envelopes: nextEnvelopes,
          transactions: nextTransactions,
        },
      };
    });
  };

  const getTotalBalance = () => transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const getTotalIncome = () => transactions.reduce(
    (sum, transaction) => sum + (transaction.amount > 0 ? transaction.amount : 0),
    0,
  );
  const getTotalExpenses = () => transactions.reduce(
    (sum, transaction) => sum + (transaction.amount < 0 ? Math.abs(transaction.amount) : 0),
    0,
  );
  const spendingEnvelopes = envelopes.filter(
    (envelope) => !isEmergencyEnvelope(envelope),
  );
  const getMonthlyBudget = () => spendingEnvelopes.reduce((sum, envelope) => sum + envelope.goal, 0);
  const getRemaining = () => getMonthlyBudget() - spendingEnvelopes.reduce(
    (sum, envelope) => sum + envelope.balance,
    0,
  );

  const createJsonBackup = () => JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    monthData,
    recurringTransactions,
  }, null, 2);

  const restoreJsonBackup = (jsonText) => {
    try {
      const backup = JSON.parse(jsonText);
      if (!backup || typeof backup.monthData !== 'object') return false;
      const restored = validateMonthData(backup.monthData);
      setMonthData(restored);
      if (Array.isArray(backup.recurringTransactions)) {
        setRecurringTransactions(backup.recurringTransactions);
      }
      return true;
    } catch (error) {
      console.error('Error restoring budget backup:', error);
      return false;
    }
  };

  const createCsvBackup = () => {
    const rows = [['Month', 'Description', 'Type', 'Amount', 'Envelope', 'Date']];
    Object.entries(monthData).forEach(([monthKey, data]) => {
      data.transactions.forEach((transaction) => {
        rows.push([
          monthKey,
          transaction.title,
          transaction.amount >= 0 ? 'Income' : 'Expense',
          String(Math.abs(transaction.amount)),
          transaction.envelopeName || '',
          transaction.date,
        ]);
      });
    });
    const escapeCsv = (value) => `"${String(value).replace(/"/g, '""')}"`;
    return rows.map((row) => row.map(escapeCsv).join(',')).join('\n');
  };

  const updateCloudSettings = (changes) => {
    setCloudSettings((current) => ({
      ...current,
      ...changes,
    }));
  };

  return (
    <BudgetContext.Provider value={{
      envelopes,
      transactions,
      emergencyMode,
      selectedMonth,
      monthOptions,
      rolloverMode,
      selectMonth,
      addTransaction,
      assignTransactionEnvelope,
      updateTransaction,
      deleteTransaction,
      updateEnvelope,
      addEnvelope,
      deleteEnvelope,
      fundEnvelope,
      setRolloverMode,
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
      getTotalBalance,
      getTotalIncome,
      getTotalExpenses,
      getMonthlyBudget,
      getRemaining,
    }}>
      {children}
    </BudgetContext.Provider>
  );
};

export const useBudget = () => {
  const context = useContext(BudgetContext);
  if (!context) {
    throw new Error('useBudget must be used within BudgetProvider');
  }
  return context;
};
