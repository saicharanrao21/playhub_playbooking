import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_utilities/shared_utilities.dart';
import '../../core/repositories/customer_repository.dart';
import '../../core/state/app_providers.dart';

class VenueDetailScreen extends ConsumerStatefulWidget {
  final String venueId;
  const VenueDetailScreen({super.key, required this.venueId});

  @override
  ConsumerState<VenueDetailScreen> createState() => _VenueDetailScreenState();
}

class _VenueDetailScreenState extends ConsumerState<VenueDetailScreen> {
  VenueModel? _venue;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final v = await ref.read(customerRepoProvider).getVenueDetails(widget.venueId);
      if (mounted) setState(() { _venue = v; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(_venue?.name ?? 'Venue Details')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null || _venue == null
              ? PlayHubErrorState(message: _error ?? 'Venue unavailable', onRetry: _load)
              : ListView(
                  padding: PlayHubSpacing.pagePadding,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(22),
                        gradient: const LinearGradient(
                          colors: [Color(0xFF065F46), Color(0xFF0F172A)],
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              PlayHubStatusBadge(label: _venue!.status, color: PlayHubColors.primaryBright),
                              const Spacer(),
                              InkWell(
                                onTap: () => context.push('/venues/${_venue!.id}/reviews'),
                                child: Chip(
                                  avatar: const Icon(Icons.star_rounded, color: PlayHubColors.amber, size: 16),
                                  label: Text('${_venue!.averageRating.toStringAsFixed(1)} (${_venue!.reviewCount})'),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),
                          Text(_venue!.name, style: tt.headlineMedium?.copyWith(color: Colors.white)),
                          const SizedBox(height: 6),
                          Text('${_venue!.address}, ${_venue!.city}', style: tt.bodyMedium?.copyWith(color: Colors.white70)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    if (_venue!.amenities.isNotEmpty) ...[
                      Text('Amenities & Infrastructure', style: tt.titleMedium),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: _venue!.amenities.map((a) => Chip(label: Text(a))).toList(),
                      ),
                      const SizedBox(height: 18),
                    ],
                    PlayHubSectionHeader(
                      title: 'Courts & Facilities (${_venue!.facilities.length})',
                      actionLabel: 'Reviews',
                      onAction: () => context.push('/venues/${_venue!.id}/reviews'),
                    ),
                    const SizedBox(height: 10),
                    if (_venue!.facilities.isEmpty)
                      const PlayHubEmptyState(
                        icon: Icons.sports_cricket_outlined,
                        title: 'No active courts',
                        message: 'Partner has not published courts for this venue yet.',
                      )
                    else
                      ..._venue!.facilities.map((f) => Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: PlayHubCard(
                              onTap: () => context.push('/venues/${_venue!.id}/slots?facilityId=${f.id}'),
                              child: Row(
                                children: [
                                  const Icon(Icons.grid_view_rounded, color: PlayHubColors.primary),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(f.name, style: tt.titleMedium),
                                        Text('${f.sportType} • ${f.defaultSlotDuration} min slot • Cap ${f.capacity}', style: tt.bodySmall),
                                      ],
                                    ),
                                  ),
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Text(PlayHubFormatters.currency(f.basePricePerHour), style: tt.titleMedium?.copyWith(color: PlayHubColors.primary)),
                                      Text('per slot', style: tt.bodySmall),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          )),
                  ],
                ),
      bottomNavigationBar: _venue == null || _venue!.facilities.isEmpty
          ? null
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: PlayHubPrimaryButton(
                  label: 'Check Live Slots & Book',
                  icon: Icons.calendar_today_rounded,
                  onPressed: () => context.push('/venues/${_venue!.id}/slots?facilityId=${_venue!.facilities.first.id}'),
                ),
              ),
            ),
    );
  }
}

class SlotAvailabilityScreen extends ConsumerStatefulWidget {
  final String venueId;
  final String? initialFacilityId;
  const SlotAvailabilityScreen({super.key, required this.venueId, this.initialFacilityId});

