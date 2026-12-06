import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_validation/shared_validation.dart';
import '../../core/repositories/customer_repository.dart';
import '../../core/state/app_providers.dart';

class CustomerShellScreen extends StatelessWidget {
  final StatefulNavigationShell navigationShell;
  const CustomerShellScreen({super.key, required this.navigationShell});

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 820;
        if (wide) {
          return Scaffold(
            body: Row(
              children: [
                NavigationRail(
                  selectedIndex: navigationShell.currentIndex,
                  onDestinationSelected: (i) => navigationShell.goBranch(i),
                  labelType: NavigationRailLabelType.all,
                  destinations: const [
                    NavigationRailDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded), label: Text('Home')),
                    NavigationRailDestination(icon: Icon(Icons.search_rounded), label: Text('Explore')),
                    NavigationRailDestination(icon: Icon(Icons.calendar_today_outlined), selectedIcon: Icon(Icons.calendar_today_rounded), label: Text('Bookings')),
                    NavigationRailDestination(icon: Icon(Icons.account_balance_wallet_outlined), selectedIcon: Icon(Icons.account_balance_wallet_rounded), label: Text('Wallet')),
                    NavigationRailDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded), label: Text('Profile')),
                  ],
                ),
                const VerticalDivider(width: 1),
                Expanded(child: navigationShell),
              ],
            ),
          );
        }

        return Scaffold(
          body: navigationShell,
          bottomNavigationBar: NavigationBar(
            selectedIndex: navigationShell.currentIndex,
            onDestinationSelected: (i) => navigationShell.goBranch(i),
            destinations: const [
              NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded), label: 'Home'),
              NavigationDestination(icon: Icon(Icons.search_rounded), label: 'Explore'),
              NavigationDestination(icon: Icon(Icons.calendar_today_outlined), selectedIcon: Icon(Icons.calendar_today_rounded), label: 'Bookings'),
              NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), selectedIcon: Icon(Icons.account_balance_wallet_rounded), label: 'Wallet'),
              NavigationDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded), label: 'Profile'),
            ],
          ),
        );
      },
    );
  }
}

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authStateProvider);
    final user = auth.user;
    final tt = Theme.of(context).textTheme;

    if (user == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Athlete Profile')),
        body: PlayHubEmptyState(
          icon: Icons.person_outline_rounded,
          title: 'Sign in to PlayHub',
          message: 'Access your bookings, wallet credits, memberships, and match chats.',
          actionLabel: 'Sign In',
          onAction: () => context.go('/login'),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Profile'),
        actions: [
          IconButton(icon: const Icon(Icons.edit_outlined), onPressed: () => context.push('/profile/edit')),
        ],
      ),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          PlayHubCard(
            child: Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: PlayHubColors.primary.withValues(alpha: 0.2),
                  child: Text(
                    user.fullName.isNotEmpty ? user.fullName[0].toUpperCase() : 'P',
                    style: tt.headlineSmall?.copyWith(color: PlayHubColors.primary),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(user.fullName, style: tt.titleLarge),
                      Text(user.email, style: tt.bodySmall),
                      if (user.phoneNumber != null) Text(user.phoneNumber!, style: tt.bodySmall),
                    ],
                  ),
                ),
                const PlayHubStatusBadge(label: 'PLAYER'),
              ],
            ),
          ),
          const SizedBox(height: 18),
          _MenuTile(Icons.workspace_premium_outlined, 'Memberships', 'PlayHub Pro discounts', () => context.push('/memberships')),
          _MenuTile(Icons.stars_outlined, 'Loyalty Points', 'Check earned points', () => context.push('/loyalty')),
          _MenuTile(Icons.card_giftcard_rounded, 'Refer & Earn', 'Share referral code', () => context.push('/referrals')),
          _MenuTile(Icons.local_offer_outlined, 'Promo Coupons', 'Available promo codes', () => context.push('/coupons')),
          _MenuTile(Icons.receipt_long_outlined, 'Payment History', 'Receipts and refunds', () => context.push('/payments')),
          _MenuTile(Icons.support_agent_rounded, 'Support Tickets', 'Get help from PlayHub team', () => context.push('/support')),
          _MenuTile(Icons.gavel_rounded, 'Payment Disputes', 'Track dispute resolutions', () => context.push('/disputes')),
          _MenuTile(Icons.settings_outlined, 'Settings & Notifications', 'Theme and delivery preferences', () => context.push('/settings')),
          _MenuTile(Icons.security_rounded, 'Security & Sessions', 'Change password & active devices', () => context.push('/settings/security')),
          _MenuTile(Icons.description_outlined, 'Terms & Privacy', 'Platform policies', () => context.push('/legal')),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () async {
              await ref.read(authStateProvider.notifier).logout();
              if (context.mounted) context.go('/login');
            },
            icon: const Icon(Icons.logout_rounded, color: PlayHubColors.error),
            label: const Text('Sign Out', style: TextStyle(color: PlayHubColors.error)),
          ),
        ],
      ),
    );
  }
}

