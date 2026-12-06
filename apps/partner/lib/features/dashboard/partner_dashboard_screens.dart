import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_utilities/shared_utilities.dart';
import '../../core/repositories/partner_repository.dart';
import '../../core/state/partner_providers.dart';

class PartnerDashboardScreen extends ConsumerStatefulWidget {
  const PartnerDashboardScreen({super.key});

  @override
  ConsumerState<PartnerDashboardScreen> createState() => _PartnerDashboardScreenState();
}

class _PartnerDashboardScreenState extends ConsumerState<PartnerDashboardScreen> {
  Map<String, dynamic> _stats = {};
  PartnerFinancialSummary _finance = const PartnerFinancialSummary();
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final orgId = ref.read(partnerAuthProvider).activeOrganizationId;
    if (orgId == null) {
      setState(() => _loading = false);
      return;
    }
    setState(() { _loading = true; _error = null; });
    try {
      final repo = ref.read(partnerRepoProvider);
      final stats = await repo.getDashboardStats();
      final fin = await repo.getFinanceSummary(orgId);
      if (mounted) setState(() { _stats = stats; _finance = fin; _loading = false; });
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(partnerAuthProvider);
    final membership = auth.activeMembership;
    final tt = Theme.of(context).textTheme;

    if (membership == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Partner Home')),
        body: PlayHubEmptyState(
          icon: Icons.storefront_outlined,
          title: 'No Organization Linked',
          message: 'Complete partner onboarding to register your sports business and venues.',
          actionLabel: 'Start KYC Onboarding',
          onAction: () => context.go('/onboarding'),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: GestureDetector(
          onTap: () => context.push('/orgs').then((_) => _load()),
          child: Row(
            children: [
              const Icon(Icons.stadium_rounded, color: PlayHubColors.partnerAccentBright, size: 22),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(membership.organizationName, style: tt.titleMedium, overflow: TextOverflow.ellipsis),
                    Text('KYC: ${membership.kycStatus}', style: tt.bodySmall),
                  ],
                ),
              ),
              const Icon(Icons.swap_horiz_rounded, size: 18),
            ],
          ),
        ),
        actions: [
          IconButton(icon: const Icon(Icons.notifications_none_rounded), onPressed: () => context.push('/notifications')),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const PlayHubLoadingState()
            : _error != null
                ? PlayHubErrorState(message: _error!, onRetry: _load)
                : ListView(
                    padding: PlayHubSpacing.pagePadding,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: PlayHubMetricCard(
                              title: 'Available Payout',
                              value: PlayHubFormatters.currency(_finance.availableBalance),
                              subtitle: 'Gross ${PlayHubFormatters.currency(_finance.grossVolume)}',
                              icon: Icons.account_balance_wallet_rounded,
                              accentColor: PlayHubColors.success,
                              onTap: () => context.go('/finance'),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: PlayHubMetricCard(
                              title: 'Total Bookings',
                              value: '${_stats['totalBookings'] ?? _stats['bookingsCount'] ?? 0}',
                              subtitle: 'Active venues: ${_stats['totalVenues'] ?? _stats['venuesCount'] ?? 1}',
                              icon: Icons.calendar_month_rounded,
                              accentColor: PlayHubColors.partnerAccentBright,
                              onTap: () => context.go('/bookings'),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Expanded(
                            child: PlayHubMetricCard(
                              title: 'Commission',
                              value: PlayHubFormatters.currency(_finance.platformCommission),
                              icon: Icons.percent_rounded,
                              accentColor: PlayHubColors.amber,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: PlayHubMetricCard(
                              title: 'Paid Out',
                              value: PlayHubFormatters.currency(_finance.totalPaidOut),
                              icon: Icons.payments_outlined,
                              accentColor: PlayHubColors.cyan,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 22),
                      Text('Operator Quick Actions', style: tt.titleLarge),
                      const SizedBox(height: 12),
                      PlayHubPrimaryButton(
                        label: 'Scan Player QR Pass',
                        icon: Icons.qr_code_scanner_rounded,
                        onPressed: () => context.go('/checkin'),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => context.go('/venues'),
                              icon: const Icon(Icons.tune_rounded),
                              label: const Text('Slots & Pricing'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => context.push('/staff'),
                              icon: const Icon(Icons.group_add_outlined),
                              label: const Text('Staff RBAC'),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
      ),
    );
  }
}

class PartnerOrgSwitcherScreen extends ConsumerWidget {
  const PartnerOrgSwitcherScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(partnerAuthProvider);
    final list = auth.user?.memberships ?? const [];
    return Scaffold(
      appBar: AppBar(
        title: const Text('Partner Organizations'),
        actions: [
          IconButton(icon: const Icon(Icons.add_business_rounded), onPressed: () => context.push('/onboarding')),
        ],
      ),
      body: ListView.separated(
        padding: PlayHubSpacing.pagePadding,
        itemCount: list.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, i) {
          final m = list[i];
          final active = m.organizationId == auth.activeOrganizationId;
          return PlayHubCard(
            borderColor: active ? PlayHubColors.partnerAccentBright : null,
            onTap: () async {
              await ref.read(partnerAuthProvider.notifier).switchOrganization(m.organizationId);
              if (context.mounted) context.pop();
            },
            child: ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(m.organizationName),
              subtitle: Text('Roles: ${m.roles.join(', ')}'),
              trailing: PlayHubStatusBadge(label: m.kycStatus),
            ),
          );
        },
      ),
    );
  }
}
