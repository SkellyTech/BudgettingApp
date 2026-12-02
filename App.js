import 'react-native-gesture-handler';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { BudgetProvider } from './context/BudgetContext';
import DashboardScreen from './screens/DashboardScreen';
import EnvelopesScreen from './screens/EnvelopesScreen';
import TransactionsScreen from './screens/TransactionsScreen';
import ForecastScreen from './screens/ForecastScreen';
import SettingsScreen from './screens/SettingsScreen';

const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <BudgetProvider>
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              backgroundColor: '#0f172a',
              borderTopColor: '#1e293b',
              height: 76,
              paddingBottom: 8,
              paddingTop: 8,
            },
            tabBarActiveTintColor: '#a78bfa',
            tabBarInactiveTintColor: '#cbd5e1',
            tabBarLabelStyle: {
              fontSize: 12,
              fontWeight: '700',
            },
          }}
        >
          <Tab.Screen name="Dashboard" component={DashboardScreen} />
          <Tab.Screen name="Envelopes" component={EnvelopesScreen} />
          <Tab.Screen name="Transactions" component={TransactionsScreen} />
          <Tab.Screen name="Forecast" component={ForecastScreen} />
          <Tab.Screen name="Tools" component={SettingsScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </BudgetProvider>
  );
}
