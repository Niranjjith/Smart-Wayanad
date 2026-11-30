import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

class AppAppearance extends ChangeNotifier {
  AppAppearance._();

  static final AppAppearance instance = AppAppearance._();

  static const _preferenceKey = 'themeMode';
  ThemeMode _themeMode = ThemeMode.light;

  ThemeMode get themeMode => _themeMode;
  bool get isDark => _themeMode == ThemeMode.dark;

  Future<void> load() async {
    final preferences = await SharedPreferences.getInstance();
    _themeMode = preferences.getString(_preferenceKey) == 'dark'
        ? ThemeMode.dark
        : ThemeMode.light;
  }

  Future<void> setThemeMode(ThemeMode themeMode) async {
    if (themeMode != ThemeMode.light && themeMode != ThemeMode.dark) {
      throw ArgumentError.value(
          themeMode, 'themeMode', 'Must be light or dark');
    }

    if (_themeMode != themeMode) {
      _themeMode = themeMode;
      notifyListeners();
    }

    final preferences = await SharedPreferences.getInstance();
    await preferences.setString(
      _preferenceKey,
      themeMode == ThemeMode.dark ? 'dark' : 'light',
    );
  }
}
