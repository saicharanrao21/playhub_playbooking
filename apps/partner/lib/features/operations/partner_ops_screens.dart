import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_utilities/shared_utilities.dart';
import '../../core/repositories/partner_repository.dart';
import '../../core/state/partner_providers.dart';

class PartnerBookingsScreen extends ConsumerStatefulWidget {
  const PartnerBookingsScreen({super.key});

  @override
  ConsumerState<PartnerBookingsScreen> createState() => _PartnerBookingsScreenState();
}

class _PartnerBookingsScreenState extends ConsumerState<PartnerBookingsScreen> {
  List<BookingModel> _items = [];
  String _filter = 'ALL';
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
    setState(() { _loading = true; _error = null; });
    try {
      final list = await ref.read(partnerRepoProvider).getBookings(orgId);
      if (mounted) setState(() { _items = list; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  Future<void> _action(String action, BookingModel b) async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    final repo = ref.read(partnerRepoProvider);
    try {
      switch (action) {
        case 'ACCEPT':
          await repo.acceptBooking(orgId, b.id);
          break;
        case 'REJECT':
          await repo.rejectBooking(orgId, b.id, 'Unavailable slot maintenance');
          break;
        case 'COMPLETE':
          await repo.completeBooking(orgId, b.id);
          break;
        case 'NO_SHOW':
          await repo.markNoShow(orgId, b.id);
          break;
      }
      await _load();
      if (mounted) showPlayHubSnackBar(context, 'Booking updated ($action)');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _filter == 'ALL' ? _items : _items.where((b) => b.status == _filter).toList();
    final tt = Theme.of(context).textTheme;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Booking Queue'),
        actions: [IconButton(icon: const Icon(Icons.refresh_rounded), onPressed: _load)],
      ),
      body: Column(
        children: [
          SizedBox(
            height: 44,
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              children: ['ALL', 'PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED'].map((f) {
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(f),
                    selected: _filter == f,
                    onSelected: (_) => setState(() => _filter = f),
                  ),
                );
              }).toList(),
            ),
          ),
          Expanded(
            child: _loading
                ? const PlayHubLoadingState()
                : _error != null
                    ? PlayHubErrorState(message: _error!, onRetry: _load)
                    : filtered.isEmpty
                        ? const PlayHubEmptyState(
                            icon: Icons.event_available_outlined,
                            title: 'No matching bookings',
                            message: 'Bookings from PlayHub customers appear here in real time.',
                          )
                        : RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.separated(
                              padding: PlayHubSpacing.pagePadding,
                              itemCount: filtered.length,
                              separatorBuilder: (_, _) => const SizedBox(height: 12),
                              itemBuilder: (_, i) {
                                final b = filtered[i];
                                return PlayHubCard(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(child: Text(b.customerName ?? b.customerEmail ?? 'Player', style: tt.titleMedium)),
                                          PlayHubStatusBadge(label: b.status),
                                        ],
                                      ),
                                      const SizedBox(height: 4),
                                      Text('${b.venueName} • ${b.facilityName}', style: tt.bodyMedium),
                                      const SizedBox(height: 4),
                                      Row(
                                        children: [
                                          Text(
                                            '${PlayHubFormatters.shortDate(b.startTime)} • ${PlayHubFormatters.timeSlot(b.startTime, b.endTime)}',
                                            style: tt.bodySmall,
                                          ),
                                          const Spacer(),
                                          Text(PlayHubFormatters.currency(b.totalPrice), style: tt.titleMedium),
                                        ],
                                      ),
                                      if (b.status == 'PENDING' || b.status == 'CONFIRMED' || b.status == 'CHECKED_IN') ...[
                                        const Divider(height: 20),
                                        Wrap(
                                          spacing: 8,
                                          children: [
                                            if (b.status == 'PENDING')
                                              FilledButton.tonal(onPressed: () => _action('ACCEPT', b), child: const Text('Accept')),
                                            if (b.status == 'PENDING')
                                              TextButton(onPressed: () => _action('REJECT', b), child: const Text('Reject')),
                                            if (b.status == 'CONFIRMED')
                                              TextButton(onPressed: () => _action('NO_SHOW', b), child: const Text('Mark No-Show')),
                                            if (b.status == 'CONFIRMED' || b.status == 'CHECKED_IN')
                                              FilledButton.tonal(onPressed: () => _action('COMPLETE', b), child: const Text('Complete')),
                                          ],
                                        ),
                                      ],
                                    ],
                                  ),
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }
}

class PartnerQrCheckInScreen extends ConsumerStatefulWidget {
  const PartnerQrCheckInScreen({super.key});

  @override
  ConsumerState<PartnerQrCheckInScreen> createState() => _PartnerQrCheckInScreenState();
}

class _PartnerQrCheckInScreenState extends ConsumerState<PartnerQrCheckInScreen> {
  final _tokenCtrl = TextEditingController();
  bool _verifying = false;
  Map<String, dynamic>? _lastResult;

  Future<void> _submitToken(String token) async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null || _verifying || token.trim().isEmpty) return;
    setState(() => _verifying = true);
    try {
      final res = await ref.read(partnerRepoProvider).checkInQr(orgId, token);
      if (mounted) {
        setState(() { _lastResult = res; _verifying = false; });
        _tokenCtrl.clear();
        showPlayHubSnackBar(context, 'Player checked in cleanly!');
      }
    } catch (e) {
      if (mounted) {
        setState(() => _verifying = false);
        showPlayHubSnackBar(context, e.toString(), isError: true);
      }
    }
  }

  @override
  void dispose() {
    _tokenCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Gate QR Check-In')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(20),
            child: SizedBox(
              height: 280,
              child: MobileScanner(
                onDetect: (capture) {
                  final raw = capture.barcodes.firstOrNull?.rawValue;
                  if (raw != null && raw.isNotEmpty) {
                    _submitToken(raw);
                  }
                },
              ),
            ),
          ),
          const SizedBox(height: 18),
          PlayHubCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Manual Token Check-In', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 10),
                TextField(
                  controller: _tokenCtrl,
                  decoration: const InputDecoration(hintText: 'Paste player QR check-in token'),
                ),
                const SizedBox(height: 12),
                PlayHubPrimaryButton(
                  label: 'Verify & Check-In',
                  isLoading: _verifying,
                  onPressed: () => _submitToken(_tokenCtrl.text),
                ),
              ],
            ),
          ),
          if (_lastResult != null) ...[
            const SizedBox(height: 16),
            PlayHubCard(
              borderColor: PlayHubColors.success,
              child: ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.verified_rounded, color: PlayHubColors.success),
                title: const Text('Check-In Verified'),
                subtitle: Text('Booking ${_lastResult!['bookingId'] ?? _lastResult!['id'] ?? ''}'),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
