import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api_service.dart';
import '../services/app_language.dart';

enum LocalDirectoryCategory {
  hospitals,
  clinics,
  taxis,
  hotels,
  restaurants,
  localServices,
  touristAssistance,
}

class _DirectoryListing {
  const _DirectoryListing({
    required this.name,
    required this.address,
    required this.area,
    required this.phone,
    required this.type,
    this.description = '',
    this.openingHours = '',
    this.website = '',
    this.bookingUrl = '',
    this.latitude,
    this.longitude,
    this.verified = false,
  });

  final String name;
  final String address;
  final String area;
  final String phone;
  final String type;
  final String description;
  final String openingHours;
  final String website;
  final String bookingUrl;
  final double? latitude;
  final double? longitude;
  final bool verified;

  factory _DirectoryListing.fromJson(Map<String, dynamic> json) {
    return _DirectoryListing(
      name: json['name']?.toString() ?? '',
      address: json['address']?.toString() ?? '',
      area: json['area']?.toString() ?? '',
      phone: json['contact']?.toString() ?? '',
      type: json['type']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      openingHours: json['openingHours']?.toString() ?? '',
      website: json['website']?.toString() ?? '',
      bookingUrl: json['bookingUrl']?.toString() ?? '',
      latitude: (json['latitude'] as num?)?.toDouble(),
      longitude: (json['longitude'] as num?)?.toDouble(),
      verified: json['verified'] == true,
    );
  }

  String get mapQuery =>
      '$name, $address, ${area.isEmpty ? 'Wayanad' : area}, Kerala';
}

class LocalDirectoryPage extends StatefulWidget {
  const LocalDirectoryPage({super.key, required this.category});

  final LocalDirectoryCategory category;

  @override
  State<LocalDirectoryPage> createState() => _LocalDirectoryPageState();
}

class _LocalDirectoryPageState extends State<LocalDirectoryPage> {
  static const _areas = [
    'Ambalavayal',
    'Edavaka',
    'Kalpetta (Municipality)',
    'Kaniyambetta',
    'Kottathara',
    'Mananthavady (Municipality)',
    'Meenangadi',
    'Meppadi',
    'Mullankkolly',
    'Muppainadu',
    'Muttil',
    'Nenmeni',
    'Noolppuzha',
    'Padinjarathara',
    'Panamaram',
    'Poothadi',
    'Pozhuthana',
    'Pulpally',
    'Sulthan Bathery (Municipality)',
    'Thariode',
    'Thavinjal',
    'Thirunelly',
    'Thondernadu',
    'Vellamunda',
    'Vengappally',
    'Vythiri',
  ];

  static const _hospitals = [
    _DirectoryListing(
      name: 'Government Hospital, Kainatty Kalpetta',
      address: 'Kainatty, Kalpetta, Wayanad, Kerala 673122',
      area: 'Kalpetta (Municipality)',
      phone: '04936206768',
      type: 'hospital',
    ),
    _DirectoryListing(
      name: 'Iqra Hospital Sultan Bathery',
      address: 'Kottakunnu, Sultan Bathery, Wayanad, Kerala 673592',
      area: 'Sulthan Bathery (Municipality)',
      phone: '9645000075',
      type: 'hospital',
    ),
    _DirectoryListing(
      name: 'KMHM MES Hospital Sultan Bathery',
      address: 'Sultan Bathery, Wayanad, Kerala 673592',
      area: 'Sulthan Bathery (Municipality)',
      phone: '9656051276',
      type: 'hospital',
    ),
    _DirectoryListing(
      name: 'Taluk Head Quarters Hospital, Sulthan Bathery',
      address:
          'Police Station Road, Fairland Colony, Sultan Bathery, Wayanad, Kerala 673592',
      area: 'Sulthan Bathery (Municipality)',
      phone: '04936221136',
      type: 'hospital',
    ),
    _DirectoryListing(
      name: 'Taluk Head Quarters Hospital, Vythiri',
      address: 'Vythiri, Wayanad, Kerala 673576',
      area: 'Vythiri',
      phone: '04936256229',
      type: 'hospital',
    ),
    _DirectoryListing(
      name: 'Wayanad Government Medical College, Mananthavady',
      address: 'Mananthavady, Wayanad, Kerala 670645',
      area: 'Mananthavady (Municipality)',
      phone: '04935240264',
      type: 'hospital',
    ),
  ];

