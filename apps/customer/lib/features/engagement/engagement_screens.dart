import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_utilities/shared_utilities.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import '../../core/config/env_config.dart';
import '../../core/repositories/customer_repository.dart';
import '../../core/state/app_providers.dart';

class MatchChatScreen extends ConsumerStatefulWidget {
  final String matchId;
  const MatchChatScreen({super.key, required this.matchId});

  @override
  ConsumerState<MatchChatScreen> createState() => _MatchChatScreenState();
}

class _MatchChatScreenState extends ConsumerState<MatchChatScreen> {
  final _msgCtrl = TextEditingController();
  final List<Map<String, dynamic>> _messages = [];
  io.Socket? _socket;
  bool _loading = true;
  bool _connected = false;

  @override
  void initState() {
    super.initState();
    _initChat();
  }

  Future<void> _initChat() async {
    try {
      final history = await ref.read(customerRepoProvider).fetchChatMessages(widget.matchId);
      if (mounted) {
        setState(() {
          _messages
            ..clear()
            ..addAll(history);
          _loading = false;
        });
      }
      final token = await ref.read(tokenStoreProvider).getAccessToken();
      if (token != null && token.isNotEmpty) {
        final s = io.io(
          '${CustomerEnvConfig.socketBaseUrl}/chat',
          io.OptionBuilder()
              .setTransports(['websocket'])
              .setAuth({'token': token})
              .disableAutoConnect()
              .build(),
        );
        s.onConnect((_) {
          if (mounted) setState(() => _connected = true);
          s.emit('joinMatchRoom', {'matchId': widget.matchId});
        });
        s.on('newMessage', (data) {
          if (data is Map<String, dynamic> && mounted) {
            setState(() => _messages.add(data));
          }
        });
        s.onDisconnect((_) {
          if (mounted) setState(() => _connected = false);
        });
        s.connect();
        _socket = s;
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _socket?.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  void _send() {
    final text = _msgCtrl.text.trim();
    if (text.isEmpty) return;
    _msgCtrl.clear();
    if (_socket != null && _connected) {
      _socket!.emit('sendMessage', {
        'matchId': widget.matchId,
        'body': text,
        'clientMessageId': 'm_${DateTime.now().millisecondsSinceEpoch}',
      });
    } else {
      showPlayHubSnackBar(context, 'Socket offline; reconnecting...', isError: true);
    }
  }

  Future<void> _notifyArrival() async {
    try {
      await ref.read(customerRepoProvider).sendArrivalAlert(widget.matchId, notes: 'At venue gate');
      final history = await ref.read(customerRepoProvider).fetchChatMessages(widget.matchId);
      if (mounted) {
        setState(() {
          _messages
            ..clear()
            ..addAll(history);
        });
        showPlayHubSnackBar(context, 'Arrival alert shared with squad');
      }
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final myId = ref.watch(authStateProvider).user?.id;
    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Match Squad Chat'),
            Text(
              _connected ? 'Live Socket Connected' : 'History Mode',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: _connected ? PlayHubColors.primary : PlayHubColors.warning,
                  ),
            ),
          ],
        ),
        actions: [
          TextButton.icon(
            onPressed: _notifyArrival,
            icon: const Icon(Icons.location_on_rounded, size: 18),
            label: const Text("I'm Here"),
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: _loading
                ? const PlayHubLoadingState()
                : _messages.isEmpty
                    ? const PlayHubEmptyState(
                        icon: Icons.chat_bubble_outline_rounded,
                        title: 'Start Match Conversation',
                        message: 'Say hi or broadcast when you arrive at the court.',
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: _messages.length,
                        itemBuilder: (_, i) {
                          final m = _messages[i];
                          final sender = (m['sender'] as Map<String, dynamic>?) ?? const {};
                          final isMe = sender['id'] == myId;
                          return Align(
                            alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                              constraints: const BoxConstraints(maxWidth: 290),
                              decoration: BoxDecoration(
                                color: isMe ? PlayHubColors.primary.withValues(alpha: 0.2) : Theme.of(context).cardTheme.color,
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(
                                  color: isMe ? PlayHubColors.primary : PlayHubColors.darkBorder,
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text((sender['fullName'] ?? 'Player').toString(), style: Theme.of(context).textTheme.bodySmall),
                                  const SizedBox(height: 3),
                                  Text((m['body'] ?? '').toString()),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _msgCtrl,
                      decoration: const InputDecoration(hintText: 'Message your squad...'),
                      onSubmitted: (_) => _send(),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(onPressed: _send, icon: const Icon(Icons.send_rounded)),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  List<AppNotificationModel> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await ref.read(customerRepoProvider).fetchNotifications();
      final raw = (res['items'] as List?) ?? const [];
      if (mounted) {
        setState(() {
          _items = raw.whereType<Map<String, dynamic>>().map(AppNotificationModel.fromJson).toList();
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          TextButton(
            onPressed: () async {
              await ref.read(customerRepoProvider).markAllNotificationsRead();
              _load();
            },
            child: const Text('Mark All Read'),
          ),
        ],
      ),
      body: _loading
          ? const PlayHubLoadingState()
          : _items.isEmpty
              ? const PlayHubEmptyState(
                  icon: Icons.notifications_off_outlined,
                  title: 'All Caught Up',
                  message: 'Booking alerts, refund confirmations & offers appear here.',
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final n = _items[i];
                    return PlayHubCard(
                      borderColor: n.isRead ? null : PlayHubColors.primary,
                      onTap: () async {
                        await ref.read(customerRepoProvider).markNotificationRead(n.id);
                        _load();
                      },
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(
                            n.isRead ? Icons.notifications_none : Icons.notifications_active_rounded,
                            color: n.isRead ? PlayHubColors.textLightSecondary : PlayHubColors.primary,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(n.title, style: Theme.of(context).textTheme.titleMedium),
                                const SizedBox(height: 4),
                                Text(n.message, style: Theme.of(context).textTheme.bodyMedium),
                              ],
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}

class WalletScreen extends ConsumerStatefulWidget {
  const WalletScreen({super.key});

  @override
  ConsumerState<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends ConsumerState<WalletScreen> {
  WalletSummaryModel _summary = const WalletSummaryModel();
  bool _loading = true;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final w = await ref.read(customerRepoProvider).getWallet();
      if (mounted) setState(() { _summary = w; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _topup(double amount) async {
    setState(() => _busy = true);
    try {
      final w = await ref.read(customerRepoProvider).topupWallet(amount);
      if (mounted) {
        setState(() { _summary = w; _busy = false; });
        showPlayHubSnackBar(context, 'Added ${PlayHubFormatters.currency(amount)} to PlayHub Wallet');
      }
    } catch (e) {
      if (mounted) {
        setState(() => _busy = false);
        showPlayHubSnackBar(context, e.toString(), isError: true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('PlayHub Wallet')),
      body: _loading
          ? const PlayHubLoadingState()
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: PlayHubSpacing.pagePadding,
                children: [
                  Container(
                    padding: const EdgeInsets.all(22),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(22),
                      gradient: const LinearGradient(colors: [Color(0xFF065F46), Color(0xFF111827)]),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Available Credits', style: tt.bodyMedium?.copyWith(color: Colors.white70)),
                        const SizedBox(height: 8),
                        Text(
                          PlayHubFormatters.currency(_summary.balance, exact: true),
                          style: tt.displaySmall?.copyWith(color: Colors.white),
                        ),
                        const SizedBox(height: 16),
                        Wrap(
                          spacing: 10,
                          children: [500.0, 1000.0, 2000.0].map((amt) {
                            return FilledButton.tonal(
                              onPressed: _busy ? null : () => _topup(amt),
                              child: Text('+ ${PlayHubFormatters.currency(amt)}'),
                            );
                          }).toList(),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 22),
                  Text('Wallet Transactions', style: tt.titleLarge),
                  const SizedBox(height: 10),
                  if (_summary.transactions.isEmpty)
                    const PlayHubEmptyState(
                      icon: Icons.account_balance_wallet_outlined,
                      title: 'No wallet activity yet',
                      message: 'Top up credits for one-tap instant booking checkouts.',
                    )
                  else
                    ..._summary.transactions.map((t) {
                      final isDebit = t.type == 'DEBIT';
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: PlayHubCard(
                          child: Row(
                            children: [
                              Icon(
                                isDebit ? Icons.arrow_upward_rounded : Icons.arrow_downward_rounded,
                                color: isDebit ? PlayHubColors.error : PlayHubColors.success,
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(t.description ?? t.type, style: tt.titleMedium),
                                    Text(PlayHubFormatters.dateTimeFull(t.createdAt), style: tt.bodySmall),
                                  ],
                                ),
                              ),
                              Text(
                                '${isDebit ? '-' : '+'}${PlayHubFormatters.currency(t.amount)}',
                                style: tt.titleMedium?.copyWith(
                                  color: isDebit ? PlayHubColors.error : PlayHubColors.success,
                                ),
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

class LoyaltyScreen extends ConsumerStatefulWidget {
  const LoyaltyScreen({super.key});

  @override
  ConsumerState<LoyaltyScreen> createState() => _LoyaltyScreenState();
}

class _LoyaltyScreenState extends ConsumerState<LoyaltyScreen> {
  LoyaltyAccountModel _acc = const LoyaltyAccountModel();
  List<Map<String, dynamic>> _txs = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final repo = ref.read(customerRepoProvider);
      final a = await repo.getLoyaltyAccount();
      final t = await repo.getLoyaltyTransactions();
      if (mounted) setState(() { _acc = a; _txs = t; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Loyalty Rewards')),
      body: _loading
          ? const PlayHubLoadingState()
          : ListView(
              padding: PlayHubSpacing.pagePadding,
              children: [
                PlayHubCard(
                  borderColor: PlayHubColors.amber.withValues(alpha: 0.5),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.stars_rounded, color: PlayHubColors.amber, size: 28),
                          SizedBox(width: 10),
                          Text('PlayHub Points Balance'),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text('${_acc.pointsBalance} PTS', style: tt.displaySmall?.copyWith(color: PlayHubColors.amber)),
                      const SizedBox(height: 4),
                      Text('Lifetime Earned: ${_acc.lifetimeEarned} PTS (Redeemable at Checkout)', style: tt.bodySmall),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                Text('Points History', style: tt.titleLarge),
                const SizedBox(height: 10),
                if (_txs.isEmpty)
                  const PlayHubEmptyState(
                    icon: Icons.stars_outlined,
                    title: 'Earn points on every game',
                    message: 'Book any court to automatically accumulate redeemable PlayHub points.',
                  )
                else
                  ..._txs.map((t) => Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: PlayHubCard(
                          child: Row(
                            children: [
                              Text((t['type'] ?? 'EARN').toString(), style: tt.titleMedium),
                              const Spacer(),
                              Text('${t['points']} PTS', style: tt.titleMedium?.copyWith(color: PlayHubColors.amber)),
                            ],
                          ),
                        ),
                      )),
              ],
            ),
    );
  }
}

class ReferralsScreen extends ConsumerStatefulWidget {
  const ReferralsScreen({super.key});

  @override
  ConsumerState<ReferralsScreen> createState() => _ReferralsScreenState();
}

class _ReferralsScreenState extends ConsumerState<ReferralsScreen> {
  String _myCode = '';
  final _friendCodeCtrl = TextEditingController();
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final code = await ref.read(customerRepoProvider).getReferralCode();
      if (mounted) setState(() { _myCode = code; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _applyCode() async {
    try {
      await ref.read(customerRepoProvider).applyReferralCode(_friendCodeCtrl.text);
      if (mounted) showPlayHubSnackBar(context, 'Referral code applied successfully');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Invite & Earn')),
      body: _loading
          ? const PlayHubLoadingState()
          : ListView(
              padding: PlayHubSpacing.pagePadding,
              children: [
                PlayHubCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Your Referral Code', style: tt.titleMedium),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(child: Text(_myCode, style: tt.headlineMedium?.copyWith(color: PlayHubColors.primary))),
                          FilledButton.icon(
                            onPressed: () {
                              Clipboard.setData(ClipboardData(text: _myCode));
                              showPlayHubSnackBar(context, 'Copied $_myCode to clipboard');
                            },
                            icon: const Icon(Icons.copy_rounded, size: 18),
                            label: const Text('Copy'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                PlayHubCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Have a Friend Referral Code?', style: tt.titleMedium),
                      const SizedBox(height: 10),
                      TextField(
                        controller: _friendCodeCtrl,
                        textCapitalization: TextCapitalization.characters,
                        decoration: const InputDecoration(hintText: 'Enter PLAY-XXXX code'),
                      ),
                      const SizedBox(height: 12),
                      PlayHubPrimaryButton(label: 'Apply Referral Code', onPressed: _applyCode),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}

class MembershipsScreen extends ConsumerStatefulWidget {
  const MembershipsScreen({super.key});

  @override
  ConsumerState<MembershipsScreen> createState() => _MembershipsScreenState();
}

class _MembershipsScreenState extends ConsumerState<MembershipsScreen> {
  List<MembershipPlanModel> _plans = [];
  Map<String, dynamic>? _active;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final repo = ref.read(customerRepoProvider);
      final plans = await repo.getMembershipPlans();
      final mine = await repo.getMyMembership();
      if (mounted) setState(() { _plans = plans; _active = mine; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Memberships')),
      body: _loading
          ? const PlayHubLoadingState()
          : ListView(
              padding: PlayHubSpacing.pagePadding,
              children: [
                if (_active != null) ...[
                  PlayHubCard(
                    borderColor: PlayHubColors.primary,
                    child: ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.workspace_premium_rounded, color: PlayHubColors.primary, size: 34),
                      title: Text((_active!['plan']?['name'] ?? 'Active Member').toString(), style: tt.titleLarge),
                      subtitle: Text('Status: ${_active!['status'] ?? 'ACTIVE'}'),
                    ),
                  ),
                  const SizedBox(height: 18),
                ],
                Text('Available PlayHub Plans', style: tt.titleLarge),
                const SizedBox(height: 12),
                ..._plans.map((p) => Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: PlayHubCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(child: Text(p.name, style: tt.titleLarge)),
                                Text('${PlayHubFormatters.currency(p.price)} / ${p.duration} ${p.durationUnit.toLowerCase()}',
                                    style: tt.titleMedium?.copyWith(color: PlayHubColors.primary)),
                              ],
                            ),
                            if (p.description != null) ...[
                              const SizedBox(height: 6),
                              Text(p.description!, style: tt.bodyMedium),
                            ],
                          ],
                        ),
                      ),
                    )),
              ],
            ),
    );
  }
}

class CouponsScreen extends ConsumerStatefulWidget {
  const CouponsScreen({super.key});

  @override
  ConsumerState<CouponsScreen> createState() => _CouponsScreenState();
}

class _CouponsScreenState extends ConsumerState<CouponsScreen> {
  List<Map<String, dynamic>> _coupons = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await ref.read(customerRepoProvider).getAvailableCoupons();
      if (mounted) setState(() { _coupons = list; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Promo Offers & Coupons')),
      body: _loading
          ? const PlayHubLoadingState()
          : _coupons.isEmpty
              ? const PlayHubEmptyState(
                  icon: Icons.local_offer_outlined,
                  title: 'No active promos',
                  message: 'Seasonal and venue discount codes will appear here.',
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _coupons.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, i) {
                    final c = _coupons[i];
                    final code = (c['code'] ?? '').toString();
                    return PlayHubCard(
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(code, style: tt.titleLarge?.copyWith(color: PlayHubColors.primary)),
                                const SizedBox(height: 4),
                                Text((c['description'] ?? 'Discount offer').toString(), style: tt.bodyMedium),
                              ],
                            ),
                          ),
                          OutlinedButton(
                            onPressed: () {
                              Clipboard.setData(ClipboardData(text: code));
                              showPlayHubSnackBar(context, 'Copied code $code');
                            },
                            child: const Text('Copy'),
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}

class PaymentHistoryScreen extends ConsumerStatefulWidget {
  const PaymentHistoryScreen({super.key});

  @override
  ConsumerState<PaymentHistoryScreen> createState() => _PaymentHistoryScreenState();
}

class _PaymentHistoryScreenState extends ConsumerState<PaymentHistoryScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await ref.read(customerRepoProvider).fetchMyPayments();
      if (mounted) setState(() { _items = list; _loading = false; });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Payment History')),
      body: _loading
          ? const PlayHubLoadingState()
          : _items.isEmpty
              ? const PlayHubEmptyState(
                  icon: Icons.receipt_long_outlined,
                  title: 'No payments recorded',
                  message: 'Your booking receipts and refund status will show here.',
                )
              : ListView.separated(
                  padding: PlayHubSpacing.pagePadding,
                  itemCount: _items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final p = _items[i];
                    final venueName = (p['booking']?['facility']?['venue']?['name'] ?? 'PlayHub Booking').toString();
                    return PlayHubCard(
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(venueName, style: tt.titleMedium),
                                Text('${p['provider']} • ${PlayHubFormatters.shortDate(DateTime.tryParse(p['createdAt']?.toString() ?? ''))}', style: tt.bodySmall),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(PlayHubFormatters.currency(PlayHubFormatters.toDouble(p['amount'])), style: tt.titleMedium),
                              const SizedBox(height: 4),
                              PlayHubStatusBadge(label: (p['status'] ?? 'INITIATED').toString()),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
