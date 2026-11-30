import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api_service.dart';
import '../services/app_language.dart';

class WasteCollectionPage extends StatefulWidget {
  const WasteCollectionPage({super.key});

  @override
  State<WasteCollectionPage> createState() => _WasteCollectionPageState();
}

class _WasteCollectionPageState extends State<WasteCollectionPage> {
  final _areaFilterController = TextEditingController();
  List<dynamic> _schedules = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadSchedules();
  }

  @override
  void dispose() {
    _areaFilterController.dispose();
    super.dispose();
  }

  Future<void> _loadSchedules() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final schedules = await ApiService.getWasteSchedules();
      if (!mounted) return;
      setState(() {
        _schedules = schedules;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.toString().replaceFirst('Bad state: ', '');
        _loading = false;
      });
    }
  }

  List<dynamic> get _filteredSchedules {
    final query = _areaFilterController.text.trim().toLowerCase();
    if (query.isEmpty) return _schedules;
    return _schedules.where((item) {
      if (item is! Map) return false;
      return [
        item['area'],
        item['ward'],
      ].any(
          (value) => value?.toString().toLowerCase().contains(query) ?? false);
    }).toList();
  }

  Future<void> _openMissedPickupForm() async {
    final area = TextEditingController();
    final ward = TextEditingController();
    final address = TextEditingController();
    final details = TextEditingController();
    var saving = false;
    String? formError;

    final submitted = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(AppStrings.of(context, 'reportMissedPickup')),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(AppStrings.of(context, 'missedPickupDescription')),
                const SizedBox(height: 12),
                TextField(
                  controller: area,
                  decoration: InputDecoration(
                    labelText: AppStrings.of(context, 'filterByArea'),
                  ),
                ),
                TextField(
                  controller: ward,
                  decoration: InputDecoration(
                    labelText: AppStrings.of(context, 'ward'),
                  ),
                ),
                TextField(
                  controller: address,
                  decoration: InputDecoration(
                    labelText: AppStrings.of(context, 'address'),
                  ),
                ),
                TextField(
                  controller: details,
                  maxLines: 3,
                  decoration: InputDecoration(
                    labelText: AppStrings.of(context, 'pickupDetails'),
                  ),
                ),
                if (formError != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    formError!,
                    style:
                        TextStyle(color: Theme.of(context).colorScheme.error),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: saving ? null : () => Navigator.pop(dialogContext),
              child: Text(AppStrings.of(context, 'cancel')),
            ),
            FilledButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (area.text.trim().isEmpty ||
                          address.text.trim().isEmpty ||
                          details.text.trim().isEmpty) {
                        setDialogState(() {
                          formError = AppStrings.of(context, 'requiredFields');
                        });
                        return;
                      }
                      setDialogState(() {
                        saving = true;
                        formError = null;
                      });
                      try {
                        await ApiService.submitMissedPickup(
                          area: area.text.trim(),
                          ward: ward.text.trim(),
                          address: address.text.trim(),
                          details: details.text.trim(),
                        );
                        if (dialogContext.mounted) {
                          Navigator.pop(dialogContext, true);
                        }
                      } catch (error) {
                        setDialogState(() {
                          formError =
                              error.toString().replaceFirst('Bad state: ', '');
                          saving = false;
                        });
                      }
                    },
              child: saving
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Text(AppStrings.of(context, 'submitReport')),
            ),
          ],
        ),
      ),
    );
    area.dispose();
    ward.dispose();
    address.dispose();
    details.dispose();

    if (submitted == true && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppStrings.of(context, 'reportSubmitted'))),
      );
    }
  }

  Future<void> _call(String number) async {
    final uri = Uri(scheme: 'tel', path: number);
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication) &&
        mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppStrings.of(context, 'couldNotOpenLink'))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    String text(String key) => AppStrings.of(context, key);
    final schedules = _filteredSchedules;

    return Scaffold(
      appBar: AppBar(
        title: Text(text('wasteCollection')),
        actions: [
          IconButton(
            onPressed: _loadSchedules,
            tooltip: text('retry'),
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            text('wasteCollectionSubtitle'),
            style: Theme.of(context).textTheme.bodyLarge,
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _areaFilterController,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              labelText: text('filterByArea'),
              prefixIcon: const Icon(Icons.search_rounded),
            ),
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: Text(
                  text('collectionSchedules'),
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              FilledButton.tonalIcon(
                onPressed: _openMissedPickupForm,
                icon: const Icon(Icons.report_problem_outlined),
                label: Text(text('reportMissedPickup')),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: CircularProgressIndicator(),
              ),
            )
          else if (_error != null)
            Card(
              child: ListTile(
                leading: Icon(
                  Icons.error_outline,
                  color: Theme.of(context).colorScheme.error,
                ),
                title: Text(_error!),
                trailing: IconButton(
                  onPressed: _loadSchedules,
                  icon: const Icon(Icons.refresh_rounded),
                ),
              ),
            )
          else if (schedules.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Text(text('noWasteSchedules')),
              ),
            )
          else
            ...schedules.map((schedule) => _scheduleCard(context, schedule)),
        ],
      ),
    );
  }

  Widget _scheduleCard(BuildContext context, dynamic schedule) {
    if (schedule is! Map) return const SizedBox.shrink();
    String text(String key) => AppStrings.of(context, key);
    final days = schedule['collectionDays'] is List
        ? (schedule['collectionDays'] as List).join(', ')
        : '';
    final area = schedule['area']?.toString() ?? '';
    final ward = schedule['ward']?.toString() ?? '';
    final contact = schedule['contact']?.toString() ?? '';

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  Icons.recycling_rounded,
                  color: Theme.of(context).colorScheme.primary,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    area,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                ),
                if (ward.isNotEmpty)
                  Chip(label: Text('${text('ward')}: $ward')),
              ],
            ),
            const SizedBox(height: 8),
            Text('${text('collectionDays')}: $days'),
            const SizedBox(height: 4),
            Text(
              '${text('collectionWindow')}: '
              '${schedule['collectionWindow'] ?? ''}',
            ),
            if ((schedule['notes']?.toString() ?? '').isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(schedule['notes'].toString()),
            ],
            if (contact.isNotEmpty) ...[
              const SizedBox(height: 8),
              TextButton.icon(
                onPressed: () => _call(contact),
                icon: const Icon(Icons.call_outlined),
                label: Text(contact),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