class _MenuTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  const _MenuTile(this.icon, this.title, this.subtitle, this.onTap);

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon, color: PlayHubColors.primary),
      title: Text(title),
      subtitle: Text(subtitle),
      trailing: const Icon(Icons.chevron_right_rounded),
      onTap: onTap,
    );
  }
}

class EditProfileScreen extends ConsumerStatefulWidget {
  const EditProfileScreen({super.key});

  @override
  ConsumerState<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends ConsumerState<EditProfileScreen> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final user = ref.read(authStateProvider).user;
    _nameCtrl.text = user?.fullName ?? '';
    _phoneCtrl.text = user?.phoneNumber ?? '';
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await ref.read(customerRepoProvider).updateProfile(fullName: _nameCtrl.text, phoneNumber: _phoneCtrl.text);
      await ref.read(authStateProvider.notifier).refreshProfile();
      if (!mounted) return;
      showPlayHubSnackBar(context, 'Profile updated');
      context.pop();
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Edit Profile')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full Name')),
            const SizedBox(height: 14),
            TextField(controller: _phoneCtrl, decoration: const InputDecoration(labelText: 'Phone Number')),
            const SizedBox(height: 24),
            PlayHubPrimaryButton(label: 'Save Changes', isLoading: _saving, onPressed: _save),
          ],
        ),
      ),
    );
  }
}

class SupportTicketsScreen extends ConsumerStatefulWidget {
  const SupportTicketsScreen({super.key});

  @override
  ConsumerState<SupportTicketsScreen> createState() => _SupportTicketsScreenState();
}

class _SupportTicketsScreenState extends ConsumerState<SupportTicketsScreen> {
  List<SupportTicketModel> _tickets = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final items = await ref.read(customerRepoProvider).fetchSupportTickets();
      if (mounted) setState(() { _tickets = items; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _create() async {
    final subjectCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: subjectCtrl, decoration: const InputDecoration(labelText: 'Subject')),
            const SizedBox(height: 12),
            TextField(controller: descCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Describe the issue')),
            const SizedBox(height: 16),
            PlayHubPrimaryButton(
              label: 'Submit Ticket',
              onPressed: () async {
                Navigator.pop(ctx);
                await ref.read(customerRepoProvider).createSupportTicket(subjectCtrl.text, descCtrl.text, 'BOOKING_ISSUE');
                _load();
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
      appBar: AppBar(title: const Text('Support Tickets')),
      floatingActionButton: FloatingActionButton.extended(onPressed: _create, icon: const Icon(Icons.add), label: const Text('New Ticket')),
      body: _loading
          ? const PlayHubLoadingState()
          : _tickets.isEmpty
              ? PlayHubEmptyState(
                  icon: Icons.support_agent_outlined,
                  title: 'No support tickets',
                  message: 'Need help with a booking or venue issue? Create a ticket.',
                  actionLabel: 'Create Ticket',
                  onAction: _create,
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _tickets.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final t = _tickets[i];
                    return PlayHubCard(
                      child: ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(t.subject),
                        subtitle: Text(t.description, maxLines: 2, overflow: TextOverflow.ellipsis),
                        trailing: PlayHubStatusBadge(label: t.status),
                      ),
                    );
                  },
                ),
    );
  }
}

class DisputesScreen extends ConsumerStatefulWidget {
  final String? prefillBookingId;
  const DisputesScreen({super.key, this.prefillBookingId});

