import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../services/api_service.dart';
import '../services/app_appearance.dart';
import '../services/app_language.dart';

class SettingsPage extends StatefulWidget {
  final Map user;
  const SettingsPage({super.key, required this.user});

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  bool _notifications = true;
  ThemeMode _themeMode = ThemeMode.system;
  String _language = 'en';

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  Future<void> _loadSettings() async {
    final preferences = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      _notifications = preferences.getBool('notifications') ?? true;
      _language = AppLanguage.instance.locale.languageCode;
      _themeMode = AppAppearance.instance.themeMode;
    });
  }

  Future<void> _changeLanguage(String language) async {
    setState(() => _language = language);
    await AppLanguage.instance.setLanguage(language);
    try {
      await ApiService.saveUserSettings({
        'language': language,
        'notifications': _notifications,
      });
    } catch (error) {
      if (mounted) _showSettingsError(error);
    }
  }

  Future<void> _changeTheme(ThemeMode themeMode) async {
    setState(() => _themeMode = themeMode);
    await AppAppearance.instance.setThemeMode(themeMode);
  }

  Future<void> _saveSettings() async {
    try {
      final preferences = await SharedPreferences.getInstance();
      await preferences.setBool('notifications', _notifications);
      await AppAppearance.instance.setThemeMode(_themeMode);
      await ApiService.saveUserSettings({
        'language': _language,
        'notifications': _notifications,
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(AppStrings.of(context, 'settingsSaved'))),
        );
      }
    } catch (error) {
      if (mounted) _showSettingsError(error);
    }
  }

  void _showSettingsError(Object error) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          '${AppStrings.of(context, 'settingsSyncFailed')} '
          '${error.toString().replaceFirst('Bad state: ', '')}',
        ),
        backgroundColor: Theme.of(context).colorScheme.error,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    String text(String key) => AppStrings.of(context, key);
    final colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: Text(text('settings'))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            text('settingsDescription'),
            style: Theme.of(context).textTheme.bodyLarge,
          ),
          const SizedBox(height: 20),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    text('appearance'),
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 6),
                  Text(
                    text('darkModeDescription'),
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  const SizedBox(height: 16),
                  SegmentedButton<ThemeMode>(
                    segments: [
                      ButtonSegment(
                        value: ThemeMode.light,
                        icon: const Icon(Icons.light_mode_rounded),
                        label: Text(text('lightTheme')),
                      ),
                      ButtonSegment(
                        value: ThemeMode.dark,
                        icon: const Icon(Icons.dark_mode_rounded),
                        label: Text(text('darkTheme')),
                      ),
                      ButtonSegment(
                        value: ThemeMode.system,
                        icon: const Icon(Icons.settings_suggest_rounded),
                        label: Text(text('systemTheme')),
                      ),
                    ],
                    selected: {_themeMode},
                    onSelectionChanged: (selection) =>
                        _changeTheme(selection.first),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: SwitchListTile(
              value: _notifications,
              onChanged: (value) => setState(() => _notifications = value),
              secondary: Icon(
                Icons.notifications_active_outlined,
                color: colors.primary,
              ),
              title: Text(text('pushNotifications')),
              subtitle: Text(text('receiveAlerts')),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: ListTile(
              leading: Icon(Icons.language_rounded, color: colors.primary),
              title: Text(text('appLanguage')),
              subtitle: Text(text('chooseLanguage')),
              trailing: DropdownButton<String>(
                value: _language,
                items: const [
                  DropdownMenuItem(value: 'en', child: Text('English')),
                  DropdownMenuItem(value: 'ml', child: Text('മലയാളം')),
                ],
                onChanged: (language) {
                  if (language != null) _changeLanguage(language);
                },
              ),
            ),
          ),
          const SizedBox(height: 24),
          FilledButton.icon(
            onPressed: _saveSettings,
            icon: const Icon(Icons.save_rounded),
            label: Text(text('saveSettings')),
          ),
        ],
      ),
    );
  }
}
