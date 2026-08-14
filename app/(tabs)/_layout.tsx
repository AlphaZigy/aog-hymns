import { Tabs } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';
import { useTheme, fontSize } from '@/lib/theme';
import { Icon, type IconName } from '@/components/Icon';

/**
 * Bottom tabs rather than a drawer.
 *
 * Two reasons beyond the obvious one-tap-instead-of-two: the destinations are
 * always visible, and — critically for this app — there is no edge-swipe
 * gesture left to compete with the reader's swipe-between-hymns.
 */
export default function TabsLayout() {
  const { colors } = useTheme();

  const icon = (name: IconName) => {
    function TabIcon({ color, focused }: { color: string; focused: boolean }) {
      return <Icon name={name} size={22} color={color} filled={focused && name === 'heart'} />;
    }
    return TabIcon;
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          // Tab bars are chrome: they should not grow with the reading size.
          height: Platform.select({ ios: 84, default: 64 }),
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: fontSize.caption },
        tabBarItemStyle: styles.item,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Hymns', tabBarIcon: icon('book') }}
      />
      <Tabs.Screen
        name="songs"
        options={{ title: 'Mission', tabBarIcon: icon('music') }}
      />
      <Tabs.Screen
        name="favourites"
        options={{ title: 'Favourites', tabBarIcon: icon('heart') }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: icon('sliders') }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  item: { paddingVertical: 4 },
});
