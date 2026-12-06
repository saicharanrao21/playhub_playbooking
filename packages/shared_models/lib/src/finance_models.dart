import 'package:shared_utilities/shared_utilities.dart';

class PartnerFinancialSummary {
  final double grossVolume;
  final double platformCommission;
  final double availableBalance;
  final double totalPaidOut;
  final int settlementsCount;
  final String currency;

  const PartnerFinancialSummary({
    this.grossVolume = 0,
    this.platformCommission = 0,
    this.availableBalance = 0,
    this.totalPaidOut = 0,
    this.settlementsCount = 0,
    this.currency = 'INR',
  });

  factory PartnerFinancialSummary.fromJson(Map<String, dynamic> json) {
    return PartnerFinancialSummary(
      grossVolume: PlayHubFormatters.toDouble(json['grossVolume']),
      platformCommission: PlayHubFormatters.toDouble(json['platformCommission']),
      availableBalance: PlayHubFormatters.toDouble(json['availableBalance']),
      totalPaidOut: PlayHubFormatters.toDouble(json['totalPaidOut']),
      settlementsCount: PlayHubFormatters.toInt(json['settlementsCount']),
      currency: (json['currency'] ?? 'INR').toString(),
    );
  }
}

class WalletSummaryModel {
  final double balance;
  final String currency;
  final List<WalletTxModel> transactions;

  const WalletSummaryModel({
    this.balance = 0,
    this.currency = 'INR',
    this.transactions = const [],
  });

  factory WalletSummaryModel.fromJson(Map<String, dynamic> json) {
    final wallet = (json['wallet'] as Map<String, dynamic>?) ?? const {};
    final txs = (json['transactions'] as List<dynamic>?) ?? const [];
    return WalletSummaryModel(
      balance: PlayHubFormatters.toDouble(wallet['balance']),
      currency: (wallet['currency'] ?? 'INR').toString(),
      transactions: txs.whereType<Map<String, dynamic>>().map(WalletTxModel.fromJson).toList(),
    );
  }
}

class WalletTxModel {
  final String id;
  final String type;
  final double amount;
  final double balanceAfter;
  final String? description;
  final DateTime? createdAt;

  const WalletTxModel({
    required this.id,
    required this.type,
    required this.amount,
    required this.balanceAfter,
    this.description,
    this.createdAt,
  });

  factory WalletTxModel.fromJson(Map<String, dynamic> json) {
    return WalletTxModel(
      id: (json['id'] ?? '').toString(),
      type: (json['type'] ?? 'CREDIT').toString(),
      amount: PlayHubFormatters.toDouble(json['amount']),
      balanceAfter: PlayHubFormatters.toDouble(json['balanceAfter']),
      description: json['description']?.toString(),
      createdAt: json['createdAt'] != null ? DateTime.tryParse(json['createdAt'].toString()) : null,
    );
  }
}
