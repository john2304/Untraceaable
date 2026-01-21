// file for light and dark mode toggle
import React, { createContext, useContext, useState } from 'react';

const ThemeContext = createContext();

const lightTheme = {
  mode: 'light',
  background: '#F2F6F3',
  text: '#2F3E2E',
  card: '#FFFFFF',
  accent: '#9CAF88',
  border: '#C4A484',
  switchTrack: '#9CAF88',
  switchThumb: '#7D9273',
};

const darkTheme = {
  mode: 'dark',
  background: '#1E1E1E',
  text: '#F2F6F3',
  card: '#2A2A2A',
  accent: '#7D9273',
  border: '#5A4A34',
  switchTrack: '#7D9273',
  switchThumb: '#C4A484',
};

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(false);
  const theme = isDark ? darkTheme : lightTheme;

  return (
    <ThemeContext.Provider value={{ theme, isDark, setIsDark }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);