import { useColorScheme } from 'nativewind';
import { obsidian, paper, type ColorTokens } from './tokens';

export type Theme = { isDark: boolean; colors: ColorTokens };

export function useTheme(): Theme {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  return { isDark, colors: isDark ? obsidian : paper };
}
