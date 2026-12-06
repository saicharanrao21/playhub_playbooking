import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_api_contracts/shared_api_contracts.dart';
import 'package:shared_models/shared_models.dart';
import '../state/app_providers.dart';

final customerRepoProvider = Provider<CustomerRepository>((ref) {
  return CustomerRepository(ref.watch(apiClientProvider));
});

class CustomerRepository {
  final PlayHubApiClient _client;
  CustomerRepository(this._client);

  Future<List<Map<String, dynamic>>> fetchCities() async {
    final res = await _client.get(ApiEndpoints.cities);
    if (res is List) return res.whereType<Map<String, dynamic>>().toList();
    if (res is Map && res['items'] is List) {
      return (res['items'] as List).whereType<Map<String, dynamic>>().toList();
    }
    return const [];
  }

  Future<List<Map<String, dynamic>>> fetchCategories() async {
    final res = await _client.get(ApiEndpoints.categories);
    if (res is List) return res.whereType<Map<String, dynamic>>().toList();
    if (res is Map && res['items'] is List) {
      return (res['items'] as List).whereType<Map<String, dynamic>>().toList();
    }
    return const [];
  }

  Future<List<VenueModel>> discoverVenues({
    String? query,
    String? cityId,
    String? sport,
    double? latitude,
    double? longitude,
  }) async {
    if (query != null && query.trim().isNotEmpty) {
      final res = await _client.get(
        ApiEndpoints.search,
        query: {
          'q': query.trim(),
          if (cityId != null && cityId.isNotEmpty) 'cityId': cityId,
          if (sport != null && sport.isNotEmpty) 'sport': sport,
          'latitude': ?latitude,
          'longitude': ?longitude,
        },
      ) as Map<String, dynamic>;
      final raw = (res['items'] as List?) ?? const [];
      return raw
          .whereType<Map<String, dynamic>>()
          .map((e) => VenueModel.fromJson((e['rawVenue'] as Map<String, dynamic>?) ?? e))
          .toList();
    }

    if (latitude != null && longitude != null) {
      final res = await _client.get(
        ApiEndpoints.discoveryNearby,
        query: {
          'latitude': latitude,
          'longitude': longitude,
          'radius': 30,
          if (cityId != null && cityId.isNotEmpty) 'cityId': cityId,
        },
      ) as Map<String, dynamic>;
      final raw = (res['items'] as List?) ?? const [];
      return raw.whereType<Map<String, dynamic>>().map(VenueModel.fromJson).toList();
    }

    final res = await _client.get(
      ApiEndpoints.discoveryVenues,
      query: {
        if (cityId != null && cityId.isNotEmpty) 'cityId': cityId,
        'limit': 30,
      },
    ) as Map<String, dynamic>;
    final raw = (res['items'] as List?) ?? const [];
    return raw.whereType<Map<String, dynamic>>().map(VenueModel.fromJson).toList();
  }

  Future<VenueModel> getVenueDetails(String venueId) async {
    final res = await _client.get(ApiEndpoints.venueDetails(venueId)) as Map<String, dynamic>;
    return VenueModel.fromJson(res);
  }

  Future<List<AvailabilitySlot>> getFacilityAvailability(String facilityId, String dateIso) async {
    final res = await _client.get(
      ApiEndpoints.facilityAvailability(facilityId),
      query: {'date': dateIso},
    ) as Map<String, dynamic>;
    final raw = (res['slots'] as List?) ?? const [];
    return raw.whereType<Map<String, dynamic>>().map(AvailabilitySlot.fromJson).toList();
  }

  Future<BookingModel> createBooking({
    required String facilityId,
    required String startTime,
    required String endTime,
    String? couponCode,
    int loyaltyPointsToRedeem = 0,
    bool useWallet = false,
    String? idempotencyKey,
  }) async {
    final res = await _client.post(
      ApiEndpoints.customerBookings,
      idempotencyKey: idempotencyKey,
      data: {
        'facilityId': facilityId,
        'startTime': startTime,
        'endTime': endTime,
        if (couponCode != null && couponCode.trim().isNotEmpty) 'couponCode': couponCode.trim(),
        if (loyaltyPointsToRedeem > 0) 'loyaltyPointsToRedeem': loyaltyPointsToRedeem,
        'useWallet': useWallet,
        'idempotencyKey': ?idempotencyKey,
      },
    ) as Map<String, dynamic>;
    return BookingModel.fromJson(res);
  }

