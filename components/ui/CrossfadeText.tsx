import React from 'react';
import { Text, View, type TextProps } from 'react-native';
import Animated from 'react-native-reanimated';
import { FADE_ENTER, FADE_EXIT } from '../../theme/motion';

type Props = Omit<TextProps, 'children'> & {
  text: string;
  className?: string;
};

export function CrossfadeText({ text, className = '', numberOfLines = 1, style, ...rest }: Props) {
  return (
    <View accessible accessibilityLabel={text} accessibilityLiveRegion="polite">
      <Text {...rest} className={className} style={[style, { opacity: 0 }]} numberOfLines={numberOfLines} importantForAccessibility="no">
        {text}
      </Text>
      <Animated.View key={text} entering={FADE_ENTER} exiting={FADE_EXIT} className="absolute inset-0" importantForAccessibility="no-hide-descendants">
        <Text {...rest} className={className} style={style} numberOfLines={numberOfLines}>
          {text}
        </Text>
      </Animated.View>
    </View>
  );
}
