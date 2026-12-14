import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, fontSize, radius, BOTTOM_BAR_HEIGHT } from '@/lib/theme';
import { Icon, type IconName } from '@/components/Icon';

/**
 * Height of the pressable part of the bar, before the system inset is added.
 * iOS is shorter because its home indicator supplies most of the extra room.
 */
const BAR_HEIGHT = Platform.select({ ios: 50, default: BOTTOM_BAR_HEIGHT }) as number;

/**
 * Bottom tabs rather than a drawer.
 *
 * Two reasons beyond the obvious one-tap-instead-of-two: the destinations are
 * always visible, and — critically for this app — there is no edge-swipe
 * gesture left to compete with the reader's swipe-between-hymns.
 */
export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  /**
   * The selected tab is marked by a pill behind its icon as well as by colour,
   * so it reads the same to someone who cannot tell the accent from grey.
   */
  const icon = (name: IconName) => {
    function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
      return (
        <View
          style={[styles.indicator, focused && { backgroundColor: colors.accentSoft }]}
        >
          <Icon
            name={name}
            size={22}
            color={String(color)}
            filled={focused && name === 'heart'}
          />
        </View>
      );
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
          //
          // The bar must grow by the bottom safe-area inset and pad it out.
          // The app draws edge to edge, so the system navigation bar sits on
          // top of this one; a fixed height put the tabs underneath the phone's
          // back and home buttons, where the presses never reached them.
          height: BAR_HEIGHT + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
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
  indicator: {
    width: 56,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
