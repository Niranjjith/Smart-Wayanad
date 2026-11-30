import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../constants/branding.dart';
import '../services/app_language.dart';
import '../services/api_service.dart';

/// 🚌 Premium Bus Routes Page with Sub-Routes Support
class BusRoutesPage extends StatefulWidget {
  const BusRoutesPage({super.key});

  @override
  State<BusRoutesPage> createState() => _BusRoutesPageState();
}

class _BusRoutesPageState extends State<BusRoutesPage> {
  List routes = [];
  List filteredRoutes = [];
  bool loading = true;
  String query = "";
  String selectedOperator = "all";
  Set<String> expandedRoutes = {};

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final data = await ApiService.getBusRoutes();
      setState(() {
        routes = data;
        loading = false;
      });
      _filterRoutes(query);
    } catch (e) {
      setState(() => loading = false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load routes: $e')),
        );
      }
    }
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  void _filterRoutes(String q) {
    setState(() {
      query = q.toLowerCase();
      filteredRoutes = routes.where((r) {
        if (r['isActive'] == false) return false;
        final operator = (r['operator'] ?? '').toString().toLowerCase();
        final inferredOperator = (r['routeNo'] ?? '').toString().toLowerCase();
        final isKsrtc =
            operator == "ksrtc" || inferredOperator.startsWith("ksrtc");
        final matchesOperator = selectedOperator == "all" ||
            (selectedOperator == "ksrtc" && isKsrtc) ||
            (selectedOperator == "private" && !isKsrtc);
        if (!matchesOperator) return false;
        if (query.isEmpty) return true;

        final routeNo = r['routeNo']?.toString().toLowerCase() ?? '';
        final origin = r['origin']?.toString().toLowerCase() ?? '';
        final destination = r['destination']?.toString().toLowerCase() ?? '';
        final description = r['description']?.toString().toLowerCase() ?? '';

        final subRoutes = r['subRoutes'] as List? ?? [];
        final hasMatchingSubRoute = subRoutes.any((sr) {
          final srNo = sr['subRouteNo']?.toString().toLowerCase() ?? '';
          final srOrigin = sr['origin']?.toString().toLowerCase() ?? '';
          final srDest = sr['destination']?.toString().toLowerCase() ?? '';
          return srNo.contains(query) ||
              srOrigin.contains(query) ||
              srDest.contains(query);
        });

        return routeNo.contains(query) ||
            origin.contains(query) ||
            destination.contains(query) ||
            description.contains(query) ||
            hasMatchingSubRoute;
      }).toList();
    });
  }

  void _setOperatorFilter(String operator) {
    setState(() => selectedOperator = operator);
    _filterRoutes(query);
  }

  void _toggleExpand(String routeId) {
    setState(() {
      if (expandedRoutes.contains(routeId)) {
        expandedRoutes.remove(routeId);
      } else {
        expandedRoutes.add(routeId);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: CustomScrollView(
        slivers: [
          // Premium App Bar with Gradient
          SliverAppBar(
            expandedHeight: 180,
            floating: false,
            pinned: true,
            elevation: 0,
            backgroundColor: Colors.transparent,
            flexibleSpace: FlexibleSpaceBar(
              background: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      AppPalette.leaf,
                      AppPalette.pine,
                    ],
                  ),
                ),
                child: SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.all(20.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.2),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(
                                Icons.directions_bus_rounded,
                                color: Colors.white,
                                size: 28,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    AppStrings.of(context, 'busRoutes'),
                                    style: GoogleFonts.poppins(
                                      color: Colors.white,
                                      fontSize: 28,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: -0.5,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    AppStrings.of(context, 'findRoute'),
                                    style: GoogleFonts.poppins(
                                      color: Colors.white.withOpacity(0.9),
                                      fontSize: 14,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),

          // Search Bar
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                children: [
                  Container(
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.surface,
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.05),
                          blurRadius: 10,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    child: TextField(
                      onChanged: _filterRoutes,
                      decoration: InputDecoration(
                        hintText: AppStrings.of(context, 'searchRoutes'),
                        hintStyle: GoogleFonts.poppins(
                          color: Colors.grey.shade500,
                          fontSize: 15,
                        ),
                        prefixIcon: Icon(
                          Icons.search_rounded,
                          color: AppPalette.leaf,
                        ),
                        border: InputBorder.none,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 20,
                          vertical: 16,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: Text(AppStrings.of(context, 'allBuses')),
                        selected: selectedOperator == "all",
                        onSelected: (_) => _setOperatorFilter("all"),
                        selectedColor: Colors.black12,
                        labelStyle: const TextStyle(color: Colors.black87),
                      ),
                      ChoiceChip(
                        label: Text(AppStrings.of(context, 'ksrtc')),
                        selected: selectedOperator == "ksrtc",
                        onSelected: (_) => _setOperatorFilter("ksrtc"),
                        selectedColor: Colors.black12,
                        labelStyle: const TextStyle(color: Colors.black87),
                      ),
                      ChoiceChip(
                        label: Text(AppStrings.of(context, 'private')),
                        selected: selectedOperator == "private",
                        onSelected: (_) => _setOperatorFilter("private"),
                        selectedColor: Colors.black12,
                        labelStyle: const TextStyle(color: Colors.black87),
                      ),
                    ],
                  ),
                  if (filteredRoutes.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        "${filteredRoutes.length} ${AppStrings.of(context, 'routesFound')}",
                        style: GoogleFonts.poppins(
                          fontSize: 12,
                          color: Colors.grey.shade600,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),

          // Routes List
          loading
              ? SliverFillRemaining(
                  child: Center(
                    child: CircularProgressIndicator(
                      color: AppPalette.leaf,
                    ),
                  ),
                )
              : filteredRoutes.isEmpty
                  ? SliverFillRemaining(
                      child: Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.directions_bus_outlined,
                              size: 80,
                              color: Colors.grey.shade300,
                            ),
                            const SizedBox(height: 16),
                            Text(
                              AppStrings.of(context, 'noRoutes'),
                              style: GoogleFonts.poppins(
                                fontSize: 18,
                                color: Colors.grey.shade600,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              query.isEmpty
                                  ? AppStrings.of(context, 'routesAppear')
                                  : AppStrings.of(
                                      context, 'tryDifferentSearch'),
                              style: GoogleFonts.poppins(
                                fontSize: 14,
                                color: Colors.grey.shade500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    )
                  : SliverPadding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      sliver: SliverList(
                        delegate: SliverChildBuilderDelegate(
                          (context, index) {
                            final route = filteredRoutes[index];
                            return _PremiumRouteCard(
                              route: route,
                              isExpanded: expandedRoutes.contains(route['_id']),
                              onToggleExpand: () => _toggleExpand(route['_id']),
                            );
                          },
                          childCount: filteredRoutes.length,
                        ),
                      ),
                    ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _load,
        backgroundColor: AppPalette.leaf,
        child: const Icon(Icons.refresh_rounded, color: Colors.white),
      ),
    );
  }
}

/// Premium Route Card with Sub-Routes
class _PremiumRouteCard extends StatelessWidget {
  final Map route;
  final bool isExpanded;
  final VoidCallback onToggleExpand;

  const _PremiumRouteCard({
    required this.route,
    required this.isExpanded,
    required this.onToggleExpand,
  });

  @override
  Widget build(BuildContext context) {
    final subRoutes = route['subRoutes'] as List? ?? [];
    final hasSubRoutes = subRoutes.isNotEmpty;
    final isActive = route['isActive'] != false;
    final colors = Theme.of(context).colorScheme;

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isActive ? colors.outlineVariant : colors.outline,
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.06),
            blurRadius: 15,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          // Main Route Info
          InkWell(
            onTap: hasSubRoutes ? onToggleExpand : null,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: colors.primary,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          '${AppStrings.of(context, 'route')} ${route['routeNo'] ?? '--'}',
                          style: GoogleFonts.poppins(
                            color: Colors.white,
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      const Spacer(),
                      if (hasSubRoutes)
                        Icon(
                          isExpanded
                              ? Icons.expand_less_rounded
                              : Icons.expand_more_rounded,
                          color: colors.onSurface,
                        ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      _RouteTag(
                        label: AppStrings.of(
                          context,
                          ((route['operator'] ?? '').toString().toLowerCase() ==
                                      'ksrtc' ||
                                  (route['routeNo'] ?? '')
                                      .toString()
                                      .toLowerCase()
                                      .startsWith('ksrtc'))
                              ? 'ksrtc'
                              : 'private',
                        ),
                      ),
                      _RouteTag(
                        label: isActive
                            ? AppStrings.of(context, 'active')
                            : AppStrings.of(context, 'inactive'),
                      ),
                      if (hasSubRoutes)
                        _RouteTag(
                            label:
                                '${subRoutes.length} ${AppStrings.of(context, 'subRoutes')}'),
                    ],
                  ),
                  const SizedBox(height: 16),
                  // Origin & Destination
                  Row(
                    children: [
                      Expanded(
                        child: _LocationRow(
                          icon: Icons.location_on_rounded,
                          iconColor: AppPalette.leaf,
                          text: route['origin'] ?? '--',
                          label: AppStrings.of(context, 'from'),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        child: Icon(
                          Icons.arrow_forward_rounded,
                          color: Colors.grey.shade400,
                          size: 20,
                        ),
                      ),
                      Expanded(
                        child: _LocationRow(
                          icon: Icons.location_on_rounded,
                          iconColor: AppPalette.pine,
                          text: route['destination'] ?? '--',
                          label: AppStrings.of(context, 'to'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  // Schedule Info
                  if (route['firstBus'] != null ||
                      route['lastBus'] != null ||
                      route['frequencyMin'] != null)
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.grey.shade50,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Wrap(
                        spacing: 16,
                        runSpacing: 10,
                        children: [
                          if (route['firstBus'] != null) ...[
                            _ScheduleItem(
                              icon: Icons.schedule_rounded,
                              label: AppStrings.of(context, 'first'),
                              value: route['firstBus'],
                            ),
                          ],
                          if (route['lastBus'] != null) ...[
                            _ScheduleItem(
                              icon: Icons.schedule_rounded,
                              label: AppStrings.of(context, 'last'),
                              value: route['lastBus'],
                            ),
                          ],
                          if (route['frequencyMin'] != null)
                            _ScheduleItem(
                              icon: Icons.timer_rounded,
                              label: AppStrings.of(context, 'every'),
                              value:
                                  '${route['frequencyMin']} ${AppStrings.of(context, 'minutes')}',
                            ),
                        ],
                      ),
                    ),
                  // Description
                  if (route['description'] != null &&
                      route['description'].toString().isNotEmpty) ...[
                    const SizedBox(height: 12),
                    Text(
                      route['description'],
                      style: GoogleFonts.poppins(
                        fontSize: 13,
                        color: Colors.grey.shade700,
                        fontStyle: FontStyle.italic,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),

          // Sub-Routes Section
          if (hasSubRoutes && isExpanded)
            Container(
              decoration: BoxDecoration(
                color: Colors.grey.shade50,
                borderRadius: const BorderRadius.vertical(
                  bottom: Radius.circular(20),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
                    child: Row(
                      children: [
                        Icon(
                          Icons.route_rounded,
                          size: 18,
                          color: Colors.black,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          AppStrings.of(context, 'subRoutes'),
                          style: GoogleFonts.poppins(
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                            color: Colors.black,
                          ),
                        ),
                      ],
                    ),
                  ),
                  ...subRoutes.asMap().entries.map((entry) {
                    final index = entry.key;
                    final subRoute = entry.value;
                    return _SubRouteCard(
                      subRoute: subRoute,
                      isLast: index == subRoutes.length - 1,
                    );
                  }),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _RouteTag extends StatelessWidget {
  final String label;

  const _RouteTag({required this.label});

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: colors.surfaceContainerHighest,
        border: Border.all(color: colors.outlineVariant),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        label,
        style: GoogleFonts.poppins(
          color: colors.onSurface,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

/// Location Row Widget
class _LocationRow extends StatelessWidget {
  final IconData icon;
  final Color iconColor;
  final String text;
  final String label;

  const _LocationRow({
    required this.icon,
    required this.iconColor,
    required this.text,
    required this.label,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: GoogleFonts.poppins(
            fontSize: 11,
            color: Colors.black54,
            fontWeight: FontWeight.w500,
          ),
        ),
        const SizedBox(height: 4),
        Row(
          children: [
            Icon(icon, size: 18, color: iconColor),
            const SizedBox(width: 6),
            Expanded(
              child: Text(
                text,
                style: GoogleFonts.poppins(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: Colors.black,
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// Schedule Item Widget
class _ScheduleItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;

  const _ScheduleItem({
    required this.icon,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 16, color: Colors.grey.shade600),
        const SizedBox(width: 6),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: GoogleFonts.poppins(
                fontSize: 10,
                color: Colors.black54,
              ),
            ),
            Text(
              value,
              style: GoogleFonts.poppins(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: Colors.black,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// Sub-Route Card Widget
class _SubRouteCard extends StatelessWidget {
  final Map subRoute;
  final bool isLast;

  const _SubRouteCard({
    required this.subRoute,
    required this.isLast,
  });

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;

    return Container(
      margin: EdgeInsets.fromLTRB(20, 0, 20, isLast ? 16 : 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: colors.outlineVariant,
          width: 1.5,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Sub-route number
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: colors.primary,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  subRoute['subRouteNo'] ?? '--',
                  style: GoogleFonts.poppins(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  "${subRoute['origin'] ?? '--'} → ${subRoute['destination'] ?? '--'}",
                  style: GoogleFonts.poppins(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: colors.onSurface,
                  ),
                ),
              ),
            ],
          ),
          // Via stops
          if (subRoute['via'] != null &&
              subRoute['via'].toString().isNotEmpty) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                Icon(
                  Icons.place_rounded,
                  size: 14,
                  color: colors.onSurfaceVariant,
                ),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    '${AppStrings.of(context, 'via')}: ${subRoute['via']}',
                    style: GoogleFonts.poppins(
                      fontSize: 12,
                      color: colors.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            ),
          ],
          // Schedule
          if (subRoute['firstBus'] != null ||
              subRoute['lastBus'] != null ||
              subRoute['frequencyMin'] != null) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 16,
              runSpacing: 8,
              children: [
                if (subRoute['firstBus'] != null)
                  _SubRouteScheduleItem(
                    icon: Icons.schedule_rounded,
                    label: AppStrings.of(context, 'first'),
                    value: subRoute['firstBus'],
                  ),
                if (subRoute['lastBus'] != null)
                  _SubRouteScheduleItem(
                    icon: Icons.schedule_rounded,
                    label: AppStrings.of(context, 'last'),
                    value: subRoute['lastBus'],
                  ),
                if (subRoute['frequencyMin'] != null)
                  _SubRouteScheduleItem(
                    icon: Icons.timer_rounded,
                    label: AppStrings.of(context, 'every'),
                    value:
                        '${subRoute['frequencyMin']} ${AppStrings.of(context, 'minutes')}',
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// Sub-Route Schedule Item
class _SubRouteScheduleItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;

  const _SubRouteScheduleItem({
    required this.icon,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: colors.onSurfaceVariant),
        const SizedBox(width: 4),
        Text(
          '$label: ',
          style: GoogleFonts.poppins(
            fontSize: 11,
            color: colors.onSurfaceVariant,
          ),
        ),
        Text(
          value,
          style: GoogleFonts.poppins(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: colors.onSurface,
          ),
        ),
      ],
    );
  }
}
