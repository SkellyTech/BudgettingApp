import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useBudget } from '../context/BudgetContext';
import MonthSelector from '../components/MonthSelector';
import AppBackground from '../components/AppBackground';

const money = (value) => `$${Math.abs(value).toLocaleString()}`;

export default function DashboardScreen() {
  const {
    transactions,
    selectedMonth,
    monthOptions,
    selectMonth,
    getTotalBalance,
    getTotalIncome,
    getTotalExpenses,
    getMonthlyBudget,
    getRemaining,
  } = useBudget();

  const summary = [
    { label: 'Deposits', value: money(getTotalIncome()) },
    { label: 'Withdrawals', value: money(getTotalExpenses()) },
    { label: 'Net Balance', value: `${getTotalBalance() >= 0 ? '+' : '-'}${money(getTotalBalance())}` },
    { label: 'Monthly Budget', value: money(getMonthlyBudget()) },
    { label: 'Remaining', value: `${getRemaining() >= 0 ? '+' : '-'}${money(getRemaining())}` },
  ];

  const recentTransactions = transactions.slice(0, 3).map((item) => ({
    id: item.id,
    title: item.title,
    subtitle: item.date,
    amount: `${item.amount >= 0 ? '+' : '-'}${money(item.amount)}`,
  }));

  return (
    <AppBackground>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Dashboard</Text>
        <MonthSelector
          months={monthOptions}
          selectedMonth={selectedMonth}
          onSelectMonth={selectMonth}
        />

        <View style={styles.cardRow}>
          {summary.map((item) => (
            <View key={item.label} style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>{item.label}</Text>
              <Text style={styles.summaryValue}>{item.value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          {recentTransactions.length === 0 ? (
            <Text style={styles.emptyState}>No transactions for this month yet.</Text>
          ) : recentTransactions.map((item) => (
              <View key={item.id} style={styles.transactionItem}>
                <View>
                  <Text style={styles.transactionTitle}>{item.title}</Text>
                  <Text style={styles.transactionSubtitle}>{item.subtitle}</Text>
                </View>
                <Text style={[styles.transactionAmount, item.amount.startsWith('-') ? styles.negative : styles.positive]}>{item.amount}</Text>
              </View>
            ))}
        </View>
      </ScrollView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    paddingTop: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#f8fafc',
    marginHorizontal: 20,
    marginBottom: 16,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    marginHorizontal: 20,
    marginBottom: 24,
  },
  summaryCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e9d5ff',
    shadowColor: '#8b5cf6',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 3,
  },
  summaryLabel: {
    color: '#6b7280',
    fontSize: 13,
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0f172a',
  },
  section: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 18,
    marginHorizontal: 20,
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 14,
  },
  emptyState: {
    color: '#64748b',
    paddingVertical: 12,
  },
  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  transactionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  transactionSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '800',
  },
  positive: {
    color: '#10b981',
  },
  negative: {
    color: '#ef4444',
  },
});
