import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_utilities/shared_utilities.dart';
import '../../core/repositories/partner_repository.dart';
import '../../core/state/partner_providers.dart';

class PartnerFinanceScreen extends ConsumerStatefulWidget {
  const PartnerFinanceScreen({super.key});

  @override
  ConsumerState<PartnerFinanceScreen> createState() => _PartnerFinanceScreenState();
}

class _PartnerFinanceScreenState extends ConsumerState<PartnerFinanceScreen> {
  PartnerFinancialSummary _summary = const PartnerFinancialSummary();
  List<Map<String, dynamic>> _ledger = [];
  List<Map<String, dynamic>> _payouts = [];
  List<Map<String, dynamic>> _settlements = [];
  final _amtCtrl = TextEditingController();
  bool _loading = true;
  bool _requesting = false;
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
      final s = await repo.getFinanceSummary(orgId);
      final l = await repo.getLedger(orgId);
      final p = await repo.getPayouts(orgId);
      final st = await repo.getSettlements(orgId);
      if (mounted) {
        setState(() {
          _summary = s;
          _ledger = l;
          _payouts = p;
          _settlements = st;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  Future<void> _requestPayout() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    final amt = double.tryParse(_amtCtrl.text.trim()) ?? 0;
    if (orgId == null || amt <= 0) {
      showPlayHubSnackBar(context, 'Enter valid payout amount', isError: true);
      return;
    }
    setState(() => _requesting = true);
    try {
      await ref.read(partnerRepoProvider).requestPayout(orgId, amt);
      _amtCtrl.clear();
      await _load();
      if (mounted) showPlayHubSnackBar(context, 'Payout request initiated');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _requesting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Revenue & Payouts')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null
              ? PlayHubErrorState(message: _error!, onRetry: _load)
              : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: PlayHubSpacing.pagePadding,
                children: [
                  PlayHubCard(
                    borderColor: PlayHubColors.success.withValues(alpha: 0.45),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Available Settlement Balance', style: tt.bodyMedium),
                        const SizedBox(height: 6),
                        Text(PlayHubFormatters.currency(_summary.availableBalance, exact: true),
                            style: tt.displaySmall?.copyWith(color: PlayHubColors.success)),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _amtCtrl,
                                keyboardType: TextInputType.number,
                                decoration: const InputDecoration(hintText: 'Payout Amount (INR)'),
                              ),
                            ),
                            const SizedBox(width: 10),
                            FilledButton(
                              onPressed: _requesting ? null : _requestPayout,
                              child: const Text('Withdraw'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text('Recent Payouts (${_payouts.length})', style: tt.titleLarge),
                  const SizedBox(height: 8),
                  if (_payouts.isEmpty)
                    const PlayHubCard(child: Text('No payouts initiated yet.'))
                  else
                    ..._payouts.take(10).map((p) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: PlayHubCard(
                            child: Row(
                              children: [
                                Expanded(child: Text('${p['provider'] ?? 'BANK'} Payout')),
                                Text(PlayHubFormatters.currency(PlayHubFormatters.toDouble(p['amount'])), style: tt.titleMedium),
                                const SizedBox(width: 10),
                                PlayHubStatusBadge(label: (p['status'] ?? 'PROCESSING').toString()),
                              ],
                            ),
                          ),
                        )),
                  const SizedBox(height: 18),
                  Text('Settlement Batches (${_settlements.length})', style: tt.titleLarge),
                  const SizedBox(height: 8),
                  if (_settlements.isEmpty)
                    const PlayHubCard(child: Text('No finalized settlements generated yet.'))
                  else
                    ..._settlements.take(10).map((s) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: PlayHubCard(
                            child: Row(
                              children: [
                                Expanded(child: Text('Net ${PlayHubFormatters.currency(PlayHubFormatters.toDouble(s['netAmount']))}')),
                                Text('Gross ${PlayHubFormatters.currency(PlayHubFormatters.toDouble(s['grossAmount']))}', style: tt.bodySmall),
                                const SizedBox(width: 10),
                                PlayHubStatusBadge(label: (s['status'] ?? 'FINALIZED').toString()),
                              ],
                            ),
                          ),
                        )),
                  const SizedBox(height: 18),
                  Text('Double-Entry Ledger (${_ledger.length})', style: tt.titleLarge),
                  const SizedBox(height: 8),
                  ..._ledger.take(15).map((e) {
                        final txType = (e['type'] ?? e['account'] ?? 'TRANSACTION').toString();
                        final desc = (e['description'] ?? e['transaction']?['description'] ?? 'Entry').toString();
                        final amount = e['amount'] != null
                            ? (txType == 'REFUND' || txType == 'PAYOUT'
                                ? -PlayHubFormatters.toDouble(e['amount'])
                                : PlayHubFormatters.toDouble(e['amount']))
                            : (PlayHubFormatters.toDouble(e['credit']) > 0
                                ? PlayHubFormatters.toDouble(e['credit'])
                                : -PlayHubFormatters.toDouble(e['debit']));
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: PlayHubCard(
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(txType, style: tt.titleMedium),
                                      Text(desc, style: tt.bodySmall),
                                    ],
                                  ),
                                ),
                                Text(
                                  PlayHubFormatters.currency(amount),
                                  style: tt.titleMedium,
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                ],
              ),
            ),
    );
  }
}

