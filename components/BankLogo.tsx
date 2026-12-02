import React from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import { Landmark } from 'lucide-react-native';
import { useTheme } from '../theme/useTheme';

type Bank = { match: RegExp; name: string; logo: ImageSourcePropType; aspect: number };

const BANKS: Bank[] = [
  { match: /\bmcb\b/i, name: 'MCB Bank', logo: require('../assets/banks/mcb.png'), aspect: 173 / 144 },
  { match: /meezan/i, name: 'Meezan Bank', logo: require('../assets/banks/meezan.png'), aspect: 1 },
];

const known = (raw: string) => BANKS.find((b) => b.match.test(raw));

export function bankDisplayName(raw: string): string {
  const bank = known(raw);
  if (bank) return bank.name;
  const name = raw.replace(/\s+(ltd\.?|limited)$/i, '').trim();
  return name === name.toUpperCase() ? name.toLowerCase().replace(/(^|\s)([a-z])/g, (_, s: string, c: string) => s + c.toUpperCase()) : name;
}

const BADGE = 36;
const MARK = 28;

export function BankBadge({ name }: { name: string }) {
  const { colors } = useTheme();
  const bank = known(name);
  return (
    <View
      className={`items-center justify-center border border-border ${bank ? 'bg-white' : 'bg-surface-2'}`}
      style={{ width: BADGE, height: BADGE, borderRadius: 10, borderCurve: 'continuous' }}
    >
      {bank ? (
        <Image
          source={bank.logo}
          style={bank.aspect >= 1 ? { width: MARK, height: MARK / bank.aspect } : { width: MARK * bank.aspect, height: MARK }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Landmark size={18} color={colors.muted} />
      )}
    </View>
  );
}
