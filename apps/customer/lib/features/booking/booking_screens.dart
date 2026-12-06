import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_utilities/shared_utilities.dart';
import '../../core/config/env_config.dart';
import '../../core/repositories/customer_repository.dart';

class CheckoutScreen extends ConsumerStatefulWidget {
  final VenueModel venue;
  final FacilityModel facility;
  final AvailabilitySlot slot;

  const CheckoutScreen({
    super.key,
    required this.venue,
    required this.facility,
    required this.slot,
  });

  @override
  ConsumerState<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends ConsumerState<CheckoutScreen> {
  final _couponCtrl = TextEditingController();
  List<Map<String, dynamic>> _availableCoupons = [];
  double _couponDiscount = 0;
  String? _appliedCoupon;
  bool _useWallet = false;
  bool _useLoyalty = false;
  double _walletBalance = 0;
  int _loyaltyPoints = 0;
  String _selectedGateway = CustomerEnvConfig.allowTestGateway ? 'MOCK' : 'RAZORPAY';
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _loadBenefits();
  }

  Future<void> _loadBenefits() async {
    try {
      final repo = ref.read(customerRepoProvider);
      final w = await repo.getWallet();
      final l = await repo.getLoyaltyAccount();
      final c = await repo.getAvailableCoupons(organizationId: widget.venue.organizationId);
      if (mounted) {
        setState(() {
          _walletBalance = w.balance;
          _loyaltyPoints = l.pointsBalance;
          _availableCoupons = c;
          if (w.balance >= _payableTotal && _payableTotal > 0) {
            _useWallet = true;
          }
        });
      }
    } catch (_) {}
  }

  Future<void> _applyCoupon() async {
    final code = _couponCtrl.text.trim();
    if (code.isEmpty) return;
    try {
      final res = await ref.read(customerRepoProvider).validateCoupon(
            code,
            widget.slot.price,
            orgId: widget.venue.organizationId,
          );
      if (res['isValid'] == true && mounted) {
        setState(() {
          _appliedCoupon = code.toUpperCase();
          _couponDiscount = PlayHubFormatters.toDouble(res['discountAmount']);
        });
        showPlayHubSnackBar(context, 'Coupon $_appliedCoupon applied!');
      }
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    }
  }

  double get _payableTotal {
    var total = widget.slot.price - _couponDiscount;
    if (_useLoyalty) total -= _loyaltyPoints.clamp(0, total.toInt());
    return total < 0 ? 0 : total;
  }

