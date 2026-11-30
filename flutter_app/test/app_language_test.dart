import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:smart_wayanad/services/app_language.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('selected language updates app locale and persists', () async {
    SharedPreferences.setMockInitialValues({'language': 'en'});
    await AppLanguage.instance.load();

    await AppLanguage.instance.setLanguage('ml');

    expect(AppLanguage.instance.locale.languageCode, 'ml');
    final preferences = await SharedPreferences.getInstance();
    expect(preferences.getString('language'), 'ml');
  });

  testWidgets('changing language updates localized UI immediately', (tester) async {
    SharedPreferences.setMockInitialValues({'language': 'en'});
    await AppLanguage.instance.load();

    await tester.pumpWidget(
      AnimatedBuilder(
        animation: AppLanguage.instance,
        builder: (context, _) => MaterialApp(
          locale: AppLanguage.instance.locale,
          supportedLocales: const [Locale('en'), Locale('ml')],
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          home: Builder(
            builder: (context) => Text(AppStrings.of(context, 'settings')),
          ),
        ),
      ),
    );
    expect(find.text('Settings'), findsOneWidget);

    await AppLanguage.instance.setLanguage('ml');
    await tester.pumpAndSettle();
    expect(find.text('ക്രമീകരണങ്ങൾ'), findsOneWidget);
  });
}
