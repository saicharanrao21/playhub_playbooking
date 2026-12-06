import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_utilities/shared_utilities.dart';
import '../../core/repositories/customer_repository.dart';
import '../../core/state/app_providers.dart';

class CustomerHomeScreen extends ConsumerStatefulWidget {
  const CustomerHomeScreen({super.key});

  @override
  ConsumerState<CustomerHomeScreen> createState() => _CustomerHomeScreenState();
}

class _CustomerHomeScreenState extends ConsumerState<CustomerHomeScreen> {
  List<VenueModel> _venues = [];
  List<Map<String, dynamic>> _categories = [];
  BookingModel? _nextBooking;
  bool _loading = true;
  String? _error;
  String? _selectedSport;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repo = ref.read(customerRepoProvider);
      final cityId = ref.read(selectedCityProvider)['id'];
      final results = await Future.wait([
        repo.discoverVenues(cityId: cityId, query: _selectedSport),
        repo.fetchCategories(),
      ]);
      BookingModel? next;
      if (ref.read(authStateProvider).status == AuthStatus.authenticated) {
        final bookings = await repo.fetchMyBookings(status: 'CONFIRMED');
        if (bookings.isNotEmpty) next = bookings.first;
      }
      if (!mounted) return;
      setState(() {
        _venues = results[0] as List<VenueModel>;
        _categories = results[1] as List<Map<String, dynamic>>;
        _nextBooking = next;
        _loading = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authStateProvider).user;
    final city = ref.watch(selectedCityProvider)['name'] ?? 'Hyderabad';
    final tt = Theme.of(context).textTheme;

    return Scaffold(
      appBar: AppBar(
        title: GestureDetector(
          onTap: () => context.push('/location').then((_) => _load()),
          child: Row(
            children: [
              const Icon(Icons.location_on_rounded, color: PlayHubColors.primary, size: 20),
              const SizedBox(width: 6),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Playing in', style: tt.bodySmall),
                  Row(
                    children: [
                      Text(city, style: tt.titleMedium),
                      const Icon(Icons.keyboard_arrow_down_rounded, size: 18),
                    ],
                  ),
                ],
              ),
            ],
          ),
        ),
        actions: [
          IconButton(
            tooltip: 'Map View',
            onPressed: () => context.push('/map'),
            icon: const Icon(Icons.map_outlined),
          ),
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => context.push('/notifications'),
            icon: const Icon(Icons.notifications_none_rounded),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const PlayHubLoadingState(label: 'Finding courts nearby...')
            : _error != null
                ? PlayHubErrorState(message: _error!, onRetry: _load)
                : ListView(
                    padding: PlayHubSpacing.pagePadding,
                    children: [
                      // Greeting & Hero Search Banner
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(22),
                          gradient: const LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [Color(0xFF064E3B), Color(0xFF0F172A)],
                          ),
                          border: Border.all(color: PlayHubColors.primary.withValues(alpha: 0.35)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              user != null ? 'Ready to play, ${user.fullName.split(' ').first}?' : 'Book Pro Turfs & Courts',
                              style: tt.headlineMedium?.copyWith(color: Colors.white),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Live court slots, instant UPI/Wallet checkout & QR gate entry.',
                              style: tt.bodyMedium?.copyWith(color: PlayHubColors.textLightSecondary),
                            ),
                            const SizedBox(height: 16),
                            InkWell(
                              onTap: () => context.go('/explore'),
                              borderRadius: BorderRadius.circular(14),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.08),
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(Icons.search_rounded, color: PlayHubColors.primaryBright),
                                    const SizedBox(width: 10),
                                    Text(
                                      'Search football turfs, badminton, tennis...',
                                      style: tt.bodyMedium?.copyWith(color: Colors.white70),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 20),

                      // Active Confirmed Booking Shortcut
                      if (_nextBooking != null) ...[
                        PlayHubCard(
                          borderColor: PlayHubColors.primary.withValues(alpha: 0.5),
                          onTap: () => context.push('/bookings/${_nextBooking!.id}'),
                          child: Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: PlayHubColors.primary.withValues(alpha: 0.15),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: const Icon(Icons.qr_code_rounded, color: PlayHubColors.primary),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text('Upcoming Match', style: tt.bodySmall?.copyWith(color: PlayHubColors.primaryBright)),
                                    Text('${_nextBooking!.venueName} • ${_nextBooking!.facilityName}', style: tt.titleMedium),
                                    Text(PlayHubFormatters.timeSlot(_nextBooking!.startTime, _nextBooking!.endTime), style: tt.bodySmall),
                                  ],
                                ),
                              ),
                              FilledButton.tonal(
                                onPressed: () => context.push('/bookings/${_nextBooking!.id}/qr'),
                                child: const Text('QR Pass'),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                      ],

                      // Sports Categories
                      PlayHubSectionHeader(title: 'Browse Sports', actionLabel: 'All Venues', onAction: () => context.go('/explore')),
                      const SizedBox(height: 10),
                      SizedBox(
                        height: 42,
                        child: ListView(
                          scrollDirection: Axis.horizontal,
                          children: [
                            Padding(
                              padding: const EdgeInsets.only(right: 8),
                              child: FilterChip(
                                label: const Text('All'),
                                selected: _selectedSport == null,
                                onSelected: (_) {
                                  _selectedSport = null;
                                  _load();
                                },
                              ),
                            ),
                            ..._categories.map((cat) {
                              final name = (cat['name'] ?? '').toString();
                              return Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: FilterChip(
                                  label: Text(name),
                                  selected: _selectedSport == name,
                                  onSelected: (_) {
                                    _selectedSport = _selectedSport == name ? null : name;
                                    _load();
                                  },
                                ),
                              );
                            }),
                          ],
                        ),
                      ),
                      const SizedBox(height: 22),

                      PlayHubSectionHeader(
                        title: 'Featured Arenas (${_venues.length})',
                        actionLabel: 'Map',
                        onAction: () => context.push('/map'),
                      ),
                      const SizedBox(height: 12),
                      if (_venues.isEmpty)
                        PlayHubEmptyState(
                          icon: Icons.stadium_outlined,
                          title: 'No venues match right now',
                          message: 'Try clearing your sport filter or changing city.',
                          actionLabel: 'Reset Filter',
                          onAction: () {
                            _selectedSport = null;
                            _load();
                          },
                        )
                      else
                        ..._venues.map((v) => Padding(
                              padding: const EdgeInsets.only(bottom: 14),
                              child: VenueSummaryCard(venue: v, onTap: () => context.push('/venues/${v.id}')),
                            )),
                    ],
                  ),
      ),
    );
  }
}

