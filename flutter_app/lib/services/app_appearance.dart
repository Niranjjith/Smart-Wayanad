import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

class AppAppearance extends ChangeNotifier {
  AppAppearance._();

  static final AppAppearance instance = AppAppearance._();

  static const _preferenceKey = 'themeMode';
  ThemeMode _themeMode = ThemeMode.system;

  ThemeMode get themeMode => _themeMode;
  bool get isDark => _themeMode == ThemeMode.dark;

  Future<void> load() async {
    final preferences = await SharedPreferences.getInstance();
    _themeMode = switch (preferences.getString(_preferenceKey)) {
      'light' => ThemeMode.light,
      'dark' => ThemeMode.dark,
      _ => ThemeMode.system,
    };
  }

  Future<void> setThemeMode(ThemeMode themeMode) async {
    if (themeMode != ThemeMode.light &&
        themeMode != ThemeMode.dark &&
        themeMode != ThemeMode.system) {
      throw ArgumentError.value(
        themeMode,
        'themeMode',
        'Must be light, dark, or system',
      );
    }

    if (_themeMode != themeMode) {
      _themeMode = themeMode;
      notifyListeners();
    }

    final preferences = await SharedPreferences.getInstance();
    await preferences.setString(
      _preferenceKey,
      switch (themeMode) {
        ThemeMode.light => 'light',
        ThemeMode.dark => 'dark',
        ThemeMode.system => 'system',
      },
    );
  }
}
