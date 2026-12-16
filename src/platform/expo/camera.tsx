/** @file camera.tsx — Live camera preview (expo-camera) without any own controls; the scan screen draws its themed frame and shutter around it. */
import React, { useRef } from 'react';
import { StyleSheet } from 'react-native';
import { CameraView, Camera } from 'expo-camera';
import type { CameraPort } from '../ports';
import { UserError } from '../../domain/userError';

const JPEG_QUALITY = 0.85;

/**
 * Preview filling its parent; hands the shutter to the screen once the camera is ready.
 * @param props onReady receives the capture function.
 */
const PreviewView = ({ onReady }: { onReady: (capture: () => Promise<string>) => void }) => {
  const ref = useRef<CameraView>(null);

  /** Takes one photo and returns its file path. */
  const capture = async (): Promise<string> => {
    const photo = await ref.current?.takePictureAsync({ quality: JPEG_QUALITY });
    if (!photo) throw new UserError('error.cameraNotReady');
    return photo.uri;
  };

  return <CameraView ref={ref} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => onReady(capture)} />;
};

/** Real camera. */
export const expoCamera: CameraPort = {
  /** Asks for camera access. */
  async requestPermission() {
    return (await Camera.requestCameraPermissionsAsync()).granted;
  },
  View: PreviewView,
};
