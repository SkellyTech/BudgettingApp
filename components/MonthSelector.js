import React from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function MonthSelector({ months, selectedMonth, onSelectMonth }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scrollView}
      contentContainerStyle={styles.container}
    >
      {months.map((month) => {
        const selected = month.key === selectedMonth;
        return (
          <TouchableOpacity
            key={month.key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.monthButton, selected && styles.selectedMonthButton]}
            onPress={() => onSelectMonth(month.key)}
          >
            <Text style={[styles.monthText, selected && styles.selectedMonthText]}>
              {month.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    height: 48,
    flexGrow: 0,
    flexShrink: 0,
  },
  container: {
    paddingHorizontal: 20,
    height: 48,
    alignItems: 'center',
    gap: 8,
  },
  monthButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 14,
    paddingVertical: 9,
    height: 36,
    justifyContent: 'center',
  },
  selectedMonthButton: {
    backgroundColor: '#1e293b',
    borderColor: '#1e293b',
  },
  monthText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  selectedMonthText: {
    color: '#ffffff',
  },
});