class PartnerHubMenuScreen extends ConsumerWidget {
  const PartnerHubMenuScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(partnerAuthProvider).user;
    return Scaffold(
      appBar: AppBar(title: const Text('Workspace Tools')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          ListTile(leading: const Icon(Icons.group_outlined), title: const Text('Staff & RBAC Roles'), subtitle: const Text('Invite managers & gate check-in staff'), onTap: () => context.push('/staff')),
          ListTile(leading: const Icon(Icons.local_offer_outlined), title: const Text('Promotions & Coupons'), subtitle: const Text('Create venue promo codes'), onTap: () => context.push('/promotions')),
          ListTile(leading: const Icon(Icons.analytics_outlined), title: const Text('Analytics & Reports'), subtitle: const Text('Revenue trends & CSV export'), onTap: () => context.push('/analytics')),
          ListTile(leading: const Icon(Icons.gavel_rounded), title: const Text('Disputes & Refunds'), subtitle: const Text('Review customer disputes'), onTap: () => context.push('/disputes')),
          ListTile(leading: const Icon(Icons.notifications_none_rounded), title: const Text('Notifications'), subtitle: const Text('Booking & payout alerts'), onTap: () => context.push('/notifications')),
          ListTile(leading: const Icon(Icons.settings_outlined), title: const Text('Organization Settings'), subtitle: const Text('Auto-accept & theme settings'), onTap: () => context.push('/settings')),
          const Divider(height: 24),
          if (user != null)
            ListTile(
              leading: const Icon(Icons.person_outline),
              title: Text(user.fullName),
              subtitle: Text(user.email),
            ),
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: OutlinedButton.icon(
              onPressed: () async {
                await ref.read(partnerAuthProvider.notifier).logout();
                if (context.mounted) context.go('/login');
              },
              icon: const Icon(Icons.logout_rounded, color: PlayHubColors.error),
              label: const Text('Sign Out', style: TextStyle(color: PlayHubColors.error)),
            ),
          ),
        ],
      ),
    );
  }
}

class PartnerStaffScreen extends ConsumerStatefulWidget {
  const PartnerStaffScreen({super.key});

  @override
  ConsumerState<PartnerStaffScreen> createState() => _PartnerStaffScreenState();
}

