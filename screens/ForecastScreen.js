import React from 'react';
import { View, Text, StyleSheet, FlatList, SafeAreaView } from 'react-native';
import { useBudget } from '../context/BudgetContext';
import MonthSelector from '../components/MonthSelector';
import AppBackground from '../components/AppBackground';

export default function ForecastScreen() {
  const {
    transactions,
    getTotalBalance,
    getTotalIncome,
    getTotalExpenses,
    getRemaining,
    selectedMonth,
    monthOptions,
    selectMonth,
  } = useBudget();

  const today = new Date();
  const remainingDays = Math.max(
    new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate(),
    1,
  );
  const elapsedDays = Math.max(today.getDate(), 1);
  const averageDailySpending = getTotalExpenses() / elapsedDays;
  const safeToSpend = getRemaining() / remainingDays;

  const liveForecastItems = [
    { id: '1', label: 'Deposits this month', value: `+$${getTotalIncome().toLocaleString()}` },
    { id: '2', label: 'Withdrawals this month', value: `-$${getTotalExpenses().toLocaleString()}` },
    { id: '3', label: 'Net cash flow', value: `${getTotalBalance() >= 0 ? '+' : '-'}$${Math.abs(getTotalBalance()).toLocaleString()}` },
    { id: '4', label: 'Budget remaining', value: `${getRemaining() >= 0 ? '+' : '-'}$${Math.abs(getRemaining()).toLocaleString()}` },
    { id: '5', label: 'Average daily withdrawals', value: `-$${averageDailySpending.toLocaleString(undefined, { maximumFractionDigits: 2 })}` },
    { id: '6', label: 'Safe to spend per day', value: `${safeToSpend >= 0 ? '+' : '-'}$${Math.abs(safeToSpend).toLocaleString(undefined, { maximumFractionDigits: 2 })}` },
  ];
  const weeklySpending = Array.from({ length: 5 }, (_, index) => ({
    id: `week-${index + 1}`,
    label: `Week ${index + 1}`,
    value: 0,
  }));
  transactions.forEach((transaction) => {
    if (transaction.amount >= 0) return;
    const transactionDate = new Date(transaction.date);
    if (Number.isNaN(transactionDate.getTime())) return;
    const week = Math.min(Math.ceil(transactionDate.getDate() / 7), weeklySpending.length);
    weeklySpending[week - 1].value += Math.abs(transaction.amount);
  });
  const maxWeeklySpending = Math.max(...weeklySpending.map((week) => week.value), 1);

  return (
    <AppBackground>
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Forecast</Text>
        <Text style={styles.subtitle}>Monthly totals and budget for the selected month.</Text>
        <MonthSelector
          months={monthOptions}
          selectedMonth={selectedMonth}
          onSelectMonth={selectMonth}
        />

        <View style={styles.summaryCard}>
          {liveForecastItems.map((item) => (
            <View key={item.id} style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{item.label}</Text>
              <Text style={styles.summaryValue}>{item.value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.trendCard}>
          <Text style={styles.trendTitle}>Weekly withdrawals</Text>
          {getTotalExpenses() === 0 ? (
            <Text style={styles.emptyState}>No withdrawals for this month yet.</Text>
          ) : (
            <FlatList
              data={weeklySpending}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <View style={styles.trendRow}>
                  <Text style={styles.trendLabel}>{item.label}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${(item.value / maxWeeklySpending) * 100}%` }]} />
                  </View>
                  <Text style={styles.trendValue}>${item.value.toLocaleString()}</Text>
                </View>
              )}
            />
          )}
        </View>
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
  summaryCard: {
    margin: 20,
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    shadowColor: '#22c55e',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ecfdf5',
  },
  summaryLabel: {
    color: '#475569',
    fontSize: 15,
  },
  summaryValue: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
  },
  trendCard: {
    marginHorizontal: 20,
    marginTop: 10,
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#dcfce7',
    shadowColor: '#22c55e',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  trendTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 14,
    color: '#0f172a',
  },
  emptyState: {
    color: '#64748b',
    paddingVertical: 8,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  trendLabel: {
    width: 80,
    color: '#334155',
    fontWeight: '700',
  },
  barTrack: {
    flex: 1,
    height: 10,
    backgroundColor: '#d1fae5',
    borderRadius: 999,
    marginHorizontal: 12,
  },
  barFill: {
    height: 10,
    backgroundColor: '#22c55e',
    borderRadius: 999,
  },
  trendValue: {
    width: 60,
    color: '#0f172a',
    fontWeight: '800',
    textAlign: 'right',
  },
});
