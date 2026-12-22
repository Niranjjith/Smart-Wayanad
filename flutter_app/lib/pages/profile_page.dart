import 'package:flutter/material.dart';

import '../constants/branding.dart';
import '../services/api_service.dart';
import '../services/app_language.dart';
import '../widgets/profile_image_widget.dart';
import 'edit_profile_page.dart';
import 'settings_page.dart';
import 'splash_page.dart';

class ProfilePage extends StatefulWidget {
  final Map user;
  final bool embedded;
  final ValueChanged<Map<String, dynamic>>? onUserUpdated;

  const ProfilePage({
    super.key,
    required this.user,
    this.embedded = false,
    this.onUserUpdated,
  });

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  late Map _currentUser;

  @override
  void initState() {
    super.initState();
    _currentUser = widget.user;
  }

  @override
  void didUpdateWidget(covariant ProfilePage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.user, widget.user)) {
      _currentUser = widget.user;
    }
  }

  String _getProfilePhotoUrl() {
    final profilePhoto = _currentUser['profilePhoto'];
    if (profilePhoto == null || profilePhoto.toString().isEmpty) return '';

    return ApiService.resolveAssetUrl(profilePhoto.toString());
  }

  Future<void> _editProfile() async {
    final updatedUser = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => EditProfilePage(user: _currentUser),
      ),
    );

    if (updatedUser is Map && mounted) {
      final user = Map<String, dynamic>.from(updatedUser);
      setState(() => _currentUser = user);
      if (widget.embedded) {
        widget.onUserUpdated?.call(user);
      } else {
        Navigator.pop(context, user);
      }
    }
  }

  void _openSettings() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => SettingsPage(user: _currentUser),
      ),
    );
  }

  void _logout() {
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const SplashPage()),
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    String text(String key) => AppStrings.of(context, key);
    final colors = Theme.of(context).colorScheme;
    final name = (_currentUser['name'] ?? 'User').toString();
    final email = (_currentUser['email'] ?? '').toString();
    final photoUrl = _getProfilePhotoUrl();

    return Scaffold(
      appBar: AppBar(title: Text(text('profile'))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              gradient: LinearGradient(colors: AppPalette.screenHeroGradient),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              children: [
                CircleAvatar(
                  radius: 48,
                  backgroundColor: colors.primary,
                  child: ClipOval(
                    child: photoUrl.isNotEmpty
                        ? ProfileImageWidget(
                            imageUrl: photoUrl,
                            fallbackText: name,
                            size: 96,
                            fit: BoxFit.cover,
                          )
                        : SizedBox(
                            width: 96,
                            height: 96,
                            child: Center(
                              child: Text(
                                name.isEmpty ? 'U' : name[0].toUpperCase(),
                                style: Theme.of(context)
                                    .textTheme
                                    .headlineSmall
                                    ?.copyWith(color: Colors.white),
                              ),
                            ),
                          ),
                  ),
                ),
                const SizedBox(height: 14),
                Text(
                  name,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                ),
                if (email.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    email,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: Colors.white.withValues(alpha: 0.85),
                        ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 24),
          Text(
            text('account'),
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 10),
          Card(
            margin: EdgeInsets.zero,
            child: Column(
              children: [
                ListTile(
                  key: const Key('profile-edit-action'),
                  leading: Icon(Icons.edit_rounded, color: colors.primary),
                  title: Text(text('editProfile')),
                  subtitle: Text(text('updateProfileInfo')),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: _editProfile,
                ),
                const Divider(height: 1, indent: 16, endIndent: 16),
                ListTile(
                  key: const Key('profile-settings-action'),
                  leading: Icon(Icons.settings_rounded, color: colors.primary),
                  title: Text(text('settings')),
                  subtitle: Text(text('settingsDescription')),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: _openSettings,
                ),
                const Divider(height: 1, indent: 16, endIndent: 16),
                ListTile(
                  key: const Key('profile-logout-action'),
                  leading: Icon(Icons.logout_rounded, color: colors.error),
                  title: Text(
                    text('logout'),
                    style: TextStyle(color: colors.error),
                  ),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: _logout,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
