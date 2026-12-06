import 'package:shared_utilities/shared_utilities.dart';

class LoyaltyAccountModel {
  final int pointsBalance;
  final int lifetimeEarned;

  const LoyaltyAccountModel({this.pointsBalance = 0, this.lifetimeEarned = 0});

  factory LoyaltyAccountModel.fromJson(Map<String, dynamic> json) {
    return LoyaltyAccountModel(
      pointsBalance: PlayHubFormatters.toInt(json['pointsBalance']),
      lifetimeEarned: PlayHubFormatters.toInt(json['lifetimeEarned']),
    );
  }
}

class MembershipPlanModel {
  final String id;
  final String name;
  final String code;
  final String? description;
  final double price;
  final int duration;
  final String durationUnit;

  const MembershipPlanModel({
    required this.id,
    required this.name,
    required this.code,
    this.description,
    required this.price,
    this.duration = 1,
    this.durationUnit = 'MONTHS',
  });

  factory MembershipPlanModel.fromJson(Map<String, dynamic> json) {
    return MembershipPlanModel(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? 'Membership').toString(),
      code: (json['code'] ?? '').toString(),
      description: json['description']?.toString(),
      price: PlayHubFormatters.toDouble(json['price']),
      duration: PlayHubFormatters.toInt(json['duration'], fallback: 1),
      durationUnit: (json['durationUnit'] ?? 'MONTHS').toString(),
    );
  }
}

class AppNotificationModel {
  final String id;
  final String title;
  final String message;
  final String type;
  final bool isRead;
  final DateTime? createdAt;

  const AppNotificationModel({
    required this.id,
    required this.title,
    required this.message,
    required this.type,
    this.isRead = false,
    this.createdAt,
  });

  factory AppNotificationModel.fromJson(Map<String, dynamic> json) {
    return AppNotificationModel(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? 'Update').toString(),
      message: (json['message'] ?? '').toString(),
      type: (json['type'] ?? 'SYSTEM_ALERT').toString(),
      isRead: json['isRead'] == true,
      createdAt: json['createdAt'] != null ? DateTime.tryParse(json['createdAt'].toString()) : null,
    );
  }
}

class ReviewModel {
  final String id;
  final String userName;
  final int rating;
  final String? comment;
  final DateTime? createdAt;

  const ReviewModel({
    required this.id,
    required this.userName,
    required this.rating,
    this.comment,
    this.createdAt,
  });

  factory ReviewModel.fromJson(Map<String, dynamic> json) {
    final user = (json['user'] as Map<String, dynamic>?) ?? const {};
    return ReviewModel(
      id: (json['id'] ?? '').toString(),
      userName: (user['fullName'] ?? 'PlayHub Athlete').toString(),
      rating: PlayHubFormatters.toInt(json['rating'], fallback: 5),
      comment: json['comment']?.toString(),
      createdAt: json['createdAt'] != null ? DateTime.tryParse(json['createdAt'].toString()) : null,
    );
  }
}

class SupportTicketModel {
  final String id;
  final String subject;
  final String description;
  final String category;
  final String status;
  final String priority;
  final DateTime? createdAt;

  const SupportTicketModel({
    required this.id,
    required this.subject,
    required this.description,
    required this.category,
    required this.status,
    required this.priority,
    this.createdAt,
  });

  factory SupportTicketModel.fromJson(Map<String, dynamic> json) {
    return SupportTicketModel(
      id: (json['id'] ?? '').toString(),
      subject: (json['subject'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      category: (json['category'] ?? 'GENERAL').toString(),
      status: (json['status'] ?? 'OPEN').toString(),
      priority: (json['priority'] ?? 'MEDIUM').toString(),
      createdAt: json['createdAt'] != null ? DateTime.tryParse(json['createdAt'].toString()) : null,
    );
  }
}
