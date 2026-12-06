import 'package:shared_utilities/shared_utilities.dart';

class BookingModel {
  final String id;
  final String organizationId;
  final String facilityId;
  final String userId;
  final String? customerName;
  final String? customerEmail;
  final String facilityName;
  final String venueName;
  final String? venueId;
  final DateTime startTime;
  final DateTime endTime;
  final String status;
  final double totalPrice;
  final double subtotalAmount;
  final double discountAmount;
  final String currency;
  final String? couponCode;
  final int loyaltyPointsUsed;
  final String? paymentStatus;

  const BookingModel({
    required this.id,
    required this.organizationId,
    required this.facilityId,
    required this.userId,
    this.customerName,
    this.customerEmail,
    required this.facilityName,
    required this.venueName,
    this.venueId,
    required this.startTime,
    required this.endTime,
    required this.status,
    required this.totalPrice,
    this.subtotalAmount = 0,
    this.discountAmount = 0,
    this.currency = 'INR',
    this.couponCode,
    this.loyaltyPointsUsed = 0,
    this.paymentStatus,
  });

  factory BookingModel.fromJson(Map<String, dynamic> json) {
    final facility = (json['facility'] as Map<String, dynamic>?) ?? const {};
    final venue = (facility['venue'] as Map<String, dynamic>?) ?? const {};
    final user = (json['user'] as Map<String, dynamic>?) ?? const {};
    final payments = (json['payments'] as List<dynamic>?) ?? const [];
    final latestPayment = payments.isNotEmpty && payments.first is Map<String, dynamic>
        ? (payments.first as Map<String, dynamic>)['status']?.toString()
        : null;
    final total = PlayHubFormatters.toDouble(json['totalPrice']);

    return BookingModel(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organizationId'] ?? '').toString(),
      facilityId: (json['facilityId'] ?? '').toString(),
      userId: (json['userId'] ?? '').toString(),
      customerName: user['fullName']?.toString(),
      customerEmail: user['email']?.toString(),
      facilityName: (facility['name'] ?? json['facilityName'] ?? 'Court').toString(),
      venueName: (venue['name'] ?? json['venueName'] ?? 'PlayHub Venue').toString(),
      venueId: venue['id']?.toString(),
      startTime: DateTime.tryParse((json['startTime'] ?? '').toString()) ?? DateTime.now(),
      endTime: DateTime.tryParse((json['endTime'] ?? '').toString()) ?? DateTime.now(),
      status: (json['status'] ?? 'PENDING').toString(),
      totalPrice: total,
      subtotalAmount: PlayHubFormatters.toDouble(json['subtotalAmount'], fallback: total),
      discountAmount: PlayHubFormatters.toDouble(json['discountAmount']),
      currency: (json['currency'] ?? 'INR').toString(),
      couponCode: json['couponCode']?.toString(),
      loyaltyPointsUsed: PlayHubFormatters.toInt(json['loyaltyPointsUsed']),
      paymentStatus: latestPayment,
    );
  }
}

class QrPassModel {
  final String bookingId;
  final String token;
  final DateTime? expiresAt;
  final String? venueName;
  final String? facilityName;

  const QrPassModel({
    required this.bookingId,
    required this.token,
    this.expiresAt,
    this.venueName,
    this.facilityName,
  });

  factory QrPassModel.fromJson(Map<String, dynamic> json) {
    return QrPassModel(
      bookingId: (json['bookingId'] ?? '').toString(),
      token: (json['qrToken'] ?? json['token'] ?? '').toString(),
      expiresAt: json['expiresAt'] != null ? DateTime.tryParse(json['expiresAt'].toString()) : null,
      venueName: json['venueName']?.toString(),
      facilityName: json['facilityName']?.toString(),
    );
  }
}
