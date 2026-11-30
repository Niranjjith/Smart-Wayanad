import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'pages/splash_page.dart';
import 'services/app_appearance.dart';
import 'services/app_language.dart';
import 'theme/app_mobile_theme.dart';

/// Smart Wayanad — mobile-first Material 3 theme and entry.

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Future.wait([
    AppLanguage.instance.load(),
    AppAppearance.instance.load(),
  ]);
  runApp(const SmartWayanadApp());
}

/// Slightly softer, mobile-friendly scrolling on all platforms.
class _MobileScrollBehavior extends MaterialScrollBehavior {
  @override
  ScrollPhysics getScrollPhysics(BuildContext context) {
    return const BouncingScrollPhysics(parent: AlwaysScrollableScrollPhysics());
  }

  @override
  Set<PointerDeviceKind> get dragDevices => {
        PointerDeviceKind.touch,
        PointerDeviceKind.mouse,
        PointerDeviceKind.stylus,
        PointerDeviceKind.trackpad,
      };
}

class SmartWayanadApp extends StatelessWidget {
  const SmartWayanadApp({super.key});

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: AppLanguage.instance,
      builder: (context, _) => AnimatedBuilder(
        animation: AppAppearance.instance,
        builder: (context, _) => MaterialApp(
          title: 'Smart Wayanad',
          locale: AppLanguage.instance.locale,
          supportedLocales: const [Locale('en'), Locale('ml')],
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          debugShowCheckedModeBanner: false,
          theme: AppMobileTheme.light(),
          darkTheme: AppMobileTheme.dark(),
          themeMode: AppAppearance.instance.themeMode,
          scrollBehavior: _MobileScrollBehavior(),
          home: const SplashPage(),
          routes: {
            '/splash': (_) => const SplashPage(),
          },
        ),
      ),
    );
  }
}