class _PartnerStaffScreenState extends ConsumerState<PartnerStaffScreen> {
  List<Map<String, dynamic>> _members = [];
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
      final list = await ref.read(partnerRepoProvider).getMembers(orgId);
      if (mounted) setState(() { _members = list; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  Future<void> _inviteModal() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    final emailCtrl = TextEditingController();
    String role = 'VENUE_MANAGER';
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Staff PlayHub Email')),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: role,
                items: const [
                  DropdownMenuItem(value: 'BUSINESS_OWNER', child: Text('Business Owner')),
                  DropdownMenuItem(value: 'VENUE_MANAGER', child: Text('Venue Manager')),
                  DropdownMenuItem(value: 'STAFF', child: Text('Check-In Staff')),
                ],
                onChanged: (v) => setSheet(() => role = v ?? 'VENUE_MANAGER'),
              ),
              const SizedBox(height: 16),
              PlayHubPrimaryButton(
                label: 'Add Member to Org',
                onPressed: () async {
                  Navigator.pop(ctx);
                  try {
                    await ref.read(partnerRepoProvider).inviteMember(orgId, emailCtrl.text, role);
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

  Future<void> _removeMember(String orgId, String memberId) async {
    try {
      await ref.read(partnerRepoProvider).removeMember(orgId, memberId);
      await _load();
      if (mounted) showPlayHubSnackBar(context, 'Staff member removed');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final orgId = ref.watch(partnerAuthProvider).activeOrganizationId;
    return Scaffold(
      appBar: AppBar(title: const Text('Staff & RBAC')),
      floatingActionButton: FloatingActionButton.extended(onPressed: _inviteModal, icon: const Icon(Icons.person_add_alt_1_rounded), label: const Text('Add Staff')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null
              ? PlayHubErrorState(message: _error!, onRetry: _load)
              : ListView.separated(
              padding: PlayHubSpacing.pagePadding,
              itemCount: _members.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final m = _members[i];
                final u = (m['user'] as Map<String, dynamic>?) ?? const {};
                final roles = ((m['roles'] as List?) ?? const []).map((r) => r['name']).join(', ');
                return PlayHubCard(
                  child: ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text((u['fullName'] ?? u['email'] ?? 'Member').toString()),
                    subtitle: Text('${u['email']} • $roles'),
                    trailing: IconButton(
                      icon: const Icon(Icons.delete_outline_rounded, color: PlayHubColors.error),
                      onPressed: () {
                        if (orgId == null) return;
                        _removeMember(orgId, m['id'].toString());
                      },
                    ),
                  ),
                );
              },
            ),
    );
  }
}

class PartnerPromotionsScreen extends ConsumerStatefulWidget {
  const PartnerPromotionsScreen({super.key});

  @override
  ConsumerState<PartnerPromotionsScreen> createState() => _PartnerPromotionsScreenState();
}

class _PartnerPromotionsScreenState extends ConsumerState<PartnerPromotionsScreen> {
  List<Map<String, dynamic>> _coupons = [];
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
      final list = await ref.read(partnerRepoProvider).getCoupons(orgId);
      if (mounted) setState(() { _coupons = list; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  Future<void> _createModal() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    final codeCtrl = TextEditingController();
    final descCtrl = TextEditingController(text: 'Weekend court discount');
    final valCtrl = TextEditingController(text: '10');
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: codeCtrl, decoration: const InputDecoration(labelText: 'Promo Code (e.g. TURF10)')),
            const SizedBox(height: 10),
            TextField(controller: descCtrl, decoration: const InputDecoration(labelText: 'Description')),
            const SizedBox(height: 10),
            TextField(controller: valCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Discount %')),
            const SizedBox(height: 14),
            PlayHubPrimaryButton(
              label: 'Publish Coupon',
              onPressed: () async {
                if (codeCtrl.text.trim().isEmpty) {
                  showPlayHubSnackBar(ctx, 'Coupon code is required', isError: true);
                  return;
                }
                Navigator.pop(ctx);
                try {
                  await ref.read(partnerRepoProvider).createCoupon(
                        orgId,
                        code: codeCtrl.text,
                        description: descCtrl.text,
                        value: double.tryParse(valCtrl.text) ?? 10,
                      );
                  await _load();
                  if (mounted) showPlayHubSnackBar(context, 'Coupon published cleanly');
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
      appBar: AppBar(title: const Text('Venue Coupons')),
      floatingActionButton: FloatingActionButton.extended(onPressed: _createModal, icon: const Icon(Icons.add), label: const Text('New Coupon')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null
              ? PlayHubErrorState(message: _error!, onRetry: _load)
              : _coupons.isEmpty
              ? PlayHubEmptyState(
                  icon: Icons.local_offer_outlined,
                  title: 'No venue coupons',
                  message: 'Boost off-peak court utilization by publishing custom discounts.',
                  actionLabel: 'Create Coupon',
                  onAction: _createModal,
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _coupons.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final c = _coupons[i];
                    return PlayHubCard(
                      child: ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text((c['code'] ?? '').toString()),
                        subtitle: Text((c['description'] ?? '').toString()),
                        trailing: PlayHubStatusBadge(label: c['isActive'] == true ? 'ACTIVE' : 'PAUSED'),
                      ),
                    );
                  },
                ),
    );
  }
}

class PartnerAnalyticsScreen extends ConsumerStatefulWidget {
  const PartnerAnalyticsScreen({super.key});

  @override
  ConsumerState<PartnerAnalyticsScreen> createState() => _PartnerAnalyticsScreenState();
}

class _PartnerAnalyticsScreenState extends ConsumerState<PartnerAnalyticsScreen> {
  Map<String, dynamic> _data = {};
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
      final res = await ref.read(partnerRepoProvider).getAnalyticsOverview(orgId);
      if (mounted) setState(() { _data = res; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Analytics & Reports')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null
              ? PlayHubErrorState(message: _error!, onRetry: _load)
              : ListView(
              padding: PlayHubSpacing.pagePadding,
              children: [
                PlayHubMetricCard(
                  title: '30-Day Gross Revenue',
                  value: PlayHubFormatters.currency(
                    PlayHubFormatters.toDouble(_data['revenue']?['grossRevenue'] ?? _data['grossRevenue']),
                  ),
                  icon: Icons.trending_up_rounded,
                ),
                const SizedBox(height: 12),
                PlayHubMetricCard(
                  title: 'Bookings Completed',
                  value: '${_data['bookings']?['totalBookings'] ?? _data['totalBookings'] ?? 0}',
                  icon: Icons.bar_chart_rounded,
                  accentColor: PlayHubColors.partnerAccentBright,
                ),
              ],
            ),
    );
  }
}

class PartnerDisputesScreen extends ConsumerStatefulWidget {
  const PartnerDisputesScreen({super.key});

  @override
  ConsumerState<PartnerDisputesScreen> createState() => _PartnerDisputesScreenState();
}

class _PartnerDisputesScreenState extends ConsumerState<PartnerDisputesScreen> {
  List<Map<String, dynamic>> _items = [];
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
      final list = await ref.read(partnerRepoProvider).getDisputes(orgId);
      if (mounted) setState(() { _items = list; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Partner Disputes')),
      body: _loading
          ? const PlayHubLoadingState()
          : _error != null
              ? PlayHubErrorState(message: _error!, onRetry: _load)
              : _items.isEmpty
              ? const PlayHubEmptyState(
                  icon: Icons.verified_user_outlined,
                  title: 'Zero Open Disputes',
                  message: 'Customer payment disputes for your venues will appear here.',
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final d = _items[i];
                    return PlayHubCard(
                      child: ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text((d['reason'] ?? 'Dispute').toString()),
                        subtitle: Text((d['description'] ?? '').toString()),
                        trailing: PlayHubStatusBadge(label: (d['status'] ?? 'OPEN').toString()),
                      ),
                    );
                  },
                ),
    );
  }
}

class PartnerNotificationsScreen extends ConsumerStatefulWidget {
  const PartnerNotificationsScreen({super.key});

  @override
  ConsumerState<PartnerNotificationsScreen> createState() => _PartnerNotificationsScreenState();
}

class _PartnerNotificationsScreenState extends ConsumerState<PartnerNotificationsScreen> {
  List<AppNotificationModel> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    try {
      final list = await ref.read(partnerRepoProvider).getNotifications(orgId);
      if (mounted) setState(() { _items = list; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Workspace Alerts')),
      body: _loading
          ? const PlayHubLoadingState()
          : _items.isEmpty
              ? const PlayHubEmptyState(icon: Icons.notifications_none, title: 'No alerts', message: 'Organization updates will show here.')
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => PlayHubCard(
                    child: ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(_items[i].title),
                      subtitle: Text(_items[i].message),
                    ),
                  ),
                ),
    );
  }
}

class PartnerOrgSettingsScreen extends ConsumerStatefulWidget {
  const PartnerOrgSettingsScreen({super.key});

  @override
  ConsumerState<PartnerOrgSettingsScreen> createState() => _PartnerOrgSettingsScreenState();
}

class _PartnerOrgSettingsScreenState extends ConsumerState<PartnerOrgSettingsScreen> {
  bool _autoAccept = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) return;
    try {
      final res = await ref.read(partnerRepoProvider).getOrgSettings(orgId);
      if (mounted) setState(() => _autoAccept = res['settings']?['autoAcceptBookings'] != false);
    } catch (_) {}
  }

  Future<void> _toggleAutoAccept(String? orgId, bool value) async {
    final prev = _autoAccept;
    setState(() => _autoAccept = value);
    if (orgId == null) return;
    try {
      await ref.read(partnerRepoProvider).updateOrgSettings(orgId, {
        'autoAcceptBookings': value,
        'cancellationWindowHours': 24,
      });
      if (mounted) showPlayHubSnackBar(context, 'Organization setting saved');
    } catch (e) {
      if (mounted) {
        setState(() => _autoAccept = prev);
        showPlayHubSnackBar(context, e.toString(), isError: true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final mode = ref.watch(partnerThemeModeProvider);
    final orgId = ref.watch(partnerAuthProvider).activeOrganizationId;
    return Scaffold(
      appBar: AppBar(title: const Text('Workspace Settings')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          PlayHubCard(
            child: SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Obsidian Dark Operator Theme'),
              value: mode == ThemeMode.dark,
              onChanged: (_) => ref.read(partnerThemeModeProvider.notifier).toggle(),
            ),
          ),
          const SizedBox(height: 12),
          PlayHubCard(
            child: SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Auto-Confirm Paid Bookings'),
              value: _autoAccept,
              onChanged: (v) => _toggleAutoAccept(orgId, v),
            ),
          ),
        ],
      ),
    );
  }
}

class PartnerShellScreen extends StatelessWidget {
  final StatefulNavigationShell navigationShell;
  const PartnerShellScreen({super.key, required this.navigationShell});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: navigationShell.currentIndex,
        onDestinationSelected: (i) => navigationShell.goBranch(i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard_rounded), label: 'Ops'),
          NavigationDestination(icon: Icon(Icons.list_alt_rounded), label: 'Bookings'),
          NavigationDestination(icon: Icon(Icons.qr_code_scanner_rounded), label: 'Scan QR'),
          NavigationDestination(icon: Icon(Icons.stadium_outlined), selectedIcon: Icon(Icons.stadium_rounded), label: 'Venues'),
          NavigationDestination(icon: Icon(Icons.account_balance_outlined), selectedIcon: Icon(Icons.account_balance_rounded), label: 'Finance'),
          NavigationDestination(icon: Icon(Icons.grid_view_rounded), label: 'More'),
        ],
      ),
    );
  }
}
