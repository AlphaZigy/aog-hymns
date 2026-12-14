import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useSettings, type ThemePreference } from '@/lib/store/settings';
import { contentMeta } from '@/lib/db/repository';
import { useRouter } from 'expo-router';
import { haptics } from '@/lib/system/haptics';
import {
  useTheme,
  space,
  radius,
  readingSizes,
  CONTENT_MAX_WIDTH,
  READING_LINE_HEIGHT,
  type ReadingSize,
} from '@/lib/theme';
import { AppBar } from '@/components/AppBar';
import { Touchable } from '@/components/Touchable';
import { Text } from '@/components/Text';
import { Icon, type IconName } from '@/components/Icon';

const READING_LABELS: Record<ReadingSize, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  xlarge: 'Extra large',
};

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'system', label: 'System', icon: 'sliders' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
];

/**
 * app.json's `expo.version`, as baked into this build. `eas build` bumps it on
 * every production build, and the store build number is derived from it (see
 * app.config.js), so this one number identifies the build.
 */
const VERSION = Constants.expoConfig?.version ?? '—';

export default function SettingsTab() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const s = useSettings();

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <AppBar title="Settings" />
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingLeft: space.lg + insets.left, paddingRight: space.lg + insets.right },
        ]}
      >
        {/* ---------------------------------------------------- reading --- */}
        <Section title="Reading">
          <ChoiceGroup
            label="Reading size"
            options={(Object.keys(READING_LABELS) as ReadingSize[]).map((key) => ({
              value: key,
              label: READING_LABELS[key],
            }))}
            value={s.readingSize}
            onChange={s.setReadingSize}
          />

          {/*
            The chips are all one size so every label stays legible; this is
            where the chosen size is actually shown.
          */}
          <View
            style={[styles.preview, { backgroundColor: colors.surface }]}
            accessible
            accessibilityLabel="Preview of the selected reading size"
          >
            <Text
              style={{
                fontSize: readingSizes[s.readingSize],
                lineHeight: Math.round(readingSizes[s.readingSize] * READING_LINE_HEIGHT),
              }}
            >
              Abatwana abenkosi{'\n'}Kabanazo izingozi
            </Text>
            <Text variant="small" tone="muted">
              Hymn text also follows your phone&apos;s text size setting.
            </Text>
          </View>

          <Card>
            <ToggleRow
              label="Show verse numbers"
              value={s.showVerseNumbers}
              onValueChange={s.setShowVerseNumbers}
            />
          </Card>
        </Section>

        {/* ---------------------------------------------------- display --- */}
        <Section title="Appearance">
          <ChoiceGroup
            label="Theme"
            options={THEME_OPTIONS}
            value={s.theme}
            onChange={s.setTheme}
          />
        </Section>

        {/* ---------------------------------------------------- service --- */}
        <Section title="During a service">
          <Card>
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
          </Card>
        </Section>

        {/* ------------------------------------------------------ about --- */}
        <Section title="About">
          <Card>
            {/*
              Was a mailto to one person's inbox. The website form now records
              the hymn and the verse alongside the correction, so what arrives
              can be reviewed and applied rather than retyped out of an email.
            */}
            <Touchable
              accessibilityLabel="Report a mistake in a hymn"
              accessibilityHint="Opens the correction form"
              onPress={() => router.push('/report')}
              style={styles.row}
            >
              <Icon name="flag" size={20} color={colors.accent} />
              <Text tone="accent" style={styles.rowText}>
                Report a mistake in a hymn
              </Text>
              <Icon name="chevron-right" size={18} color={colors.accent} />
            </Touchable>
            <InfoRow label="Version" value={VERSION} />
            <InfoRow label="Hymns" value={contentMeta('song_count') ?? '—'} />
          </Card>
          <Text variant="caption" tone="muted" style={styles.credit}>
            Assemblies of God Zimbabwe. Hymn texts are reproduced for use in worship.
          </Text>
        </Section>
      </ScrollView>
    </View>
  );
}

// --------------------------------------------------------------- pieces ---

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="caption" tone="faint" style={styles.sectionTitle} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}

/**
 * One rounded group of rows. Space separates the groups and a hairline inset
 * from the edge separates the rows within one, so related settings read as a
 * unit without boxing each row on its own.
 */
function Card({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

/**
 * A single choice among a few options, as a row of chips.
 *
 * The selected chip is marked by a tick as well as by its fill, so the choice
 * does not depend on telling one colour from another.
 */
function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((opt) => {
        const selected = value === opt.value;
        const icon = selected ? 'check' : opt.icon;
        return (
          <Touchable
            key={opt.value}
            accessibilityLabel={opt.label}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => {
              if (selected) return;
              haptics.select();
              onChange(opt.value);
            }}
            style={[
              styles.chip,
              {
                backgroundColor: selected ? colors.accent : colors.surface,
                borderColor: selected ? colors.accent : colors.border,
              },
            ]}
          >
            {icon ? (
              <Icon name={icon} size={16} color={selected ? colors.onAccent : colors.inkMuted} />
            ) : null}
            <Text tone={selected ? 'onAccent' : 'default'} maxFontSizeMultiplier={1.3}>
              {opt.label}
            </Text>
          </Touchable>
        );
      })}
    </View>
  );
}

/**
 * The whole row is the control, not just the switch at its end — a bigger
 * target, and what both platforms' own settings screens do.
 */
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
  const toggle = (next: boolean) => {
    haptics.select();
    onValueChange(next);
  };
  return (
    <Touchable
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => toggle(!value)}
      style={styles.row}
    >
      <View style={styles.rowText}>
        <Text>{label}</Text>
        {hint ? (
          <Text variant="small" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={toggle}
        // The row already speaks for it; announcing both would say it twice.
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={colors.surface}
      />
    </Touchable>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.rowText}>{label}</Text>
      <Text tone="muted">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingTop: space.lg,
    paddingBottom: space.xxxl,
    gap: space.xxl,
  },
  section: { gap: space.md },
  sectionTitle: { letterSpacing: 1.2, marginLeft: space.xs },
  // A credit line, not a control: smaller than the rows and set below the
  // card, so it cannot be read as a label belonging to any one of them.
  credit: { marginHorizontal: space.xs, lineHeight: 18 },
  card: { borderRadius: radius.lg, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  preview: { padding: space.lg, borderRadius: radius.lg, gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    minHeight: 56,
  },
  rowText: { flex: 1, gap: 2 },
});
