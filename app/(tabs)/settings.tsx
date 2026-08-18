import { Alert, Linking, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useSettings, type ThemePreference } from '@/lib/store/settings';
import { useLibrary } from '@/lib/store/library';
import { contentMeta } from '@/lib/db/repository';
import { useTheme, space, radius, readingSizes, type ReadingSize } from '@/lib/theme';
import { AppBar } from '@/components/AppBar';
import { Touchable } from '@/components/Touchable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';

const READING_LABELS: Record<ReadingSize, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  xlarge: 'Extra large',
};

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: 'sliders' | 'sun' | 'moon' }[] = [
  { value: 'system', label: 'System', icon: 'sliders' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
];

export default function SettingsTab() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useSettings();
  const clearFavourites = useLibrary((st) => st.clearFavourites);
  const clearRecents = useLibrary((st) => st.clearRecents);

  const confirmReset = () => {
    Alert.alert('Reset everything', 'This clears your favourites, recent hymns and settings.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: () => {
          s.reset();
          clearFavourites();
          clearRecents();
        },
      },
    ]);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <AppBar title="Settings" />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xxxl }]}>
        {/* ---------------------------------------------------- reading --- */}
        <Section title="Reading">
          <Text variant="small" tone="muted" style={styles.hint}>
            Hymn text also follows your phone&apos;s text size setting.
          </Text>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Reading size">
            {(Object.keys(READING_LABELS) as ReadingSize[]).map((key) => {
              const selected = s.readingSize === key;
              return (
                <Touchable
                  key={key}
                  accessibilityLabel={READING_LABELS[key]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => s.setReadingSize(key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accent : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: selected ? colors.onAccent : colors.ink,
                      fontSize: readingSizes[key] * 0.8,
                    }}
                    maxFontSizeMultiplier={1.2}
                  >
                    {READING_LABELS[key]}
                  </Text>
                </Touchable>
              );
            })}
          </View>

          <View
            style={[styles.preview, { backgroundColor: colors.surface, borderColor: colors.border }]}
            accessible
            accessibilityLabel="Preview of the selected reading size"
          >
            <Text
              style={{ color: colors.ink, fontSize: readingSizes[s.readingSize], lineHeight: readingSizes[s.readingSize] * 1.55 }}
            >
              Abatwana abenkosi{'\n'}Kabanazo izingozi
            </Text>
          </View>

          <ToggleRow
            label="Show verse numbers"
            value={s.showVerseNumbers}
            onValueChange={s.setShowVerseNumbers}
          />
        </Section>

        {/* ---------------------------------------------------- display --- */}
        <Section title="Appearance">
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Theme">
            {THEME_OPTIONS.map((opt) => {
              const selected = s.theme === opt.value;
              return (
                <Touchable
                  key={opt.value}
                  accessibilityLabel={`${opt.label} theme`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => s.setTheme(opt.value)}
                  style={[
                    styles.chip,
                    styles.chipRow,
                    {
                      backgroundColor: selected ? colors.accent : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Icon
                    name={opt.icon}
                    size={16}
                    color={selected ? colors.onAccent : colors.inkMuted}
                  />
                  <Text style={{ color: selected ? colors.onAccent : colors.ink }}>{opt.label}</Text>
                </Touchable>
              );
            })}
          </View>
        </Section>

        {/* ---------------------------------------------------- service --- */}
        <Section title="During a service">
          <ToggleRow
            label="Keep the screen awake"
            hint="Stops the screen dimming while a hymn is open."
            value={s.keepScreenOn}
            onValueChange={s.setKeepScreenOn}
          />
          {Platform.OS === 'android' ? (
            <ToggleRow
              label="Full-screen"
              hint="Hides the phone's navigation buttons. Swipe up from the bottom edge to bring them back."
              value={s.hideSystemBars}
              onValueChange={s.setHideSystemBars}
            />
          ) : null}
        </Section>

        {/* ------------------------------------------------------ about --- */}
        <Section title="About">
          <InfoRow label="Version" value={Constants.expoConfig?.version ?? '1.0.0'} />
          <InfoRow label="Hymns" value={contentMeta('song_count') ?? '—'} />
          <InfoRow label="Hymnal updated" value={contentMeta('built_at') ?? '—'} />
          <Text variant="caption" tone="muted" style={styles.credit}>
            Assemblies of God Zimbabwe. Hymn texts are reproduced for use in worship.
          </Text>
          <Touchable
            accessibilityLabel="Report a mistake in a hymn"
            onPress={() =>
              Linking.openURL(
                'mailto:alphazigara@gmail.com?subject=AOG%20Hymnal%20correction',
              ).catch(() => Alert.alert('No email app found'))
            }
            style={[styles.linkRow, { borderColor: colors.border }]}
          >
            <Text tone="accent">Report a mistake in a hymn</Text>
            <Icon name="chevron-right" size={18} color={colors.accent} />
          </Touchable>
        </Section>

        <Touchable
          accessibilityLabel="Reset everything"
          onPress={confirmReset}
          style={[styles.reset, { borderColor: colors.border }]}
        >
          <Text tone="danger">Reset everything</Text>
        </Touchable>
      </ScrollView>
    </View>
  );
}

// --------------------------------------------------------------- pieces ---

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="caption" tone="faint" style={styles.sectionTitle} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}

function ToggleRow({
  label,
  hint,
  value,
  onValueChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <View style={styles.rowText}>
        <Text>{label}</Text>
        {hint ? (
          <Text variant="caption" tone="faint">
            {hint}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <Text>{label}</Text>
      <Text tone="muted">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { padding: space.lg, gap: space.xl },
  section: { gap: space.sm },
  sectionTitle: { letterSpacing: 1.2, marginBottom: space.xs },
  hint: { marginBottom: space.xs },
  // A credit line, not a control. It sits between two rows, so it needs to be
  // visibly smaller than both and carry its own room either side — otherwise it
  // reads as a label belonging to whichever row it is nearest.
  credit: { marginTop: space.xs, marginBottom: space.md, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: { flexDirection: 'row', gap: space.sm },
  preview: {
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: space.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 2 },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  reset: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: space.sm,
  },
});
