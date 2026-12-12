/** @file jest.config.js — Jest setup: one project for the React Native app, one for the Node AI proxy. */

const fs = require('fs');
const path = require('path');

const appProject = {
  displayName: 'app',
  preset: 'jest-expo',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx'],
  // jest-expo's list plus the ESM-only crypto packages (@noble, @scure), which babel must transform.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|@noble/.*|@scure/.*))',
  ],
};

const proxyProject = {
  displayName: 'proxy',
  testEnvironment: 'node',
  roots: ['<rootDir>/proxy'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  transform: { '^.+\\.[jt]sx?$': 'babel-jest' },
};

module.exports = {
  projects: fs.existsSync(path.join(__dirname, 'proxy')) ? [appProject, proxyProject] : [appProject],
};
