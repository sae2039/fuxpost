/** @file RootNavigator.tsx — Root stack (tabs, letter card, processing) and the bottom tabs. */
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { RootStackParamList, TabParamList } from './types';
import { TabBar } from './TabBar';
import { HomeScreen } from '../screens/HomeScreen';
import { ArchiveScreen } from '../screens/ArchiveScreen';
import { WriteScreen } from '../screens/WriteScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { LetterScreen } from '../screens/LetterScreen';
import { ProcessingScreen } from '../screens/ProcessingScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();

/**
 * The four tabs with the custom tab bar.
 */
const MainTabs = () => (
  <Tabs.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
    <Tabs.Screen name="Home" component={HomeScreen} />
    <Tabs.Screen name="Archive" component={ArchiveScreen} />
    <Tabs.Screen name="Write" component={WriteScreen} />
    <Tabs.Screen name="Profile" component={ProfileScreen} />
  </Tabs.Navigator>
);

/**
 * Root stack; letter card and processing cover the tab bar.
 */
export const RootNavigator = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Tabs" component={MainTabs} />
    <Stack.Screen name="Letter" component={LetterScreen} />
    <Stack.Screen name="Processing" component={ProcessingScreen} options={{ gestureEnabled: false }} />
  </Stack.Navigator>
);
