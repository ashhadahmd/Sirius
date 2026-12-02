import { useEffect, useState } from 'react';
import { useNavigation } from 'expo-router';

export function useAfterTransition(fallbackMs = 450): boolean {
  const navigation = useNavigation();
  const [done, setDone] = useState(false);

  useEffect(() => {
    const finish = () => setDone(true);
    const unsubscribe = (navigation.addListener as (event: string, cb: () => void) => () => void)('transitionEnd', finish);
    const timer = setTimeout(finish, fallbackMs);
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [navigation, fallbackMs]);

  return done;
}
