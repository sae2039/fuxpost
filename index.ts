/** @file index.ts — Registers the root component with Expo (native entry point). */
import 'react-native-gesture-handler';
import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
