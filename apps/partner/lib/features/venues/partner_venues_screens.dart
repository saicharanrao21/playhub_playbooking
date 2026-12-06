import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_utilities/shared_utilities.dart';
import '../../core/repositories/partner_repository.dart';
import '../../core/state/partner_providers.dart';

class PartnerVenuesScreen extends ConsumerStatefulWidget {
  const PartnerVenuesScreen({super.key});

  @override
  ConsumerState<PartnerVenuesScreen> createState() => _PartnerVenuesScreenState();
}

class _PartnerVenuesScreenState extends ConsumerState<PartnerVenuesScreen> {
  List<VenueModel> _venues = [];
  List<Map<String, dynamic>> _businesses = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repo = ref.read(partnerRepoProvider);
      final v = await repo.getVenues(orgId);
      final b = await repo.getBusinesses(orgId);
      if (mounted) setState(() { _venues = v; _businesses = b; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  Future<void> _createVenueModal() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    if (_businesses.isEmpty) {
      await ref.read(partnerRepoProvider).createBusiness(orgId, 'Partner Sports Venture', 'PlayHub Arena');
      _businesses = await ref.read(partnerRepoProvider).getBusinesses(orgId);
    }
    final bizId = _businesses.first['id'].toString();
    final nameCtrl = TextEditingController();
    final addrCtrl = TextEditingController();
    final cityCtrl = TextEditingController(text: 'Hyderabad');
    final pinCtrl = TextEditingController(text: '500081');

    if (!mounted) return;
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Add Sports Venue', style: Theme.of(ctx).textTheme.titleLarge),
            const SizedBox(height: 12),
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Venue Name')),
            const SizedBox(height: 10),
            TextField(controller: addrCtrl, decoration: const InputDecoration(labelText: 'Street Address')),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(child: TextField(controller: cityCtrl, decoration: const InputDecoration(labelText: 'City'))),
                const SizedBox(width: 10),
                Expanded(child: TextField(controller: pinCtrl, decoration: const InputDecoration(labelText: 'Postal Code'))),
              ],
            ),
            const SizedBox(height: 16),
            PlayHubPrimaryButton(
              label: 'Create Venue',
              onPressed: () async {
                if (nameCtrl.text.trim().isEmpty || addrCtrl.text.trim().isEmpty) {
                  showPlayHubSnackBar(ctx, 'Venue name and address are required', isError: true);
                  return;
                }
                Navigator.pop(ctx);
                try {
                  await ref.read(partnerRepoProvider).createVenue(
                        orgId: orgId,
                        businessId: bizId,
                        name: nameCtrl.text,
                        address: addrCtrl.text,
                        city: cityCtrl.text,
                        state: 'Telangana',
                        postalCode: pinCtrl.text,
                      );
                  await _load();
                  if (mounted) showPlayHubSnackBar(context, 'Venue created');
                } catch (e) {
                  if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
                }
              },
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Venues & Courts')),
      floatingActionButton: FloatingActionButton.extended(onPressed: _createVenueModal, icon: const Icon(Icons.add), label: const Text('Add Venue')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null
              ? PlayHubErrorState(message: _error!, onRetry: _load)
              : _venues.isEmpty
              ? PlayHubEmptyState(
                  icon: Icons.stadium_outlined,
                  title: 'No Venues Registered',
                  message: 'Create your first sports venue and configure courts, pricing & slots.',
                  actionLabel: 'Create Venue',
                  onAction: _createVenueModal,
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _venues.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, i) {
                    final v = _venues[i];
                    return PlayHubCard(
                      onTap: () => context.push('/venues/${v.id}'),
                      child: Row(
                        children: [
                          const Icon(Icons.stadium_rounded, color: PlayHubColors.partnerAccentBright, size: 32),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(v.name, style: Theme.of(context).textTheme.titleMedium),
                                Text('${v.address}, ${v.city}', style: Theme.of(context).textTheme.bodySmall),
                              ],
                            ),
                          ),
                          PlayHubStatusBadge(label: v.status),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}

class PartnerVenueDetailScreen extends ConsumerStatefulWidget {
  final String venueId;
  const PartnerVenueDetailScreen({super.key, required this.venueId});

  @override
  ConsumerState<PartnerVenueDetailScreen> createState() => _PartnerVenueDetailScreenState();
}

class _PartnerVenueDetailScreenState extends ConsumerState<PartnerVenueDetailScreen> {
  VenueModel? _venue;
  List<FacilityModel> _facilities = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repo = ref.read(partnerRepoProvider);
      final v = await repo.getVenueDetails(orgId, widget.venueId);
      final f = await repo.getFacilities(orgId, widget.venueId);
      if (mounted) setState(() { _venue = v; _facilities = f; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  Future<void> _addCourtModal() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    final cats = await ref.read(partnerRepoProvider).getCategories();
    if (cats.isEmpty) return;
    final catId = cats.first['id'].toString();
    final nameCtrl = TextEditingController();
    final capCtrl = TextEditingController(text: '10');

    if (!mounted) return;
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Add Court / Turf', style: Theme.of(ctx).textTheme.titleLarge),
            const SizedBox(height: 12),
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Court Name (e.g. Court B)')),
            const SizedBox(height: 10),
            TextField(controller: capCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Max Players')),
            const SizedBox(height: 16),
            PlayHubPrimaryButton(
              label: 'Save Court',
              onPressed: () async {
                if (nameCtrl.text.trim().isEmpty) {
                  showPlayHubSnackBar(ctx, 'Court name is required', isError: true);
                  return;
                }
                Navigator.pop(ctx);
                try {
                  await ref.read(partnerRepoProvider).createFacility(
                        orgId: orgId,
                        venueId: widget.venueId,
                        categoryId: catId,
                        name: nameCtrl.text,
                        capacity: int.tryParse(capCtrl.text) ?? 10,
                        slotDuration: 60,
                      );
                  await _load();
                  if (mounted) showPlayHubSnackBar(context, 'Court added cleanly');
                } catch (e) {
                  if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
                }
              },
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _setDefaultHours() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    const days = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
    final payload = days
        .map((d) => {'dayOfWeek': d, 'openingTime': '06:00', 'closingTime': '23:00', 'isClosed': false})
        .toList();
    try {
      await ref.read(partnerRepoProvider).updateOperatingHours(orgId, widget.venueId, payload);
      if (mounted) showPlayHubSnackBar(context, 'Operating hours saved (06:00 - 23:00 daily)');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_venue?.name ?? 'Venue Config'),
        actions: [
          TextButton(onPressed: _setDefaultHours, child: const Text('Sync 6AM-11PM Hours')),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(onPressed: _addCourtModal, icon: const Icon(Icons.add), label: const Text('Add Court')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null
              ? PlayHubErrorState(message: _error!, onRetry: _load)
              : ListView(
              padding: PlayHubSpacing.pagePadding,
              children: [
                Text('Courts & Facilities (${_facilities.length})', style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 12),
                ..._facilities.map((f) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: PlayHubCard(
                        onTap: () => context.push('/venues/${widget.venueId}/facilities/${f.id}'),
                        child: Row(
                          children: [
                            const Icon(Icons.sports_tennis_rounded, color: PlayHubColors.partnerAccentBright),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(f.name, style: Theme.of(context).textTheme.titleMedium),
                                  Text('${f.defaultSlotDuration} min • Base ${PlayHubFormatters.currency(f.basePricePerHour)}', style: Theme.of(context).textTheme.bodySmall),
                                ],
                              ),
                            ),
                            const Icon(Icons.chevron_right_rounded),
                          ],
                        ),
                      ),
                    )),
              ],
            ),
    );
  }
}

class PartnerCourtPricingBlockScreen extends ConsumerStatefulWidget {
  final String venueId;
  final String facilityId;
  const PartnerCourtPricingBlockScreen({super.key, required this.venueId, required this.facilityId});

  @override
  ConsumerState<PartnerCourtPricingBlockScreen> createState() => _PartnerCourtPricingBlockScreenState();
}

class _PartnerCourtPricingBlockScreenState extends ConsumerState<PartnerCourtPricingBlockScreen> {
  final _ruleNameCtrl = TextEditingController(text: 'Standard Hourly Rate');
  final _priceCtrl = TextEditingController(text: '1000');
  final _reasonCtrl = TextEditingController(text: 'Maintenance window');
  bool _saving = false;

  Future<void> _savePriceRule() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    setState(() => _saving = true);
    try {
      await ref.read(partnerRepoProvider).addPricingRule(
            orgId: orgId,
            facilityId: widget.facilityId,
            name: _ruleNameCtrl.text,
            pricePerSlot: double.tryParse(_priceCtrl.text) ?? 1000,
          );
      if (mounted) showPlayHubSnackBar(context, 'Pricing rule created');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _blockTomorrowMorning() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    final start = DateTime.now().add(const Duration(days: 1)).copyWith(hour: 7, minute: 0, second: 0);
    final end = start.add(const Duration(hours: 2));
    setState(() => _saving = true);
    try {
      await ref.read(partnerRepoProvider).createAvailabilityBlock(
            orgId: orgId,
            facilityId: widget.facilityId,
            startTimeIso: start.toUtc().toIso8601String(),
            endTimeIso: end.toUtc().toIso8601String(),
            reason: _reasonCtrl.text,
          );
      if (mounted) showPlayHubSnackBar(context, 'Blocked tomorrow 7:00-9:00 AM');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Pricing & Slot Blocking')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          PlayHubCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Create Pricing Rule', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 12),
                TextField(controller: _ruleNameCtrl, decoration: const InputDecoration(labelText: 'Rule Name')),
                const SizedBox(height: 10),
                TextField(controller: _priceCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Price per Slot (INR)')),
                const SizedBox(height: 14),
                PlayHubPrimaryButton(label: 'Save Pricing Rule', isLoading: _saving, onPressed: _savePriceRule),
              ],
            ),
          ),
          const SizedBox(height: 18),
          PlayHubCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Block Maintenance Window', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 10),
                TextField(controller: _reasonCtrl, decoration: const InputDecoration(labelText: 'Block Reason')),
                const SizedBox(height: 14),
                OutlinedButton.icon(
                  onPressed: _saving ? null : _blockTomorrowMorning,
                  icon: const Icon(Icons.block_rounded),
                  label: const Text('Block Tomorrow 07:00 - 09:00'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