  Future<void> _confirmAndPay() async {
    setState(() => _submitting = true);
    try {
      final repo = ref.read(customerRepoProvider);
      final idempKey = 'cust_${DateTime.now().millisecondsSinceEpoch}_${widget.facility.id.substring(0, 4)}';

      final booking = await repo.createBooking(
        facilityId: widget.facility.id,
        startTime: widget.slot.startTime,
        endTime: widget.slot.endTime,
        couponCode: _appliedCoupon,
        loyaltyPointsToRedeem: _useLoyalty ? _loyaltyPoints : 0,
        useWallet: _useWallet,
        idempotencyKey: idempKey,
      );

      if (!_useWallet && booking.status == 'PENDING' && booking.totalPrice > 0) {
        final order = await repo.createPaymentOrder(booking.id, _selectedGateway);
        final providerOrderId = (order['providerOrderId'] ?? order['id'] ?? '').toString();
        if (_selectedGateway == 'MOCK' && CustomerEnvConfig.allowTestGateway) {
          await repo.verifyPayment(
            providerOrderId: providerOrderId,
            providerPaymentId: 'mock_pay_${DateTime.now().millisecondsSinceEpoch}',
            providerSignature: 'mock_signature',
          );
        } else {
          if (mounted) {
            showPlayHubSnackBar(
              context,
              'Payment order $providerOrderId created. Complete checkout in $_selectedGateway.',
            );
          }
        }
      }

      if (!mounted) return;
      context.go('/booking-success/${booking.id}');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Checkout')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          PlayHubCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(widget.venue.name, style: tt.titleLarge),
                const SizedBox(height: 4),
                Text(widget.facility.name, style: tt.bodyLarge?.copyWith(color: PlayHubColors.primary)),
                const Divider(height: 20),
                Text(
                  '${PlayHubFormatters.shortDate(widget.slot.startDateTime)} • ${PlayHubFormatters.timeSlot(widget.slot.startDateTime, widget.slot.endDateTime)}',
                  style: tt.titleMedium,
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          PlayHubCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Offers & Rewards', style: tt.titleMedium),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _couponCtrl,
                        textCapitalization: TextCapitalization.characters,
                        decoration: const InputDecoration(hintText: 'Enter coupon (e.g. PLAYFIRST)'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    FilledButton(onPressed: _applyCoupon, child: const Text('Apply')),
                  ],
                ),
                if (_availableCoupons.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: _availableCoupons.take(4).map((c) {
                      final code = (c['code'] ?? '').toString();
                      final type = (c['discountType'] ?? 'FLAT').toString();
                      final val = (c['discountValue'] ?? '').toString();
                      final label = type == 'PERCENTAGE' ? '$code ($val% OFF)' : '$code (₹$val OFF)';
                      return ActionChip(
                        avatar: const Icon(Icons.local_offer_outlined, size: 16),
                        label: Text(label),
                        onPressed: () {
                          _couponCtrl.text = code;
                          _applyCoupon();
                        },
                      );
                    }).toList(),
                  ),
                ],
                if (_loyaltyPoints > 0) ...[
                  const SizedBox(height: 10),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('Redeem $_loyaltyPoints Loyalty Points'),
                    subtitle: const Text('1 Point = ₹1 discount'),
                    value: _useLoyalty,
                    onChanged: (v) => setState(() => _useLoyalty = v),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          PlayHubCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Payment Method', style: tt.titleMedium),
                const SizedBox(height: 8),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Pay using PlayHub Wallet'),
                  subtitle: Text('Available balance: ${PlayHubFormatters.currency(_walletBalance)}'),
                  value: _useWallet,
                  onChanged: _walletBalance >= _payableTotal ? (v) => setState(() => _useWallet = v) : null,
                ),
                if (!_useWallet)
                  Wrap(
                    spacing: 8,
                    children: [
                      if (CustomerEnvConfig.allowTestGateway) 'MOCK',
                      'RAZORPAY',
                      'STRIPE',
                    ].map((gw) {
                      return ChoiceChip(
                        label: Text(gw),
                        selected: _selectedGateway == gw,
                        onSelected: (_) => setState(() => _selectedGateway = gw),
                      );
                    }).toList(),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          PlayHubCard(
            child: Column(
              children: [
                _RowLine('Court Rate', PlayHubFormatters.currency(widget.slot.price)),
                if (_couponDiscount > 0)
                  _RowLine('Promo ($_appliedCoupon)', '-${PlayHubFormatters.currency(_couponDiscount)}', highlight: true),
                if (_useLoyalty)
                  _RowLine('Loyalty Points', '-${PlayHubFormatters.currency(_loyaltyPoints)}', highlight: true),
                const Divider(height: 20),
                _RowLine('Total Payable', PlayHubFormatters.currency(_payableTotal), bold: true),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: PlayHubPrimaryButton(
            label: 'Confirm & Pay ${PlayHubFormatters.currency(_payableTotal)}',
            isLoading: _submitting,
            onPressed: _confirmAndPay,
          ),
        ),
      ),
    );
  }
}

class _RowLine extends StatelessWidget {
  final String label;
  final String value;
  final bool highlight;
  final bool bold;
  const _RowLine(this.label, this.value, {this.highlight = false, this.bold = false});

  @override
  Widget build(BuildContext context) {
    final style = bold ? Theme.of(context).textTheme.titleMedium : Theme.of(context).textTheme.bodyMedium;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(label, style: style),
          const Spacer(),
          Text(value, style: style?.copyWith(color: highlight || bold ? PlayHubColors.primary : null)),
        ],
      ),
    );
  }
}

class BookingSuccessScreen extends StatelessWidget {
  final String bookingId;
  const BookingSuccessScreen({super.key, required this.bookingId});

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: PlayHubColors.primary.withValues(alpha: 0.16),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.check_circle_rounded, color: PlayHubColors.primary, size: 72),
              ),
              const SizedBox(height: 24),
              Text('Booking Confirmed!', style: tt.headlineMedium),
              const SizedBox(height: 8),
              Text('Your court is locked. Present the QR ticket at the venue entrance.', style: tt.bodyMedium, textAlign: TextAlign.center),
              const SizedBox(height: 28),
              PlayHubPrimaryButton(
                label: 'Open QR Gate Ticket',
                icon: Icons.qr_code_2_rounded,
                onPressed: () => context.go('/bookings/$bookingId/qr'),
              ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: () => context.go('/bookings/$bookingId'),
                icon: const Icon(Icons.receipt_long_rounded),
                label: const Text('View Booking Details'),
              ),
              const SizedBox(height: 12),
              TextButton(onPressed: () => context.go('/home'), child: const Text('Back to Home')),
            ],
          ),
        ),
      ),
    );
  }
}

class MyBookingsScreen extends ConsumerStatefulWidget {
  const MyBookingsScreen({super.key});

  @override
  ConsumerState<MyBookingsScreen> createState() => _MyBookingsScreenState();
}

