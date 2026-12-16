/** @file RevealTextInput.tsx — Plain text input that scrolls itself into view above the keyboard (search, folder name, deadline, amount). */
import React, { type ElementRef } from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import { useRevealOnFocus } from '../keyboard';
import { useInputDirection } from '../i18n';

/**
 * TextInput that is scrolled into view when it gets the focus and the keyboard covers the page.
 * @param props The usual TextInput props and `fixedLtr` (code-like content: always left to right).
 */
export const RevealTextInput = ({ onFocus, onBlur, fixedLtr, style, ...rest }: TextInputProps & { fixedLtr?: boolean }) => {
  const reveal = useRevealOnFocus<ElementRef<typeof TextInput>>();
  const edge = useInputDirection(rest.value ?? '', { fixedLtr, keyboardType: rest.keyboardType, secureTextEntry: rest.secureTextEntry });
  return (
    <TextInput
      ref={reveal.ref}
      {...rest}
      style={[style, edge]}
      onFocus={(e) => { reveal.onFocus(); onFocus?.(e); }}
      onBlur={(e) => { reveal.onBlur(); onBlur?.(e); }}
    />
  );
};
