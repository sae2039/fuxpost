/** @file RootNavigator.tsx — Root stack (tabs, letter card, processing, reply, new letter, editor, sent) and the bottom tabs. */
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
import { ReplyScreen } from '../screens/ReplyScreen';
import { NewLetterScreen } from '../screens/NewLetterScreen';
import { EditorScreen } from '../screens/EditorScreen';
import { SentScreen } from '../screens/SentScreen';
import { AiConnectScreen } from '../screens/AiConnectScreen';
import { FuxiGalleryScreen } from '../screens/FuxiGalleryScreen';
import { ScanScreen } from '../screens/ScanScreen';
import { SentLetterScreen } from '../screens/SentLetterScreen';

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
 * Root stack; every screen above the tabs covers the tab bar.
 */
export const RootNavigator = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Tabs" component={MainTabs} />
    <Stack.Screen name="Letter" component={LetterScreen} />
    <Stack.Screen name="Scan" component={ScanScreen} />
    <Stack.Screen name="Processing" component={ProcessingScreen} options={{ gestureEnabled: false }} />
    <Stack.Screen name="Reply" component={ReplyScreen} />
    <Stack.Screen name="NewLetter" component={NewLetterScreen} />
    <Stack.Screen name="Editor" component={EditorScreen} />
    <Stack.Screen name="Sent" component={SentScreen} options={{ gestureEnabled: false }} />
    <Stack.Screen name="SentLetter" component={SentLetterScreen} />
    <Stack.Screen name="AiConnect" component={AiConnectScreen} />
    <Stack.Screen name="FuxiGallery" component={FuxiGalleryScreen} />
  </Stack.Navigator>
);