  @override
  ConsumerState<SlotAvailabilityScreen> createState() => _SlotAvailabilityScreenState();
}

class _SlotAvailabilityScreenState extends ConsumerState<SlotAvailabilityScreen> {
  VenueModel? _venue;
  String? _selectedFacilityId;
  DateTime _selectedDate = DateTime.now();
  List<AvailabilitySlot> _slots = [];
  AvailabilitySlot? _selectedSlot;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _selectedFacilityId = widget.initialFacilityId;
    _init();
  }

  Future<void> _init() async {
    setState(() { _loading = true; _error = null; });
    try {
      final repo = ref.read(customerRepoProvider);
      final venue = await repo.getVenueDetails(widget.venueId);
      final fId = _selectedFacilityId ?? (venue.facilities.isNotEmpty ? venue.facilities.first.id : null);
      List<AvailabilitySlot> slots = [];
      if (fId != null) {
        slots = await repo.getFacilityAvailability(fId, DateFormat('yyyy-MM-dd').format(_selectedDate));
      }
      if (mounted) {
        setState(() {
          _venue = venue;
          _selectedFacilityId = fId;
          _slots = slots;
          _selectedSlot = null;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  Future<void> _loadSlots() async {
    if (_selectedFacilityId == null) return;
    setState(() { _loading = true; _selectedSlot = null; _error = null; });
    try {
      final slots = await ref
          .read(customerRepoProvider)
          .getFacilityAvailability(_selectedFacilityId!, DateFormat('yyyy-MM-dd').format(_selectedDate));
      if (mounted) setState(() { _slots = slots; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(_venue?.name ?? 'Select Slot')),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_venue != null && _venue!.facilities.isNotEmpty)
            SizedBox(
              height: 48,
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                children: _venue!.facilities.map((f) {
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(f.name),
                      selected: f.id == _selectedFacilityId,
                      onSelected: (_) {
                        _selectedFacilityId = f.id;
                        _loadSlots();
                      },
                    ),
                  );
                }).toList(),
              ),
            ),
          const SizedBox(height: 8),
          SizedBox(
            height: 70,
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: 14,
              itemBuilder: (_, i) {
                final d = DateTime.now().add(Duration(days: i));
                final isSelected = d.year == _selectedDate.year && d.month == _selectedDate.month && d.day == _selectedDate.day;
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: InkWell(
                    onTap: () {
                      setState(() => _selectedDate = d);
                      _loadSlots();
                    },
                    borderRadius: BorderRadius.circular(14),
                    child: Container(
                      width: 60,
                      decoration: BoxDecoration(
                        color: isSelected ? PlayHubColors.primary : Theme.of(context).cardTheme.color,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: isSelected ? PlayHubColors.primary : PlayHubColors.darkBorder),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(DateFormat('EEE').format(d), style: tt.bodySmall?.copyWith(color: isSelected ? PlayHubColors.darkBg : null)),
                          Text('${d.day}', style: tt.titleLarge?.copyWith(color: isSelected ? PlayHubColors.darkBg : null)),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          const SizedBox(height: 14),
          Expanded(
            child: _loading
                ? const PlayHubLoadingState()
                : _error != null
                    ? PlayHubErrorState(message: _error!, onRetry: _loadSlots)
                    : _slots.isEmpty
                        ? const PlayHubEmptyState(
                            icon: Icons.event_busy_rounded,
                            title: 'No open slots on this date',
                            message: 'All courts are booked or the venue is closed. Pick another day.',
                          )
                        : GridView.builder(
                            padding: const EdgeInsets.all(16),
                            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              childAspectRatio: 2.35,
                              mainAxisSpacing: 10,
                              crossAxisSpacing: 10,
                            ),
                            itemCount: _slots.length,
                            itemBuilder: (_, i) {
                              final s = _slots[i];
                              final selected = _selectedSlot?.startTime == s.startTime;
                              return InkWell(
                                onTap: () => setState(() => _selectedSlot = s),
                                borderRadius: BorderRadius.circular(14),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                  decoration: BoxDecoration(
                                    color: selected
                                        ? PlayHubColors.primary.withValues(alpha: 0.2)
                                        : Theme.of(context).cardTheme.color,
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(
                                      color: selected ? PlayHubColors.primary : PlayHubColors.darkBorder,
                                      width: selected ? 1.8 : 1,
                                    ),
                                  ),
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(PlayHubFormatters.timeSlot(s.startDateTime, s.endDateTime), style: tt.bodyLarge),
                                      Text(PlayHubFormatters.currency(s.price), style: tt.bodySmall?.copyWith(color: PlayHubColors.primary)),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
          ),
        ],
      ),
      bottomNavigationBar: _selectedSlot == null
          ? null
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: PlayHubPrimaryButton(
                  label: 'Continue • ${PlayHubFormatters.currency(_selectedSlot!.price)}',
                  onPressed: () {
                    if (ref.read(authStateProvider).status != AuthStatus.authenticated) {
                      showPlayHubSnackBar(context, 'Please sign in to complete your booking');
                      context.go('/login');
                      return;
                    }
                    final fac = _venue!.facilities.firstWhere((f) => f.id == _selectedFacilityId);
                    context.push('/checkout', extra: {
                      'venue': _venue!,
                      'facility': fac,
                      'slot': _selectedSlot!,
                    });
                  },
                ),
              ),
            ),
    );
  }
}

class VenueReviewsScreen extends ConsumerStatefulWidget {
  final String venueId;
  const VenueReviewsScreen({super.key, required this.venueId});

  @override
  ConsumerState<VenueReviewsScreen> createState() => _VenueReviewsScreenState();
}

class _VenueReviewsScreenState extends ConsumerState<VenueReviewsScreen> {
  List<ReviewModel> _reviews = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ref.read(customerRepoProvider).getVenueReviews(widget.venueId);
      if (mounted) setState(() { _reviews = list; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openComposer() async {
    int rating = 5;
    final commentCtrl = TextEditingController();
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Rate Venue', style: Theme.of(ctx).textTheme.titleLarge),
              const SizedBox(height: 12),
              Row(
                children: List.generate(
                  5,
                  (i) => IconButton(
                    icon: Icon(
                      i < rating ? Icons.star_rounded : Icons.star_border_rounded,
                      color: PlayHubColors.amber,
                      size: 32,
                    ),
                    onPressed: () => setSheetState(() => rating = i + 1),
                  ),
                ),
              ),
              TextField(
                controller: commentCtrl,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Your review experience'),
              ),
              const SizedBox(height: 16),
              PlayHubPrimaryButton(
                label: 'Publish Review',
                onPressed: () async {
                  Navigator.pop(ctx);
                  try {
                    await ref.read(customerRepoProvider).submitReview(widget.venueId, rating, commentCtrl.text);
                    await _load();
                  } catch (e) {
                    if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
                  }
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Venue Reviews')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openComposer,
        icon: const Icon(Icons.rate_review_outlined),
        label: const Text('Write Review'),
      ),
      body: _loading
          ? const PlayHubLoadingState()
          : _reviews.isEmpty
              ? PlayHubEmptyState(
                  icon: Icons.reviews_outlined,
                  title: 'No reviews yet',
                  message: 'Be the first athlete to rate this venue.',
                  actionLabel: 'Write Review',
                  onAction: _openComposer,
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _reviews.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, i) {
                    final r = _reviews[i];
                    return PlayHubCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(r.userName, style: Theme.of(context).textTheme.titleMedium),
                              const Spacer(),
                              const Icon(Icons.star_rounded, color: PlayHubColors.amber, size: 16),
                              const SizedBox(width: 4),
                              Text('${r.rating}.0'),
                            ],
                          ),
                          if (r.comment != null && r.comment!.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Text(r.comment!),
                          ],
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