  @override
  ConsumerState<DisputesScreen> createState() => _DisputesScreenState();
}

class _DisputesScreenState extends ConsumerState<DisputesScreen> {
  List<Map<String, dynamic>> _disputes = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await ref.read(customerRepoProvider).fetchDisputes();
      if (mounted) setState(() { _disputes = list; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openDisputeModal() async {
    final bookingCtrl = TextEditingController(text: widget.prefillBookingId ?? '');
    final descCtrl = TextEditingController();
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: bookingCtrl, decoration: const InputDecoration(labelText: 'Booking ID')),
            const SizedBox(height: 12),
            TextField(controller: descCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Dispute Explanation')),
            const SizedBox(height: 16),
            PlayHubPrimaryButton(
              label: 'File Dispute',
              onPressed: () async {
                Navigator.pop(ctx);
                try {
                  await ref.read(customerRepoProvider).createDispute(bookingCtrl.text.trim(), 'SERVICE_QUALITY', descCtrl.text.trim());
                  await _load();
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
      appBar: AppBar(title: const Text('Disputes')),
      floatingActionButton: FloatingActionButton.extended(onPressed: _openDisputeModal, icon: const Icon(Icons.gavel), label: const Text('File Dispute')),
      body: _loading
          ? const PlayHubLoadingState()
          : _disputes.isEmpty
              ? PlayHubEmptyState(
                  icon: Icons.gavel_outlined,
                  title: 'No disputes filed',
                  message: 'Booking payment or venue disputes are tracked here.',
                  actionLabel: 'File Dispute',
                  onAction: _openDisputeModal,
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _disputes.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final d = _disputes[i];
                    return PlayHubCard(
                      child: ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text((d['reason'] ?? 'DISPUTE').toString()),
                        subtitle: Text((d['description'] ?? '').toString()),
                        trailing: PlayHubStatusBadge(label: (d['status'] ?? 'OPEN').toString()),
                      ),
                    );
                  },
                ),
    );
  }
}

class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  List<Map<String, dynamic>> _prefs = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await ref.read(customerRepoProvider).fetchCommunicationPreferences();
      if (mounted) setState(() => _prefs = list);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final mode = ref.watch(themeModeProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Settings & Preferences')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          PlayHubCard(
            child: SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Obsidian Dark Sport Theme'),
              subtitle: const Text('Switch between Dark Pitch and Clean Daylight appearance'),
              value: mode == ThemeMode.dark,
              onChanged: (_) => ref.read(themeModeProvider.notifier).toggle(),
            ),
          ),
          const SizedBox(height: 16),
          Text('Notification Channels', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          if (_prefs.isEmpty)
            const PlayHubCard(child: Text('Default transactional email & in-app alerts enabled.'))
          else
            ..._prefs.map((p) => SwitchListTile(
                  title: Text('${p['category']} • ${p['channel']}'),
                  value: p['isEnabled'] == true,
                  onChanged: (v) async {
                    await ref.read(customerRepoProvider).updateCommunicationPreference(
                          p['category'].toString(),
                          p['channel'].toString(),
                          v,
                        );
                    _load();
                  },
                )),
        ],
      ),
    );
  }
}

class SecuritySessionsScreen extends ConsumerStatefulWidget {
  const SecuritySessionsScreen({super.key});

  @override
  ConsumerState<SecuritySessionsScreen> createState() => _SecuritySessionsScreenState();
}

class _SecuritySessionsScreenState extends ConsumerState<SecuritySessionsScreen> {
  final _curCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  List<SessionInfo> _sessions = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await ref.read(customerRepoProvider).fetchSessions();
      if (mounted) setState(() { _sessions = list; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _changePassword() async {
    if (PlayHubValidators.password(_newCtrl.text) != null) {
      showPlayHubSnackBar(context, 'New password must be at least 8 characters', isError: true);
      return;
    }
    try {
      await ref.read(customerRepoProvider).changePassword(_curCtrl.text, _newCtrl.text);
      _curCtrl.clear();
      _newCtrl.clear();
      await _load();
      if (mounted) showPlayHubSnackBar(context, 'Password updated and other devices signed out.');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Security & Sessions')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          PlayHubCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Change Password', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 12),
                TextField(controller: _curCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Current Password')),
                const SizedBox(height: 10),
                TextField(controller: _newCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'New Password (min 8 chars)')),
                const SizedBox(height: 14),
                PlayHubPrimaryButton(label: 'Update Password', onPressed: _changePassword),
              ],
            ),
          ),
          const SizedBox(height: 20),
          Text('Active Sessions (${_sessions.length})', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 10),
          if (_loading)
            const PlayHubLoadingState()
          else
            ..._sessions.map((s) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: PlayHubCard(
                    child: Row(
                      children: [
                        const Icon(Icons.devices_rounded),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(s.isCurrent ? 'This Device (Current)' : (s.userAgent ?? 'Mobile / Web Session')),
                              Text(s.ipAddress ?? 'Active JWT Session', style: Theme.of(context).textTheme.bodySmall),
                            ],
                          ),
                        ),
                        if (!s.isCurrent)
                          TextButton(
                            onPressed: () async {
                              await ref.read(customerRepoProvider).revokeSession(s.id);
                              _load();
                            },
                            child: const Text('Revoke'),
                          ),
                      ],
                    ),
                  ),
                )),
        ],
      ),
    );
  }
}

class TermsLegalScreen extends StatelessWidget {
  const TermsLegalScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Terms & Privacy')),
      body: ListView(
        padding: PlayHubSpacing.pagePadding,
        children: [
          Text('PlayHub Player Terms', style: tt.titleLarge),
          const SizedBox(height: 8),
          const Text(
            'Bookings are locked exclusively for your selected court and time interval. Full refunds apply according to partner cancellation windows (default 24 hours before kickoff). Present the rotating QR gate pass on arrival.',
          ),
          const SizedBox(height: 18),
          Text('Privacy & Security', style: tt.titleLarge),
          const SizedBox(height: 8),
          const Text(
            'Authentication tokens are encrypted in device secure storage. Payment processing uses server-authoritative pricing and gateway signature verification.',
          ),
        ],
      ),
    );
  }
}
