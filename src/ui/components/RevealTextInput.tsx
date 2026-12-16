/** @file RevealTextInput.tsx — Plain text input that scrolls itself into view above the keyboard (search, folder name, deadline, amount). */
import React, { type ElementRef } from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import { useRevealOnFocus } from '../keyboard';

/**
 * TextInput that is scrolled into view when it gets the focus and the keyboard covers the page.
 * @param props The usual TextInput props.
 */
export const RevealTextInput = ({ onFocus, onBlur, ...rest }: TextInputProps) => {
  const reveal = useRevealOnFocus<ElementRef<typeof TextInput>>();
  return (
    <TextInput
      ref={reveal.ref}
      {...rest}
      onFocus={(e) => { reveal.onFocus(); onFocus?.(e); }}
      onBlur={(e) => { reveal.onBlur(); onBlur?.(e); }}
    />
  );
};