class _MyBookingsScreenState extends ConsumerState<MyBookingsScreen> {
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
    setState(() { _loading = true; _error = null; });
    try {
      final list = await ref.read(customerRepoProvider).fetchMyBookings(
            status: _filter == 'ALL' ? null : _filter,
          );
      if (mounted) setState(() { _items = list; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('My Bookings')),
      body: Column(
        children: [
          SizedBox(
            height: 44,
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              children: ['ALL', 'CONFIRMED', 'PENDING', 'COMPLETED', 'CANCELLED'].map((f) {
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(f),
                    selected: _filter == f,
                    onSelected: (_) {
                      _filter = f;
                      _load();
                    },
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 8),
          Expanded(
            child: _loading
                ? const PlayHubLoadingState()
                : _error != null
                    ? PlayHubErrorState(message: _error!, onRetry: _load)
                    : _items.isEmpty
                        ? PlayHubEmptyState(
                            icon: Icons.event_note_outlined,
                            title: 'No bookings found',
                            message: 'Book a turf or court near you and manage it right here.',
                            actionLabel: 'Explore Venues',
                            onAction: () => context.go('/explore'),
                          )
                        : RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.separated(
                              padding: PlayHubSpacing.pagePadding,
                              itemCount: _items.length,
                              separatorBuilder: (_, _) => const SizedBox(height: 12),
                              itemBuilder: (_, i) {
                                final b = _items[i];
                                return PlayHubCard(
                                  onTap: () => context.push('/bookings/${b.id}').then((_) => _load()),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(child: Text(b.venueName, style: tt.titleMedium)),
                                          PlayHubStatusBadge(label: b.status),
                                        ],
                                      ),
                                      const SizedBox(height: 4),
                                      Text(b.facilityName, style: tt.bodyMedium),
                                      const SizedBox(height: 8),
                                      Row(
                                        children: [
                                          Text(
                                            '${PlayHubFormatters.shortDate(b.startTime)} • ${PlayHubFormatters.timeSlot(b.startTime, b.endTime)}',
                                            style: tt.bodySmall,
                                          ),
                                          const Spacer(),
                                          Text(
                                            PlayHubFormatters.currency(b.totalPrice),
                                            style: tt.titleMedium?.copyWith(color: PlayHubColors.primary),
                                          ),
                                        ],
                                      ),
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

class BookingDetailScreen extends ConsumerStatefulWidget {
  final String bookingId;
  const BookingDetailScreen({super.key, required this.bookingId});

  @override
  ConsumerState<BookingDetailScreen> createState() => _BookingDetailScreenState();
}

class _BookingDetailScreenState extends ConsumerState<BookingDetailScreen> {
  BookingModel? _booking;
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
      final b = await ref.read(customerRepoProvider).getMyBooking(widget.bookingId);
      if (mounted) setState(() { _booking = b; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  Future<void> _cancelBooking() async {
    final reasonCtrl = TextEditingController(text: 'Plans changed');
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancel Booking?'),
        content: TextField(controller: reasonCtrl, decoration: const InputDecoration(labelText: 'Cancellation reason')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Cancel Booking')),
        ],
      ),
    );
    if (confirm != true) return;
    try {
      await ref.read(customerRepoProvider).cancelBooking(widget.bookingId, reasonCtrl.text);
      await _load();
      if (mounted) showPlayHubSnackBar(context, 'Booking cancelled');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    }
  }

  Future<void> _rescheduleBooking(BookingModel b) async {
    if (b.facilityId.isEmpty) {
      showPlayHubSnackBar(context, 'Facility reference missing for reschedule', isError: true);
      return;
    }

    DateTime selectedDate = DateTime.now().add(const Duration(days: 1));
    List<AvailabilitySlot> slots = [];
    bool slotsLoading = true;
    String? slotError;
    bool initialized = false;

    Future<void> loadSlots(StateSetter setModalState, DateTime date) async {
      setModalState(() {
        selectedDate = date;
        slotsLoading = true;
        slotError = null;
      });
      try {
        final dateIso = date.toIso8601String().substring(0, 10);
        final list = await ref.read(customerRepoProvider).getFacilityAvailability(b.facilityId, dateIso);
        setModalState(() {
          slots = list.where((s) => s.isAvailable).toList();
          slotsLoading = false;
        });
      } catch (e) {
        setModalState(() {
          slotError = e.toString();
          slotsLoading = false;
        });
      }
    }

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          if (!initialized) {
            initialized = true;
            Future.microtask(() => loadSlots(setModalState, selectedDate));
          }
          final dates = List.generate(7, (i) => DateTime.now().add(Duration(days: i + 1)));

          return AlertDialog(
            title: const Text('Reschedule Time Slot'),
            content: SizedBox(
              width: 340,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    height: 38,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: dates.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 6),
                      itemBuilder: (_, i) {
                        final d = dates[i];
                        final isSel = d.day == selectedDate.day && d.month == selectedDate.month;
                        return ChoiceChip(
                          label: Text(PlayHubFormatters.shortDate(d)),
                          selected: isSel,
                          onSelected: (_) => loadSlots(setModalState, d),
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (slotsLoading)
                    const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()))
                  else if (slotError != null)
                    Text(slotError!, style: const TextStyle(color: PlayHubColors.error))
                  else if (slots.isEmpty)
                    const Text('No open slots available on this date.')
                  else
                    SizedBox(
                      height: 220,
                      child: ListView.builder(
                        itemCount: slots.length,
                        itemBuilder: (_, i) {
                          final slot = slots[i];
                          final start = slot.startDateTime ?? DateTime.now();
                          final end = slot.endDateTime ?? start.add(const Duration(hours: 1));
                          return ListTile(
                            contentPadding: EdgeInsets.zero,
                            title: Text(PlayHubFormatters.timeSlot(start, end)),
                            trailing: Text(PlayHubFormatters.currency(slot.price)),
                            onTap: () async {
                              Navigator.pop(ctx);
                              try {
                                await ref.read(customerRepoProvider).rescheduleBooking(
                                      b.id,
                                      slot.startTime,
                                      slot.endTime,
                                    );
                                await _load();
                                if (mounted) showPlayHubSnackBar(context, 'Booking rescheduled cleanly!');
                              } catch (e) {
                                if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
                              }
                            },
                          );
                        },
                      ),
                    ),
                ],
              ),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
            ],
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final b = _booking;
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Booking Details')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null || b == null
              ? PlayHubErrorState(message: _error ?? 'Not found', onRetry: _load)
              : ListView(
                  padding: PlayHubSpacing.pagePadding,
                  children: [
                    PlayHubCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(child: Text(b.venueName, style: tt.headlineSmall)),
                              PlayHubStatusBadge(label: b.status),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(b.facilityName, style: tt.bodyLarge),
                          const Divider(height: 22),
                          _RowLine('Date', PlayHubFormatters.shortDate(b.startTime)),
                          _RowLine('Time Slot', PlayHubFormatters.timeSlot(b.startTime, b.endTime)),
                          _RowLine('Amount Paid', PlayHubFormatters.currency(b.totalPrice), bold: true),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    if (b.status == 'CONFIRMED' || b.status == 'PENDING') ...[
                      PlayHubPrimaryButton(
                        label: 'Show Gate QR Pass',
                        icon: Icons.qr_code_2_rounded,
                        onPressed: () => context.push('/bookings/${b.id}/qr'),
                      ),
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: () => context.push('/matches/${b.id}/chat'),
                        icon: const Icon(Icons.forum_outlined),
                        label: const Text('Match Chat & Court Arrival'),
                      ),
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: () => _rescheduleBooking(b),
                        icon: const Icon(Icons.schedule_rounded),
                        label: const Text('Reschedule Slot'),
                      ),
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: _cancelBooking,
                        icon: const Icon(Icons.cancel_outlined, color: PlayHubColors.error),
                        label: const Text('Cancel Booking', style: TextStyle(color: PlayHubColors.error)),
                      ),
                    ],
                    const SizedBox(height: 10),
                    TextButton.icon(
                      onPressed: () => context.push('/disputes?bookingId=${b.id}'),
                      icon: const Icon(Icons.gavel_rounded),
                      label: const Text('Report Issue / File Payment Dispute'),
                    ),
                  ],
                ),
    );
  }
}

class QrTicketScreen extends ConsumerStatefulWidget {
  final String bookingId;
  const QrTicketScreen({super.key, required this.bookingId});

  @override
  ConsumerState<QrTicketScreen> createState() => _QrTicketScreenState();
}

class _QrTicketScreenState extends ConsumerState<QrTicketScreen> {
  QrPassModel? _pass;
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
      final p = await ref.read(customerRepoProvider).getQrPass(widget.bookingId);
      if (mounted) setState(() { _pass = p; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Entry QR Pass'),
        actions: [IconButton(icon: const Icon(Icons.refresh_rounded), onPressed: _load)],
      ),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null || _pass == null
              ? PlayHubErrorState(message: _error ?? 'QR unavailable', onRetry: _load)
              : Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: PlayHubCard(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text('Scan at Venue Check-In', style: tt.titleLarge),
                          const SizedBox(height: 16),
                          Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(18),
                            ),
                            child: QrImageView(data: _pass!.token, size: 220),
                          ),
                          const SizedBox(height: 16),
                          Text('Booking Ref: ${widget.bookingId.substring(0, 8).toUpperCase()}', style: tt.bodyMedium),
                          const SizedBox(height: 6),
                          Text('Rotating HMAC-signed token prevents screenshot reuse.', style: tt.bodySmall, textAlign: TextAlign.center),
                        ],
                      ),
                    ),
                  ),
                ),
    );
  }
}
