/** @file jest.config.js — Jest setup: one project for the React Native app, one for the Node AI proxy. */

const fs = require('fs');
const path = require('path');

const appProject = {
  displayName: 'app',
  preset: 'jest-expo',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx'],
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