class VenueSummaryCard extends StatelessWidget {
  final VenueModel venue;
  final VoidCallback onTap;

  const VenueSummaryCard({super.key, required this.venue, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return PlayHubCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  gradient: const LinearGradient(
                    colors: [PlayHubColors.primaryDeep, PlayHubColors.darkSurfaceElevated],
                  ),
                ),
                child: const Icon(Icons.sports_soccer_rounded, color: Colors.white, size: 28),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(venue.name, style: tt.titleMedium, maxLines: 1, overflow: TextOverflow.ellipsis),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        const Icon(Icons.place_outlined, size: 14, color: PlayHubColors.textLightSecondary),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            '${venue.address}, ${venue.city}',
                            style: tt.bodySmall,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: PlayHubColors.amber.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.star_rounded, color: PlayHubColors.amber, size: 15),
                    const SizedBox(width: 3),
                    Text(
                      venue.averageRating.toStringAsFixed(1),
                      style: tt.bodySmall?.copyWith(color: PlayHubColors.amber, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Text(
                'From ${PlayHubFormatters.currency(venue.startingPrice)}/hr',
                style: tt.titleMedium?.copyWith(color: PlayHubColors.primary),
              ),
              const Spacer(),
              if (venue.distanceKm != null)
                Text('${venue.distanceKm!.toStringAsFixed(1)} km away', style: tt.bodySmall),
              const SizedBox(width: 8),
              const Icon(Icons.arrow_forward_ios_rounded, size: 14),
            ],
          ),
        ],
      ),
    );
  }
}

class ExploreSearchScreen extends ConsumerStatefulWidget {
  const ExploreSearchScreen({super.key});

  @override
  ConsumerState<ExploreSearchScreen> createState() => _ExploreSearchScreenState();
}

class _ExploreSearchScreenState extends ConsumerState<ExploreSearchScreen> {
  final _searchCtrl = TextEditingController();
  List<VenueModel> _results = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _search();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _search() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final venues = await ref.read(customerRepoProvider).discoverVenues(
            query: _searchCtrl.text,
            cityId: ref.read(selectedCityProvider)['id'],
          );
      if (mounted) setState(() => _results = venues);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Explore Arenas'),
        actions: [
          IconButton(icon: const Icon(Icons.map_rounded), onPressed: () => context.push('/map')),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            child: TextField(
              controller: _searchCtrl,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _search(),
              decoration: InputDecoration(
                hintText: 'Search venue name, sport, or locality...',
                prefixIcon: const Icon(Icons.search_rounded),
                suffixIcon: IconButton(icon: const Icon(Icons.tune_rounded), onPressed: _search),
              ),
            ),
          ),
          Expanded(
            child: _loading
                ? const PlayHubLoadingState()
                : _error != null
                    ? PlayHubErrorState(message: _error!, onRetry: _search)
                    : _results.isEmpty
                        ? PlayHubEmptyState(
                            icon: Icons.search_off_rounded,
                            title: 'No matching venues',
                            message: 'Try another search keyword or widen your area.',
                            actionLabel: 'Show All Venues',
                            onAction: () {
                              _searchCtrl.clear();
                              _search();
                            },
                          )
                        : ListView.separated(
                            padding: PlayHubSpacing.pagePadding,
                            itemCount: _results.length,
                            separatorBuilder: (_, _) => const SizedBox(height: 12),
                            itemBuilder: (_, i) => VenueSummaryCard(
                              venue: _results[i],
                              onTap: () => context.push('/venues/${_results[i].id}'),
                            ),
                          ),
          ),
        ],
      ),
    );
  }
}