  static const _hospitalDirectoryUrl =
      'https://wayanad.gov.in/en/public-utility-category/govt-hospitals/';
  final _searchController = TextEditingController();
  String? _selectedArea;
  List<_DirectoryListing> _directoryListings = [];
  bool _loadingDirectory = true;
  String? _directoryError;

  @override
  void initState() {
    super.initState();
    _loadDirectory();
  }

  Future<void> _loadDirectory() async {
    try {
      final records = await ApiService.getDirectoryLocations();
      if (!mounted) return;
      setState(() {
        _directoryListings = records
            .whereType<Map>()
            .map(
              (record) => _DirectoryListing.fromJson(
                Map<String, dynamic>.from(record),
              ),
            )
            .where((listing) => listing.name.isNotEmpty)
            .toList();
        _loadingDirectory = false;
        _directoryError = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loadingDirectory = false;
        _directoryError = error.toString().replaceFirst('Bad state: ', '');
      });
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  String get _titleKey => switch (widget.category) {
        LocalDirectoryCategory.hospitals => 'hospitals',
        LocalDirectoryCategory.clinics => 'clinics',
        LocalDirectoryCategory.taxis => 'taxiStands',
        LocalDirectoryCategory.hotels => 'hotels',
        LocalDirectoryCategory.restaurants => 'restaurants',
        LocalDirectoryCategory.localServices => 'localServices',
        LocalDirectoryCategory.touristAssistance => 'touristAssistance',
      };

  String get _searchType => switch (widget.category) {
        LocalDirectoryCategory.hospitals => 'hospitals',
        LocalDirectoryCategory.clinics => 'clinics',
        LocalDirectoryCategory.taxis => 'taxi services',
        LocalDirectoryCategory.hotels => 'hotels and resorts',
        LocalDirectoryCategory.restaurants => 'restaurants',
        LocalDirectoryCategory.localServices => 'local services',
        LocalDirectoryCategory.touristAssistance =>
          'tourist attractions, stays and useful contacts',
      };

  String get _browseKey => switch (widget.category) {
        LocalDirectoryCategory.hospitals => 'browseHospitals',
        LocalDirectoryCategory.clinics => 'browseClinics',
        LocalDirectoryCategory.taxis => 'findTaxiServices',
        LocalDirectoryCategory.hotels => 'findAndBookStays',
        LocalDirectoryCategory.restaurants => 'browseRestaurants',
        LocalDirectoryCategory.localServices => 'findLocalServices',
        LocalDirectoryCategory.touristAssistance => 'exploreTourism',
      };

  IconData get _icon => switch (widget.category) {
        LocalDirectoryCategory.hospitals => Icons.local_hospital_rounded,
        LocalDirectoryCategory.clinics => Icons.medical_services_rounded,
        LocalDirectoryCategory.taxis => Icons.local_taxi_rounded,
        LocalDirectoryCategory.hotels => Icons.hotel_rounded,
        LocalDirectoryCategory.restaurants => Icons.restaurant_rounded,
        LocalDirectoryCategory.localServices => Icons.handyman_rounded,
        LocalDirectoryCategory.touristAssistance =>
          Icons.travel_explore_rounded,
      };

  IconData _listingIcon(String type) => switch (type) {
        'hospital' => Icons.local_hospital_outlined,
        'clinic' => Icons.medical_services_outlined,
        'taxi' => Icons.local_taxi_rounded,
        'hotel' => Icons.hotel_outlined,
        'restaurant' => Icons.restaurant_outlined,
        'tourist_attraction' => Icons.landscape_outlined,
        _ => Icons.handyman_outlined,
      };

  Set<String> get _categoryTypes => switch (widget.category) {
        LocalDirectoryCategory.hospitals => {'hospital'},
        LocalDirectoryCategory.clinics => {'clinic'},
        LocalDirectoryCategory.taxis => {'taxi'},
        LocalDirectoryCategory.hotels => {'hotel'},
        LocalDirectoryCategory.restaurants => {'restaurant'},
        LocalDirectoryCategory.localServices => {
            'electrician',
            'plumber',
            'mechanic',
            'other_service',
          },
        LocalDirectoryCategory.touristAssistance => {
            'tourist_attraction',
            'hotel',
            'taxi',
            'helpline',
          },
      };

  List<_DirectoryListing> get _filteredListings {
    final search = _searchController.text.trim().toLowerCase();
    var listings = _directoryListings
        .where((listing) => _categoryTypes.contains(listing.type))
        .toList();
    if (listings.isEmpty &&
        widget.category == LocalDirectoryCategory.hospitals) {
      listings = _hospitals;
    }
    return listings.where((listing) {
      final matchesArea = _selectedArea == null ||
          listing.area.toLowerCase() == _selectedArea!.toLowerCase();
      final matchesSearch = search.isEmpty ||
          listing.name.toLowerCase().contains(search) ||
          listing.address.toLowerCase().contains(search) ||
          listing.area.toLowerCase().contains(search) ||
          listing.description.toLowerCase().contains(search) ||
          listing.type.toLowerCase().contains(search);
      return matchesArea && matchesSearch;
    }).toList();
  }

  String get _areaQuery =>
      _selectedArea == null ? 'Wayanad' : '${_selectedArea!}, Wayanad';

  List<String> get _areaOptions => {
        ..._areas,
        ..._directoryListings.map((listing) => listing.area).where(
              (area) => area.isNotEmpty,
            ),
      }.toList()
        ..sort();

  Future<void> _openExternal(Uri uri) async {
    try {
      final launched =
          await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(AppStrings.of(context, 'couldNotOpenLink'))),
        );
      }
    } on PlatformException {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(AppStrings.of(context, 'couldNotOpenLink'))),
        );
      }
    }
  }

  Future<void> _openMap([String? place]) async {
    final terms = [
      if (place != null) place,
      if (place == null) _searchType,
      _areaQuery,
      if (_searchController.text.trim().isNotEmpty)
        _searchController.text.trim(),
      'Kerala',
    ].join(', ');
    await _openExternal(
      Uri.https('www.google.com', '/maps/search/', {
        'api': '1',
        'query': terms,
      }),
    );
  }

  Future<void> _openHospitalSource() async {
    await _openExternal(Uri.parse(_hospitalDirectoryUrl));
  }

  String _text(BuildContext context, String key) => AppStrings.of(context, key);

  @override
  Widget build(BuildContext context) {
    final title = _text(context, _titleKey);
    final isHospitalDirectory =
        widget.category == LocalDirectoryCategory.hospitals;
    final listings = _filteredListings;

    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 900),
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              _buildIntro(context, title, isHospitalDirectory),
              if (_directoryError != null) ...[
                const SizedBox(height: 12),
                Text(
                  _directoryError!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: _loadDirectory,
                    icon: const Icon(Icons.refresh_rounded),
                    label: Text(_text(context, 'retry')),
                  ),
                ),
              ],
              const SizedBox(height: 16),
              TextField(
                key: const Key('directory-search'),
                controller: _searchController,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  prefixIcon: const Icon(Icons.search_rounded),
                  hintText: _text(context, 'searchDirectoryHint'),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  filled: true,
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String?>(
                key: const Key('directory-area-filter'),
                isExpanded: true,
                initialValue: _selectedArea,
                decoration: InputDecoration(
                  labelText: _text(context, 'filterByArea'),
                  prefixIcon: const Icon(Icons.location_on_outlined),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  filled: true,
                ),
                items: [
                  DropdownMenuItem<String?>(
                    value: null,
                    child: Text(_text(context, 'allAreas')),
                  ),
                  ..._areaOptions.map(
                    (area) => DropdownMenuItem<String?>(
                      value: area,
                      child: Text(area),
                    ),
                  ),
                ],
                onChanged: (area) => setState(() => _selectedArea = area),
              ),
              const SizedBox(height: 16),
              if (listings.isNotEmpty)
                ..._buildListingResults(context, listings)
              else
                _buildMapDirectory(context),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildIntro(
    BuildContext context,
    String title,
    bool isHospitalDirectory,
  ) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      margin: EdgeInsets.zero,
      color: colors.primaryContainer.withValues(alpha: 0.55),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(_icon, size: 30, color: colors.primary),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 6),
                  Text(
                    _text(
                      context,
                      isHospitalDirectory
                          ? 'hospitalSourceDescription'
                          : 'mapDirectoryDescription',
                    ),
                  ),
                  if (isHospitalDirectory)
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton.icon(
                        onPressed: _openHospitalSource,
                        icon: const Icon(Icons.open_in_new, size: 18),
                        label: Text(_text(context, 'officialDistrictSource')),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _buildListingResults(
    BuildContext context,
    List<_DirectoryListing> listings,
  ) {
    if (listings.isEmpty) {
      return [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 28),
          child: Center(
            child: Text(
              widget.category == LocalDirectoryCategory.hospitals
                  ? _text(context, 'noHospitalsFound')
                  : _text(context, 'noDirectoryListings'),
            ),
          ),
        ),
      ];
    }

    return listings
        .map(
          (listing) => Card(
            margin: const EdgeInsets.only(bottom: 12),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(_listingIcon(listing.type)),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              listing.name,
                              style: Theme.of(context).textTheme.titleMedium,
                            ),
                            if (listing.verified)
                              Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text(
                                  _text(context, 'verifiedListing'),
                                  style: TextStyle(
                                    color:
                                        Theme.of(context).colorScheme.primary,
                                  ),
                                ),
                              ),
                            if (listing.type.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text(
                                  _typeLabel(listing.type),
                                  style: Theme.of(context).textTheme.labelSmall,
                                ),
                              ),
                            if (listing.description.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Text(listing.description),
                              ),
                            if (listing.address.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Text(listing.address),
                              ),
                            if (listing.openingHours.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text(
                                  listing.openingHours,
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                              ),
                            const SizedBox(height: 4),
                            Text(
                              listing.area,
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      if (listing.phone.isNotEmpty)
                        OutlinedButton.icon(
                          onPressed: () => _openExternal(
                            Uri(scheme: 'tel', path: listing.phone),
                          ),
                          icon: const Icon(Icons.call_outlined),
                          label: Text(_text(context, 'call')),
                        ),
                      if (listing.bookingUrl.isNotEmpty ||
                          listing.website.isNotEmpty)
                        OutlinedButton.icon(
                          onPressed: () => _openExternal(
                            Uri.parse(
                              listing.bookingUrl.isNotEmpty
                                  ? listing.bookingUrl
                                  : listing.website,
                            ),
                          ),
                          icon: Icon(
                            listing.bookingUrl.isNotEmpty
                                ? Icons.event_available_outlined
                                : Icons.open_in_new_rounded,
                          ),
                          label: Text(
                            _text(
                              context,
                              listing.bookingUrl.isNotEmpty
                                  ? 'book'
                                  : 'website',
                            ),
                          ),
                        ),
                      FilledButton.tonalIcon(
                        onPressed: () => _openMap(listing.mapQuery),
                        icon: const Icon(Icons.map_outlined),
                        label: Text(_text(context, 'map')),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        )
        .toList();
  }

  String _typeLabel(String type) {
    return switch (type) {
      'hospital' => _text(context, 'hospitals'),
      'clinic' => _text(context, 'clinics'),
      'taxi' => _text(context, 'taxiStands'),
      'hotel' => _text(context, 'hotels'),
      'restaurant' => _text(context, 'restaurants'),
      'helpline' => _text(context, 'helpline'),
      'electrician' => _text(context, 'electrician'),
      'plumber' => _text(context, 'plumber'),
      'mechanic' => _text(context, 'mechanic'),
      'tourist_attraction' => _text(context, 'touristAttraction'),
      'other_service' => _text(context, 'otherService'),
      _ => type
          .split('_')
          .map((word) => word.isEmpty
              ? word
              : '${word[0].toUpperCase()}${word.substring(1)}')
          .join(' '),
    };
  }

  Widget _buildMapDirectory(BuildContext context) {
    final categoryTitle = _text(context, _titleKey).toLowerCase();
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(_icon, size: 34, color: Theme.of(context).colorScheme.primary),
            const SizedBox(height: 12),
            Text(
              _text(context, 'liveListingsTitle'),
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 8),
            Text(
              _text(context, 'liveListingsDescription')
                  .replaceAll('{category}', categoryTitle),
            ),
            const SizedBox(height: 18),
            if (_loadingDirectory)
              const Padding(
                padding: EdgeInsets.only(bottom: 12),
                child: LinearProgressIndicator(),
              ),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: () => _openMap(),
                icon: const Icon(Icons.travel_explore_rounded),
                label: Text(_text(context, _browseKey)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
