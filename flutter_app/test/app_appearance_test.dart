import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:smart_wayanad/pages/profile_page.dart';
import 'package:smart_wayanad/pages/settings_page.dart';
import 'package:smart_wayanad/services/app_appearance.dart';
import 'package:smart_wayanad/theme/app_mobile_theme.dart';

class _ThemedSettingsApp extends StatelessWidget {
  const _ThemedSettingsApp();

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: AppAppearance.instance,
      builder: (context, _) => MaterialApp(
        theme: AppMobileTheme.light(),
        darkTheme: AppMobileTheme.dark(),
        themeMode: AppAppearance.instance.themeMode,
        home: const SettingsPage(user: {}),
      ),
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('theme mode persists and dark mode uses a dark green color scheme',
      () async {
    SharedPreferences.setMockInitialValues({'themeMode': 'light'});
    await AppAppearance.instance.load();

    await AppAppearance.instance.setThemeMode(ThemeMode.dark);

    final preferences = await SharedPreferences.getInstance();
    expect(preferences.getString('themeMode'), 'dark');
    expect(AppAppearance.instance.themeMode, ThemeMode.dark);
    expect(AppMobileTheme.dark().brightness, Brightness.dark);
    expect(
      AppMobileTheme.dark().colorScheme.surface,
      const Color(0xFF111A14),
    );
    expect(
      AppMobileTheme.dark().colorScheme.onSurface,
      const Color(0xFFF4F8F5),
    );
  });

  test('system theme mode persists', () async {
    SharedPreferences.setMockInitialValues({'themeMode': 'light'});
    await AppAppearance.instance.load();

    await AppAppearance.instance.setThemeMode(ThemeMode.system);

    final preferences = await SharedPreferences.getInstance();
    expect(preferences.getString('themeMode'), 'system');
    expect(AppAppearance.instance.themeMode, ThemeMode.system);
  });

  testWidgets('settings switch updates persisted app theme immediately',
      (tester) async {
    SharedPreferences.setMockInitialValues({
      'themeMode': 'light',
      'language': 'en',
      'notifications': true,
    });
    await AppAppearance.instance.load();

    await tester.pumpWidget(const _ThemedSettingsApp());
    await tester.pumpAndSettle();

    await tester.tap(find.text('Dark'));
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    final preferences = await SharedPreferences.getInstance();
    expect(AppAppearance.instance.isDark, isTrue);
    expect(preferences.getString('themeMode'), 'dark');
  });

  testWidgets('settings can follow the device theme', (tester) async {
    SharedPreferences.setMockInitialValues({
      'themeMode': 'light',
      'language': 'en',
      'notifications': true,
    });
    await AppAppearance.instance.load();

    await tester.pumpWidget(const _ThemedSettingsApp());
    await tester.pumpAndSettle();
    await tester.tap(find.text('System'));
    await tester.pumpAndSettle();

    final preferences = await SharedPreferences.getInstance();
    expect(AppAppearance.instance.themeMode, ThemeMode.system);
    expect(preferences.getString('themeMode'), 'system');
  });

  testWidgets('profile contains only account management actions',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ProfilePage(
            user: {'name': 'Test User', 'email': 'test@example.com'}),
      ),
    );

    expect(find.text('Edit Profile'), findsOneWidget);
    expect(find.text('Settings'), findsOneWidget);
    expect(find.text('Log out'), findsOneWidget);
    expect(find.text('Quick Actions'), findsNothing);
    expect(find.text('Emergency Contacts'), findsNothing);
    expect(find.text('SOS'), findsNothing);
  });
}