  Future<Map<String, dynamic>> createPaymentOrder(String bookingId, String provider) async {
    return await _client.post(
      ApiEndpoints.customerPaymentOrder,
      data: {'bookingId': bookingId, 'provider': provider},
    ) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> verifyPayment({
    required String providerOrderId,
    required String providerPaymentId,
    String? providerSignature,
  }) async {
    return await _client.post(
      ApiEndpoints.customerPaymentVerify,
      data: {
        'providerOrderId': providerOrderId,
        'providerPaymentId': providerPaymentId,
        'providerSignature': ?providerSignature,
      },
    ) as Map<String, dynamic>;
  }

  Future<List<BookingModel>> fetchMyBookings({String? status}) async {
    final res = await _client.get(
      ApiEndpoints.myBookings,
      query: {'status': ?status, 'limit': 50},
    ) as Map<String, dynamic>;
    final raw = (res['items'] as List?) ?? const [];
    return raw.whereType<Map<String, dynamic>>().map(BookingModel.fromJson).toList();
  }

  Future<BookingModel> getMyBooking(String id) async {
    final res = await _client.get(ApiEndpoints.customerBooking(id)) as Map<String, dynamic>;
    return BookingModel.fromJson(res);
  }

  Future<void> cancelBooking(String id, String reason) async {
    await _client.patch(ApiEndpoints.cancelCustomerBooking(id), data: {'reason': reason});
  }

  Future<void> rescheduleBooking(String id, String newStartTime, String newEndTime) async {
    await _client.patch(
      ApiEndpoints.rescheduleCustomerBooking(id),
      data: {'newStartTime': newStartTime, 'newEndTime': newEndTime},
    );
  }

  Future<QrPassModel> getQrPass(String bookingId) async {
    final res = await _client.get(ApiEndpoints.bookingQrPass(bookingId)) as Map<String, dynamic>;
    return QrPassModel.fromJson(res);
  }

  Future<List<Map<String, dynamic>>> fetchMyPayments() async {
    final res = await _client.get(ApiEndpoints.myPayments) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().toList();
  }

  Future<WalletSummaryModel> getWallet() async {
    final res = await _client.get(ApiEndpoints.wallet) as Map<String, dynamic>;
    return WalletSummaryModel.fromJson(res);
  }

  Future<WalletSummaryModel> topupWallet(double amount) async {
    await _client.post(
      ApiEndpoints.walletTopup,
      idempotencyKey: 'wallet_topup_${DateTime.now().millisecondsSinceEpoch}',
      data: {'amount': amount, 'description': 'App Wallet Top-up'},
    );
    return getWallet();
  }

  Future<LoyaltyAccountModel> getLoyaltyAccount() async {
    final res = await _client.get(ApiEndpoints.loyaltyAccount) as Map<String, dynamic>;
    return LoyaltyAccountModel.fromJson(res);
  }

  Future<List<Map<String, dynamic>>> getLoyaltyTransactions() async {
    final res = await _client.get(ApiEndpoints.loyaltyTransactions) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().toList();
  }

  Future<String> getReferralCode() async {
    final res = await _client.get(ApiEndpoints.referralCode) as Map<String, dynamic>;
    return (res['code'] ?? '').toString();
  }

  Future<void> applyReferralCode(String code) async {
    await _client.post(ApiEndpoints.applyReferral, data: {'code': code.trim().toUpperCase()});
  }

  Future<List<MembershipPlanModel>> getMembershipPlans() async {
    final res = await _client.get(ApiEndpoints.membershipPlans);
    final raw = res is List ? res : ((res as Map)['items'] as List? ?? const []);
    return raw.whereType<Map<String, dynamic>>().map(MembershipPlanModel.fromJson).toList();
  }

  Future<Map<String, dynamic>?> getMyMembership() async {
    final res = await _client.get(ApiEndpoints.myMembership);
    return res is Map<String, dynamic> && res.isNotEmpty ? res : null;
  }

  Future<List<Map<String, dynamic>>> getAvailableCoupons({String? organizationId}) async {
    final res = await _client.get(
      ApiEndpoints.availableCoupons,
      query: {if (organizationId != null && organizationId.isNotEmpty) 'organizationId': organizationId},
    );
    return res is List ? res.whereType<Map<String, dynamic>>().toList() : const [];
  }

  Future<Map<String, dynamic>> validateCoupon(String code, double amount, {String? orgId}) async {
    return await _client.post(
      '/promotions/coupons/validate',
      data: {'code': code.trim().toUpperCase(), 'bookingAmount': amount, 'organizationId': ?orgId},
    ) as Map<String, dynamic>;
  }

  Future<List<ReviewModel>> getVenueReviews(String venueId) async {
    final res = await _client.get(ApiEndpoints.venueReviews(venueId)) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().map(ReviewModel.fromJson).toList();
  }

  Future<void> submitReview(String venueId, int rating, String comment) async {
    await _client.post(
      ApiEndpoints.venueReviews(venueId),
      data: {'rating': rating, 'comment': comment.trim()},
    );
  }

  Future<Map<String, dynamic>> fetchNotifications() async {
    return await _client.get(ApiEndpoints.myNotifications) as Map<String, dynamic>;
  }

  Future<void> markNotificationRead(String id) async {
    await _client.patch(ApiEndpoints.markNotificationRead(id));
  }

  Future<void> markAllNotificationsRead() async {
    await _client.patch(ApiEndpoints.markAllNotificationsRead);
  }

  Future<List<SupportTicketModel>> fetchSupportTickets() async {
    final res = await _client.get(ApiEndpoints.supportTickets) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().map(SupportTicketModel.fromJson).toList();
  }

  Future<void> createSupportTicket(String subject, String description, String category) async {
    await _client.post(
      ApiEndpoints.supportTickets,
      data: {'subject': subject, 'description': description, 'category': category, 'priority': 'MEDIUM'},
    );
  }

  Future<List<Map<String, dynamic>>> fetchDisputes() async {
    final res = await _client.get(ApiEndpoints.disputes) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().toList();
  }

  Future<void> createDispute(String bookingId, String reason, String description) async {
    await _client.post(
      ApiEndpoints.bookingDisputes(bookingId.trim()),
      data: {'bookingId': bookingId.trim(), 'reason': reason, 'description': description},
    );
  }

  Future<List<Map<String, dynamic>>> fetchChatMessages(String matchId) async {
    final res = await _client.get(ApiEndpoints.matchChatMessages(matchId)) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().toList();
  }

  Future<void> sendArrivalAlert(String matchId, {String? notes}) async {
    await _client.post(
      ApiEndpoints.matchCourtArrival(matchId),
      data: {if (notes != null && notes.isNotEmpty) 'notes': notes},
    );
  }

  Future<List<SessionInfo>> fetchSessions() async {
    final res = await _client.get(ApiEndpoints.sessions);
    if (res is List) {
      return res.whereType<Map<String, dynamic>>().map(SessionInfo.fromJson).toList();
    }
    return const [];
  }

  Future<void> revokeSession(String sessionId) async {
    await _client.delete(ApiEndpoints.revokeSession(sessionId));
  }

  Future<void> changePassword(String currentPassword, String newPassword) async {
    await _client.post(
      ApiEndpoints.changePassword,
      data: {'currentPassword': currentPassword, 'newPassword': newPassword},
    );
  }

  Future<void> updateProfile({String? fullName, String? phoneNumber}) async {
    await _client.patch(
      ApiEndpoints.me,
      data: {
        'fullName': ?fullName,
        'phoneNumber': ?phoneNumber,
      },
    );
  }

  Future<void> requestOtp({String? email, String? phoneNumber, String purpose = 'EMAIL_VERIFICATION'}) async {
    await _client.post(
      ApiEndpoints.requestOtp,
      data: {
        'email': ?email,
        'phoneNumber': ?phoneNumber,
        'purpose': purpose,
      },
    );
  }

  Future<void> verifyOtp(String identifier, String code, {String? purpose}) async {
    await _client.post(
      ApiEndpoints.verifyOtp,
      data: {'identifier': identifier, 'code': code, 'purpose': ?purpose},
    );
  }

  Future<void> resetPassword(String email, String code, String newPassword) async {
    await _client.post(
      ApiEndpoints.resetPassword,
      data: {'email': email, 'code': code, 'newPassword': newPassword},
    );
  }

  Future<List<Map<String, dynamic>>> fetchCommunicationPreferences() async {
    final res = await _client.get(ApiEndpoints.communicationPreferences);
    return res is List ? res.whereType<Map<String, dynamic>>().toList() : const [];
  }

  Future<void> updateCommunicationPreference(String category, String channel, bool isEnabled) async {
    await _client.patch(
      ApiEndpoints.communicationPreferences,
      data: {'category': category, 'channel': channel, 'isEnabled': isEnabled},
    );
  }

  Future<Map<String, dynamic>> reverseGeocode(double lat, double lng) async {
    return await _client.get(
      ApiEndpoints.reverseGeocode,
      query: {'latitude': lat, 'longitude': lng},
    ) as Map<String, dynamic>;
  }
}
