import React, { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { ChevronRight, ExternalLink, type LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../theme/useTheme';
import { PressableScale } from './PressableScale';
import { SurfaceCard } from './SurfaceCard';

/** Small uppercase heading above a grouped card. */
export function SectionLabel({ children }: { children: string }) {
  return <Text className="text-subtle text-xs font-semibold uppercase tracking-wider px-1 mb-2">{children}</Text>;
}

export function GroupedCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <SurfaceCard className={className}>
      {rows.map((row, index) => (
        <Fragment key={row.key ?? index}>
          {index > 0 && <View className="h-px bg-border ml-[64px]" />}
          {row}
        </Fragment>
      ))}
    </SurfaceCard>
  );
}

type ListRowProps = {
  icon: LucideIcon;
  title: string;
  /** Secondary line under the title. */
  subtitle?: string;
  onPress?: () => void;
  /** Chevron for in-app navigation, external for links that leave the app. */
  trailing?: 'chevron' | 'external' | 'none';
  destructive?: boolean;
  /** Small muted pill on the right, e.g. "Soon". */
  badge?: string;
  accessory?: ReactNode;
  accessibilityLabel?: string;
};

export function ListRow({ icon: Icon, title, subtitle, onPress, trailing = onPress ? 'chevron' : 'none', destructive, badge, accessory, accessibilityLabel }: ListRowProps) {
  const { colors } = useTheme();
  const tint = destructive ? colors.danger : colors.muted;

  const content = (
    <View className="flex-row items-center px-4 py-3 min-h-[60px]">
      <View className="w-9 h-9 rounded-[10px] bg-surface-2 items-center justify-center mr-3" style={{ borderCurve: 'continuous' }}>
        <Icon size={18} color={tint} />
      </View>
      <View className="flex-1 mr-2">
        <Text className={`text-[15px] font-medium ${destructive ? 'text-danger' : 'text-foreground'}`} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text className="text-muted text-[13px] mt-0.5" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {badge ? (
        <View className="rounded-full bg-surface-2 border border-border px-2 py-0.5 mr-1">
          <Text className="text-subtle text-[11px] font-semibold">{badge}</Text>
        </View>
      ) : null}
      {accessory}
      {trailing === 'chevron' && <ChevronRight size={18} color={colors.subtle} />}
      {trailing === 'external' && <ExternalLink size={16} color={colors.subtle} />}
    </View>
  );

  if (accessory) return content;
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}: ${subtitle}` : title)}>
        {content}
      </View>
    );
  }
  return (
    <PressableScale onPress={onPress} scaleTo={0.985} accessibilityLabel={accessibilityLabel ?? title}>
      {content}
    </PressableScale>
  );
}
