import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api_service.dart';
import '../services/app_language.dart';

class LostFoundPage extends StatefulWidget {
  const LostFoundPage({super.key});

  @override
  State<LostFoundPage> createState() => _LostFoundPageState();
}

class _LostFoundPageState extends State<LostFoundPage> {
  final _searchController = TextEditingController();
  List<dynamic> _reports = [];
  String _typeFilter = '';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadReports();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadReports() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final reports = await ApiService.getLostFoundReports();
      if (!mounted) return;
      setState(() {
        _reports = reports;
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

  List<dynamic> get _filteredReports {
    final search = _searchController.text.trim().toLowerCase();
    return _reports.where((report) {
      if (report is! Map) return false;
      final type = report['type']?.toString() ?? '';
      if (_typeFilter.isNotEmpty && type != _typeFilter) return false;
      if (search.isEmpty) return true;
      return [
        report['itemName'],
        report['category'],
        report['description'],
        report['area'],
      ].any(
          (value) => value?.toString().toLowerCase().contains(search) ?? false);
    }).toList();
  }

  Future<void> _openReportForm() async {
    final itemName = TextEditingController();
    final category = TextEditingController();
    final description = TextEditingController();
    final area = TextEditingController();
    final phone = TextEditingController();
    var type = 'lost';
    var incidentDate = DateTime.now();
    var shareContact = false;
    var saving = false;
    String? formError;

    final submitted = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(AppStrings.of(context, 'reportLostFound')),
          content: SizedBox(
            width: 440,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: type,
                    decoration: InputDecoration(
                      labelText: AppStrings.of(context, 'reportType'),
                    ),
                    items: [
                      DropdownMenuItem(
                        value: 'lost',
                        child: Text(AppStrings.of(context, 'lost')),
                      ),
                      DropdownMenuItem(
                        value: 'found',
                        child: Text(AppStrings.of(context, 'found')),
                      ),
                    ],
                    onChanged: saving
                        ? null
                        : (value) {
                            if (value != null) {
                              setDialogState(() => type = value);
                            }
                          },
                  ),
                  TextField(
                    controller: itemName,
                    decoration: InputDecoration(
                      labelText: AppStrings.of(context, 'itemName'),
                    ),
                  ),
                  TextField(
                    controller: category,
                    decoration: InputDecoration(
                      labelText: AppStrings.of(context, 'category'),
                    ),
                  ),
                  TextField(
                    controller: description,
                    maxLines: 3,
                    decoration: InputDecoration(
                      labelText: AppStrings.of(context, 'description'),
                    ),
                  ),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                      AppStrings.of(context, 'sensitiveInfoWarning'),
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ),
                  TextField(
                    controller: area,
                    decoration: InputDecoration(
                      labelText: AppStrings.of(context, 'filterByArea'),
                    ),
                  ),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton.icon(
                      onPressed: saving
                          ? null
                          : () async {
                              final selected = await showDatePicker(
                                context: context,
                                initialDate: incidentDate,
                                firstDate: DateTime(2000),
                                lastDate: DateTime.now(),
                              );
                              if (selected != null) {
                                setDialogState(() => incidentDate = selected);
                              }
                            },
                      icon: const Icon(Icons.calendar_today_outlined),
                      label: Text(
                        '${AppStrings.of(context, 'incidentDate')}: '
                        '${MaterialLocalizations.of(context).formatShortDate(incidentDate)}',
                      ),
                    ),
                  ),
                  TextField(
                    controller: phone,
                    keyboardType: TextInputType.phone,
                    decoration: InputDecoration(
                      labelText: AppStrings.of(context, 'contactPhone'),
                    ),
                  ),
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    value: shareContact,
                    onChanged: saving
                        ? null
                        : (value) => setDialogState(
                              () => shareContact = value ?? false,
                            ),
                    title: Text(
                      AppStrings.of(context, 'shareContactPublicly'),
                    ),
                    subtitle: Text(
                      AppStrings.of(context, 'contactPrivacyNote'),
                    ),
                    controlAffinity: ListTileControlAffinity.leading,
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
                      if (itemName.text.trim().isEmpty ||
                          category.text.trim().isEmpty ||
                          description.text.trim().isEmpty ||
                          area.text.trim().isEmpty) {
                        setDialogState(
                          () => formError =
                              AppStrings.of(context, 'requiredFields'),
                        );
                        return;
                      }
                      if (shareContact && phone.text.trim().isEmpty) {
                        setDialogState(
                          () => formError =
                              AppStrings.of(context, 'contactPhoneRequired'),
                        );
                        return;
                      }
                      setDialogState(() {
                        saving = true;
                        formError = null;
                      });
                      try {
                        await ApiService.submitLostFoundReport(
                          type: type,
                          itemName: itemName.text.trim(),
                          category: category.text.trim(),
                          description: description.text.trim(),
                          area: area.text.trim(),
                          incidentDate: incidentDate,
                          contactPhone: phone.text.trim(),
                          shareContact: shareContact,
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

    itemName.dispose();
    category.dispose();
    description.dispose();
    area.dispose();
    phone.dispose();
    if (submitted == true && mounted) {
      await _loadReports();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(AppStrings.of(context, 'reportSubmitted'))),
        );
      }
    }
  }

  Future<void> _callReporter(String phone) async {
    final uri = Uri(scheme: 'tel', path: phone);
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
    final reports = _filteredReports;

    return Scaffold(
      appBar: AppBar(
        title: Text(text('lostFound')),
        actions: [
          IconButton(
            onPressed: _loadReports,
            tooltip: text('retry'),
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openReportForm,
        icon: const Icon(Icons.add_rounded),
        label: Text(text('reportLostFound')),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
        children: [
          Text(
            text('lostFoundSubtitle'),
            style: Theme.of(context).textTheme.bodyLarge,
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _searchController,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              labelText: AppStrings.of(context, 'searchDirectoryHint'),
              prefixIcon: const Icon(Icons.search_rounded),
            ),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _typeFilter,
            decoration: InputDecoration(
              labelText: text('category'),
              prefixIcon: const Icon(Icons.filter_list_rounded),
            ),
            items: [
              DropdownMenuItem(
                value: '',
                child: Text(text('allReports')),
              ),
              DropdownMenuItem(value: 'lost', child: Text(text('lost'))),
              DropdownMenuItem(value: 'found', child: Text(text('found'))),
            ],
            onChanged: (value) => setState(() => _typeFilter = value ?? ''),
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
                  onPressed: _loadReports,
                  icon: const Icon(Icons.refresh_rounded),
                ),
              ),
            )
          else if (reports.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Text(text('noLostFoundReports')),
              ),
            )
          else
            ...reports.map((report) => _reportCard(context, report)),
        ],
      ),
    );
  }

  Widget _reportCard(BuildContext context, dynamic report) {
    if (report is! Map) return const SizedBox.shrink();
    String text(String key) => AppStrings.of(context, key);
    final isLost = report['type'] == 'lost';
    final phone = report['contactPhone']?.toString() ?? '';
    final date = DateTime.tryParse(report['incidentDate']?.toString() ?? '');
    final status = report['status']?.toString() ?? 'open';

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  isLost ? Icons.search_off_rounded : Icons.inventory_2_rounded,
                  color: Theme.of(context).colorScheme.primary,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    report['itemName']?.toString() ?? '',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                ),
                Chip(
                  label: Text(text(isLost ? 'lost' : 'found')),
                  visualDensity: VisualDensity.compact,
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              '${report['category'] ?? ''} • ${report['area'] ?? ''}',
              style: Theme.of(context).textTheme.bodySmall,
            ),
            const SizedBox(height: 8),
            Text(report['description']?.toString() ?? ''),
            if (date != null) ...[
              const SizedBox(height: 8),
              Text(
                '${text('date')}: '
                '${MaterialLocalizations.of(context).formatShortDate(date)}',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
            const SizedBox(height: 10),
            Row(
              children: [
                Chip(
                  label: Text(text(status)),
                  visualDensity: VisualDensity.compact,
                ),
                const Spacer(),
                if (phone.isNotEmpty)
                  TextButton.icon(
                    onPressed: () => _callReporter(phone),
                    icon: const Icon(Icons.call_outlined),
                    label: Text(text('call')),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