class MapDiscoveryScreen extends ConsumerStatefulWidget {
  const MapDiscoveryScreen({super.key});

  @override
  ConsumerState<MapDiscoveryScreen> createState() => _MapDiscoveryScreenState();
}

class _MapDiscoveryScreenState extends ConsumerState<MapDiscoveryScreen> {
  LatLng _center = const LatLng(17.4401, 78.3489);
  List<VenueModel> _venues = [];
  VenueModel? _selected;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ref.read(customerRepoProvider).discoverVenues(
            latitude: _center.latitude,
            longitude: _center.longitude,
          );
      if (mounted) {
        setState(() {
          _venues = list;
          _selected = list.isNotEmpty ? list.first : null;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _locateMe() async {
    try {
      final perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) return;
      final pos = await Geolocator.getCurrentPosition();
      setState(() => _center = LatLng(pos.latitude, pos.longitude));
      await _load();
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Nearby Arenas Map'),
        actions: [
          IconButton(icon: const Icon(Icons.my_location_rounded), onPressed: _locateMe),
        ],
      ),
      body: Stack(
        children: [
          FlutterMap(
            options: MapOptions(initialCenter: _center, initialZoom: 12.5),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.playhub.customer',
              ),
              MarkerLayer(
                markers: _venues
                    .map(
                      (v) => Marker(
                        point: LatLng(v.latitude, v.longitude),
                        width: 44,
                        height: 44,
                        child: GestureDetector(
                          onTap: () => setState(() => _selected = v),
                          child: Container(
                            decoration: BoxDecoration(
                              color: _selected?.id == v.id ? PlayHubColors.primary : PlayHubColors.darkSurface,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                            ),
                            child: Icon(
                              Icons.sports_soccer_rounded,
                              size: 22,
                              color: _selected?.id == v.id ? PlayHubColors.darkBg : PlayHubColors.primary,
                            ),
                          ),
                        ),
                      ),
                    )
                    .toList(),
              ),
            ],
          ),
          if (_loading)
            const Positioned(top: 16, left: 16, right: 16, child: LinearProgressIndicator()),
          if (_selected != null)
            Positioned(
              left: 16,
              right: 16,
              bottom: 20,
              child: VenueSummaryCard(
                venue: _selected!,
                onTap: () => context.push('/venues/${_selected!.id}'),
              ),
            ),
        ],
      ),
    );
  }
}

class LocationSelectionScreen extends ConsumerStatefulWidget {
  const LocationSelectionScreen({super.key});

  @override
  ConsumerState<LocationSelectionScreen> createState() => _LocationSelectionScreenState();
}

class _LocationSelectionScreenState extends ConsumerState<LocationSelectionScreen> {
  List<Map<String, dynamic>> _cities = [];
  bool _loading = true;
  bool _detectingGps = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await ref.read(customerRepoProvider).fetchCities();
      if (mounted) setState(() { _cities = list; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _useCurrentLocation() async {
    setState(() => _detectingGps = true);
    try {
      final perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        if (mounted) showPlayHubSnackBar(context, 'Location permission denied', isError: true);
        return;
      }
      final pos = await Geolocator.getCurrentPosition();
      final geo = await ref.read(customerRepoProvider).reverseGeocode(pos.latitude, pos.longitude);
      final cityName = (geo['city'] ?? 'Current Area').toString();
      ref.read(selectedCityProvider.notifier).state = {'id': '', 'name': cityName};
      if (mounted) context.pop();
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _detectingGps = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Select City')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          PlayHubCard(
            onTap: _detectingGps ? null : _useCurrentLocation,
            child: Row(
              children: [
                const Icon(Icons.my_location_rounded, color: PlayHubColors.primary),
                const SizedBox(width: 12),
                const Expanded(child: Text('Detect My Current Location (GPS)')),
                if (_detectingGps) const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Text('Supported PlayHub Cities', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 10),
          if (_loading)
            const PlayHubLoadingState()
          else
            ..._cities.map((c) {
              final id = (c['id'] ?? '').toString();
              final name = (c['name'] ?? '').toString();
              return ListTile(
                leading: const Icon(Icons.location_city_rounded),
                title: Text(name),
                subtitle: Text((c['state'] ?? 'India').toString()),
                onTap: () {
                  ref.read(selectedCityProvider.notifier).state = {'id': id, 'name': name};
                  context.pop();
                },
              );
            }),
        ],
      ),
    );
  }
}
